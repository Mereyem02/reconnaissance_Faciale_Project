// Gesture-based liveness detection ("anti-fraud") built on face-api.js 68-point landmarks.
// A printed photo or a phone screen held in front of the camera cannot blink, turn
// its head or smile on demand, so a check-in is only accepted after the person
// performs a short random sequence of gestures.
//
// All functions here are pure (no DOM, no face-api import) so they can be unit-tested.

export const CHALLENGES = {
  BLINK: { id: 'BLINK', label: 'Clignez des yeux' },
  TURN_LEFT: { id: 'TURN_LEFT', label: 'Tournez la tête vers votre gauche' },
  TURN_RIGHT: { id: 'TURN_RIGHT', label: 'Tournez la tête vers votre droite' },
  SMILE: { id: 'SMILE', label: 'Souriez' },
};

export const THRESHOLDS = {
  EYE_CLOSED: 0.2, // eye aspect ratio below which eyes are considered closed
  EYE_OPEN: 0.25, // ... and above which they are open again (hysteresis)
  YAW: 0.13, // nose offset from the face centre, as a fraction of face width
  SMILE: 0.7, // face-api "happy" expression probability
  HOLD_FRAMES: 2, // consecutive frames a pose must be held
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Eye aspect ratio (Soukupová & Čech, 2016) from the 6 points of one eye. */
export function eyeAspectRatio(eye) {
  if (!eye || eye.length < 6) return 0;
  const horizontal = dist(eye[0], eye[3]);
  if (horizontal === 0) return 0;
  return (dist(eye[1], eye[5]) + dist(eye[2], eye[4])) / (2 * horizontal);
}

/**
 * Horizontal head rotation estimate in [-0.5, 0.5] from the 68 landmark positions.
 * 0 = facing the camera. Positive = the nose moved towards the right of the raw
 * (non-mirrored) camera image, i.e. the person turned to *their* left.
 */
export function yawRatio(points) {
  if (!points || points.length < 68) return 0;
  const left = points[0];
  const right = points[16];
  const nose = points[30];
  const width = right.x - left.x;
  if (width === 0) return 0;
  return (nose.x - left.x) / width - 0.5;
}

/** Extracts the metrics the liveness session needs from a face-api.js detection. */
export function metricsFromDetection(detection) {
  const lm = detection.landmarks;
  const ear = (eyeAspectRatio(lm.getLeftEye()) + eyeAspectRatio(lm.getRightEye())) / 2;
  return {
    ear,
    yaw: yawRatio(lm.positions),
    happy: detection.expressions ? detection.expressions.happy || 0 : 0,
  };
}

/** Picks `count` distinct random challenges. `random` is injectable for tests. */
export function randomChallenges(count = 2, random = Math.random) {
  const pool = Object.keys(CHALLENGES);
  const picked = [];
  const n = Math.min(count, pool.length);
  while (picked.length < n) {
    const [id] = pool.splice(Math.floor(random() * pool.length), 1);
    picked.push(id);
  }
  return picked;
}

/**
 * Liveness session: a small state machine fed with per-frame metrics.
 *   const s = createLivenessSession({ challenges: ['BLINK', 'TURN_LEFT'] });
 *   s.update({ ear, yaw, happy }, Date.now()) -> { state, step, instruction, completed }
 * state is 'pending' until every challenge is done ('passed') or the timeout expires ('failed').
 */
export function createLivenessSession({
  challenges = randomChallenges(2),
  timeoutMs = 12000,
  now = Date.now(),
  thresholds = THRESHOLDS,
} = {}) {
  const startedAt = now;
  let index = 0;
  let held = 0;
  let eyesClosed = false;
  let state = 'pending';
  const completed = [];

  function snapshot() {
    const current = challenges[index];
    return {
      state,
      step: Math.min(index + 1, challenges.length),
      total: challenges.length,
      challenge: current || null,
      instruction: current ? CHALLENGES[current].label : null,
      completed: [...completed],
      challenges: [...challenges],
    };
  }

  function satisfied(challenge, m) {
    switch (challenge) {
      case 'BLINK':
        if (m.ear < thresholds.EYE_CLOSED) eyesClosed = true;
        else if (eyesClosed && m.ear > thresholds.EYE_OPEN) {
          eyesClosed = false;
          return true; // a full close -> open cycle
        }
        return false;
      case 'TURN_LEFT':
        return m.yaw > thresholds.YAW;
      case 'TURN_RIGHT':
        return m.yaw < -thresholds.YAW;
      case 'SMILE':
        return m.happy > thresholds.SMILE;
      default:
        return false;
    }
  }

  return {
    update(metrics, t = Date.now()) {
      if (state !== 'pending') return snapshot();
      if (t - startedAt > timeoutMs) {
        state = 'failed';
        return snapshot();
      }
      const challenge = challenges[index];
      const ok = satisfied(challenge, metrics);
      // Blinks are events; poses must be held for a few frames to ignore noise.
      held = ok ? held + 1 : 0;
      if ((challenge === 'BLINK' && ok) || held >= thresholds.HOLD_FRAMES) {
        completed.push(challenge);
        index += 1;
        held = 0;
        eyesClosed = false;
        if (index >= challenges.length) state = 'passed';
      }
      return snapshot();
    },
    fail() {
      if (state === 'pending') state = 'failed';
      return snapshot();
    },
    get state() {
      return state;
    },
    snapshot,
  };
}
