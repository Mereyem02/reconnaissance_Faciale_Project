// Captures several face descriptors from the webcam (or from the employee photo)
// and stores them on the server so the live camera can recognise the employee.
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, ImageIcon, Loader2, CheckCircle2 } from 'lucide-react';
import { api, errorMessage, photoUrl } from '../lib/api';
import { loadFaceModels, detectorOptions, faceapi } from '../lib/faceModels';

const SAMPLES = 5;

export default function FaceEnrollment({ employee, onDone }) {
  const videoRef = useRef(null);
  const [phase, setPhase] = useState('choose'); // choose | camera | saving | done
  const [samples, setSamples] = useState([]);
  const [hint, setHint] = useState('');

  useEffect(() => () => videoRef.current?.srcObject?.getTracks().forEach((t) => t.stop()), []);

  async function save(descriptors) {
    setPhase('saving');
    try {
      await api.put(`/employees/${employee._id}/face`, { descriptors: descriptors.map((d) => Array.from(d)) });
      toast.success(`Visage de ${employee.name} enregistré`);
      setPhase('done');
      onDone?.();
    } catch (err) {
      toast.error(errorMessage(err));
      setPhase('choose');
    }
  }

  async function fromCamera() {
    setPhase('camera');
    setSamples([]);
    try {
      await loadFaceModels();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setHint('Regardez la caméra, puis bougez légèrement la tête');
      const collected = [];
      while (collected.length < SAMPLES && videoRef.current?.srcObject) {
        const all = await faceapi.detectAllFaces(videoRef.current, detectorOptions(416)).withFaceLandmarks().withFaceDescriptors();
        if (all.length === 1) {
          collected.push(all[0].descriptor);
          setSamples([...collected]);
          await new Promise((r) => setTimeout(r, 600));
        } else {
          setHint(all.length === 0 ? 'Aucun visage détecté — approchez-vous' : 'Une seule personne doit être face à la caméra');
          await new Promise((r) => setTimeout(r, 300));
        }
      }
      stream.getTracks().forEach((t) => t.stop());
      if (collected.length === SAMPLES) await save(collected);
    } catch (err) {
      toast.error(err?.name === 'NotAllowedError' ? 'Accès caméra refusé' : errorMessage(err));
      setPhase('choose');
    }
  }

  async function fromPhoto() {
    if (!employee.photo) return toast.error("Cet employé n'a pas de photo");
    setPhase('saving');
    try {
      await loadFaceModels();
      const img = await faceapi.fetchImage(photoUrl(employee.photo));
      const det = await faceapi.detectSingleFace(img, detectorOptions(512)).withFaceLandmarks().withFaceDescriptor();
      if (!det) throw new Error('Aucun visage détecté sur la photo');
      await save([det.descriptor]);
    } catch (err) {
      toast.error(errorMessage(err));
      setPhase('choose');
    }
  }

  if (phase === 'done') {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-emerald-600">
        <CheckCircle2 className="h-12 w-12" />
        <p className="font-medium">Visage enregistré</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {phase === 'choose' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button onClick={fromCamera} className="btn-primary flex items-center justify-center gap-2 !py-4">
            <Camera className="h-5 w-5" /> Capturer avec la caméra
          </button>
          <button onClick={fromPhoto} disabled={!employee.photo} className="btn-secondary flex items-center justify-center gap-2 !py-4">
            <ImageIcon className="h-5 w-5" /> Utiliser la photo
          </button>
          <p className="text-xs text-slate-500 sm:col-span-2">
            La capture caméra ({SAMPLES} échantillons) donne une reconnaissance plus fiable qu'une seule photo.
          </p>
        </div>
      )}
      <div className={phase === 'camera' ? 'space-y-3' : 'hidden'}>
        <video ref={videoRef} muted playsInline className="w-full -scale-x-100 rounded-xl bg-slate-900" />
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">{hint}</span>
          <span className="font-semibold text-blue-600">
            {samples.length}/{SAMPLES}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-blue-600 transition-all" style={{ width: `${(samples.length / SAMPLES) * 100}%` }} />
        </div>
      </div>
      {phase === 'saving' && (
        <div className="flex items-center justify-center gap-2 py-6 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" /> Enregistrement…
        </div>
      )}
    </div>
  );
}
