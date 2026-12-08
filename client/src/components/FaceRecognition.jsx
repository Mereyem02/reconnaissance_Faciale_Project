// Real-time face detection, recognition and tracking from a webcam.
//
// Every ~250 ms:
//   1. face-api.js detects all faces (+ landmarks, expressions, 128-d descriptors)
//   2. each face is matched against the enrolled employees
//   3. FaceTracker keeps a stable id per person and reports zone changes (movement log)
//   4. an un-checked-in employee must pass a random gesture challenge (blink / turn
//      head / smile) before the check-in is sent: a printed photo or a phone screen
//      cannot do it, so the attempt is reported as a SPOOF_ATTEMPT alert instead
//   5. unknown faces and long eye closure raise alerts
import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Loader2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { loadFaceModels, detectorOptions, buildMatcher, snapshot, faceapi } from '../lib/faceModels';
import { FaceTracker } from '../lib/tracker';
import { createLivenessSession, metricsFromDetection, THRESHOLDS } from '../lib/gestures';

const TICK_MS = 250;
const UNKNOWN_ALERT_AFTER_MS = 4000;
const UNKNOWN_ALERT_COOLDOWN_MS = 20000;
const DROWSY_AFTER_MS = 3000;
const DROWSY_COOLDOWN_MS = 5 * 60 * 1000;
const LIVENESS_RETRY_COOLDOWN_MS = 30000;
const LIVENESS_TIMEOUT_MS = 12000;

const COLORS = { known: '#10b981', present: '#3b82f6', unknown: '#ef4444', challenge: '#f59e0b' };

export default function FaceRecognition({
  camera = 'Entrée principale',
  zones = [],
  attendance = true,
  movement = true,
  security = true,
  matchThreshold = 0.5,
  onEvent = () => {},
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('idle'); // idle | loading | running | error
  const [error, setError] = useState(null);
  const [liveness, setLiveness] = useState(null);
  const [faceCount, setFaceCount] = useState(0);
  const [enrolledCount, setEnrolledCount] = useState(0);

  // Mutable state used inside the detection loop (kept out of React state on purpose).
  const loop = useRef({});
  const options = useRef({});
  options.current = { camera, zones, attendance, movement, security, onEvent };

  const stop = useCallback(() => {
    const L = loop.current;
    L.stopped = true;
    clearTimeout(L.timer);
    videoRef.current?.srcObject?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setLiveness(null);
    setFaceCount(0);
    setStatus('idle');
  }, []);

  useEffect(() => stop, [stop]);

  // Apply a new zone layout to the running tracker.
  useEffect(() => {
    if (loop.current.tracker) loop.current.tracker.zones = zones;
  }, [zones]);

  const report = (kind, text, extra = {}) => options.current.onEvent({ kind, text, at: new Date(), ...extra });

  const raiseAlert = async (type, message, extra = {}) => {
    try {
      await api.post('/alerts', { type, message, camera: options.current.camera, snapshot: snapshot(videoRef.current), ...extra });
      report('alert', message);
    } catch (err) {
      report('error', errorMessage(err));
    }
  };

  async function start() {
    setError(null);
    setStatus('loading');
    try {
      await loadFaceModels();
      const [{ data: gallery }, { data: today }] = await Promise.all([
        api.get('/employees/descriptors'),
        api.get('/attendance/today'),
      ]);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 960, height: 540, facingMode: 'user' } });
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();

      setEnrolledCount(gallery.length);
      loop.current = {
        stopped: false,
        matcher: buildMatcher(gallery, matchThreshold),
        people: new Map(gallery.map((p) => [String(p.id), p])),
        present: new Set(today.rows.filter((r) => r.attendance).map((r) => String(r.employee._id))),
        tracker: new FaceTracker({ zones: options.current.zones, frameWidth: video.videoWidth, maxDistance: video.videoWidth / 6 }),
        session: null,
        cooldown: new Map(), // employeeId -> timestamp until which no new challenge starts
        lastUnknownAlert: 0,
        drowsyAlerted: new Map(),
      };
      setStatus('running');
      report('info', `Caméra « ${options.current.camera} » démarrée — ${gallery.length} visage(s) enregistré(s)`);
      tick();
    } catch (err) {
      setStatus('error');
      setError(err?.name === 'NotAllowedError' ? "Accès à la caméra refusé par le navigateur" : errorMessage(err, 'Impossible de démarrer la caméra'));
      videoRef.current?.srcObject?.getTracks().forEach((t) => t.stop());
    }
  }

  async function tick() {
    const L = loop.current;
    const video = videoRef.current;
    if (L.stopped || !video) return;
    try {
      await processFrame(L, video);
    } catch (err) {
      console.error(err);
    }
    if (!L.stopped) L.timer = setTimeout(tick, TICK_MS);
  }

  async function processFrame(L, video) {
    const now = Date.now();
    const W = video.videoWidth;
    const opts = options.current;

    const detections = await faceapi
      .detectAllFaces(video, detectorOptions())
      .withFaceLandmarks()
      .withFaceExpressions()
      .withFaceDescriptors();
    if (L.stopped) return;

    // The video is shown mirrored, so boxes are mirrored too; landmarks stay raw for gesture maths.
    const items = detections.map((d) => {
      const b = d.detection.box;
      const match = L.matcher ? L.matcher.findBestMatch(d.descriptor) : null;
      const known = match && match.label !== 'unknown';
      return {
        box: { x: W - b.x - b.width, y: b.y, width: b.width, height: b.height },
        employeeId: known ? match.label : null,
        label: known ? L.people.get(match.label)?.name || 'Employé' : 'Inconnu',
        distance: match?.distance,
        data: { metrics: metricsFromDetection(d) },
      };
    });

    const { tracks, events } = L.tracker.update(items, now);
    setFaceCount(tracks.length);

    // --- Movement tracking -------------------------------------------------
    if (opts.movement) {
      for (const ev of events) {
        api
          .post('/movements', { employeeId: ev.employeeId || undefined, label: ev.label, trackId: ev.trackId, camera: opts.camera, fromZone: ev.fromZone || undefined, toZone: ev.toZone })
          .then(() => report('movement', `${ev.label} : ${ev.fromZone || 'apparition'} → ${ev.toZone}`))
          .catch((err) => report('error', errorMessage(err)));
      }
    }

    // --- Security: unknown faces, drowsiness ---------------------------------
    if (opts.security) {
      for (const t of tracks) {
        if (!t.employeeId && now - t.firstSeen > UNKNOWN_ALERT_AFTER_MS && !t.unknownAlerted && now - L.lastUnknownAlert > UNKNOWN_ALERT_COOLDOWN_MS) {
          t.unknownAlerted = true;
          L.lastUnknownAlert = now;
          raiseAlert('UNKNOWN_FACE', `Personne non identifiée détectée (piste #${t.id})`);
        }
        const ear = t.data?.metrics?.ear ?? 1;
        if (ear < THRESHOLDS.EYE_CLOSED) t.closedSince = t.closedSince || now;
        else t.closedSince = null;
        if (t.employeeId && t.closedSince && now - t.closedSince > DROWSY_AFTER_MS && now - (L.drowsyAlerted.get(t.employeeId) || 0) > DROWSY_COOLDOWN_MS) {
          L.drowsyAlerted.set(t.employeeId, now);
          raiseAlert('DROWSINESS', `${t.label} semble avoir les yeux fermés depuis plus de 3 s`, { employeeId: t.employeeId });
        }
      }
    }

    // --- Attendance with gesture liveness ------------------------------------
    if (opts.attendance) handleAttendance(L, tracks, now);
    else if (L.session) {
      L.session = null;
      setLiveness(null);
    }

    draw(L, tracks, W, video.videoHeight);
  }

  function handleAttendance(L, tracks, now) {
    const opts = options.current;
    if (!L.session) {
      const candidate = tracks
        .filter((t) => t.employeeId && t.labels.length >= 3 && !L.present.has(t.employeeId) && (L.cooldown.get(t.employeeId) || 0) < now)
        .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height)[0];
      if (!candidate) return;
      L.session = {
        trackId: candidate.id,
        employeeId: candidate.employeeId,
        name: candidate.label,
        startedAt: now,
        machine: createLivenessSession({ timeoutMs: LIVENESS_TIMEOUT_MS, now }),
        multipleReported: false,
      };
      report('info', `Vérification gestuelle demandée à ${candidate.label}`);
    }

    const S = L.session;
    const track = tracks.find((t) => t.id === S.trackId);
    let snap;
    if (!track) {
      // Person left the frame: abandon silently once the timeout has passed.
      snap = S.machine.update({ ear: 1, yaw: 0, happy: 0 }, now);
    } else if (track.employeeId !== S.employeeId) {
      snap = S.machine.fail();
    } else {
      snap = S.machine.update(track.data.metrics, now);
    }

    if (tracks.length > 1 && !S.multipleReported && opts.security) {
      S.multipleReported = true;
      raiseAlert('MULTIPLE_FACES', `Plusieurs visages pendant le pointage de ${S.name}`, { employeeId: S.employeeId });
    }

    setLiveness({ ...snap, name: S.name, remaining: Math.max(0, LIVENESS_TIMEOUT_MS - (now - S.startedAt)) });

    if (snap.state === 'passed') {
      L.session = null;
      L.present.add(S.employeeId);
      api
        .post('/attendance/check-in', { employeeId: S.employeeId, livenessVerified: true, challenge: snap.completed, distance: track?.distance, camera: opts.camera })
        .then((res) => report('attendance', res.data.created ? `${S.name} : arrivée enregistrée ✔` : `${S.name} était déjà pointé(e)`))
        .catch((err) => {
          L.present.delete(S.employeeId);
          report('error', errorMessage(err));
        });
      setTimeout(() => setLiveness((l) => (l?.state === 'passed' ? null : l)), 2000);
    } else if (snap.state === 'failed') {
      L.session = null;
      L.cooldown.set(S.employeeId, now + LIVENESS_RETRY_COOLDOWN_MS);
      if (track) {
        raiseAlert('SPOOF_ATTEMPT', `Vérification gestuelle échouée pour ${S.name} (photo ou écran suspecté)`, { employeeId: S.employeeId });
      }
      setTimeout(() => setLiveness((l) => (l?.state === 'failed' ? null : l)), 3000);
    }
  }

  function draw(L, tracks, W, H) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const zonesNow = options.current.zones;
    if (zonesNow.length > 1) {
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.font = '600 16px Inter, sans-serif';
      zonesNow.forEach((z, i) => {
        const x = (W / zonesNow.length) * i;
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(15,23,42,0.6)';
        ctx.fillRect(x + 8, 8, ctx.measureText(z).width + 16, 26);
        ctx.fillStyle = '#fff';
        ctx.fillText(z, x + 16, 27);
      });
      ctx.setLineDash([]);
    }

    for (const t of tracks) {
      const { x, y, width, height } = t.box;
      const inChallenge = L.session?.trackId === t.id;
      const color = inChallenge ? COLORS.challenge : !t.employeeId ? COLORS.unknown : L.present.has(t.employeeId) ? COLORS.present : COLORS.known;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, width, height);
      const text = `#${t.id} ${t.label}${t.employeeId && L.present.has(t.employeeId) ? ' ✔' : ''}`;
      ctx.font = '600 15px Inter, sans-serif';
      const tw = ctx.measureText(text).width + 12;
      ctx.fillStyle = color;
      ctx.fillRect(x, y - 24, tw, 24);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, x + 6, y - 7);
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-slate-900" style={{ aspectRatio: '16 / 9' }}>
        <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />

        {status !== 'running' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-slate-300">
            {status === 'loading' ? (
              <>
                <Loader2 className="h-10 w-10 animate-spin" />
                <p>Chargement des modèles de reconnaissance…</p>
              </>
            ) : (
              <>
                <CameraOff className="h-12 w-12 text-slate-500" />
                {error && <p className="max-w-md text-center text-sm text-red-300">{error}</p>}
                <button onClick={start} className="btn-primary flex items-center gap-2">
                  <Camera className="h-4 w-4" /> Démarrer la caméra
                </button>
              </>
            )}
          </div>
        )}

        {liveness && <LivenessBanner liveness={liveness} />}

        {status === 'running' && (
          <div className="absolute bottom-3 left-3 flex gap-2 text-xs">
            <span className="flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 font-semibold text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> EN DIRECT
            </span>
            <span className="rounded-full bg-slate-900/70 px-3 py-1 text-white">{faceCount} visage(s)</span>
            <span className="rounded-full bg-slate-900/70 px-3 py-1 text-white">{enrolledCount} enregistré(s)</span>
          </div>
        )}
      </div>
      {status === 'running' && (
        <button onClick={stop} className="btn-secondary flex items-center gap-2">
          <CameraOff className="h-4 w-4" /> Arrêter
        </button>
      )}
    </div>
  );
}

function LivenessBanner({ liveness }) {
  const { state, name, instruction, step, total, remaining } = liveness;
  const styles = {
    pending: 'bg-amber-500/95',
    passed: 'bg-emerald-600/95',
    failed: 'bg-red-600/95',
  };
  return (
    <div className={`absolute inset-x-0 top-0 px-6 py-4 text-white ${styles[state]}`}>
      {state === 'pending' && (
        <>
          <p className="text-sm opacity-90">
            {name} — vérification anti-fraude, étape {step}/{total}
          </p>
          <p className="text-2xl font-bold">{instruction}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/30">
            <div className="h-full bg-white transition-all" style={{ width: `${(remaining / LIVENESS_TIMEOUT_MS) * 100}%` }} />
          </div>
        </>
      )}
      {state === 'passed' && <p className="text-xl font-bold">✔ {name} — présence vérifiée, pointage enregistré</p>}
      {state === 'failed' && <p className="text-xl font-bold">✖ Vérification échouée — alerte de sécurité envoyée</p>}
    </div>
  );
}

