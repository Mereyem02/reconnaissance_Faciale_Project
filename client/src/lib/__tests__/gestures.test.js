import { describe, it, expect } from 'vitest';
import { eyeAspectRatio, yawRatio, createLivenessSession, randomChallenges } from '../gestures';

const eye = (open) => [
  { x: 0, y: 0 },
  { x: 1, y: -open },
  { x: 2, y: -open },
  { x: 3, y: 0 },
  { x: 2, y: open },
  { x: 1, y: open },
];

function face(noseX) {
  const pts = Array.from({ length: 68 }, () => ({ x: 50, y: 50 }));
  pts[0] = { x: 0, y: 50 };
  pts[16] = { x: 100, y: 50 };
  pts[30] = { x: noseX, y: 50 };
  return pts;
}

describe('eyeAspectRatio', () => {
  it('is larger for open eyes than closed eyes', () => {
    expect(eyeAspectRatio(eye(0.6))).toBeCloseTo(0.4);
    expect(eyeAspectRatio(eye(0.1))).toBeLessThan(0.2);
  });
});

describe('yawRatio', () => {
  it('is ~0 when facing the camera and signed when turning', () => {
    expect(yawRatio(face(50))).toBeCloseTo(0);
    expect(yawRatio(face(70))).toBeCloseTo(0.2);
    expect(yawRatio(face(30))).toBeCloseTo(-0.2);
  });
});

describe('randomChallenges', () => {
  it('returns distinct challenges', () => {
    const c = randomChallenges(3, () => 0);
    expect(new Set(c).size).toBe(3);
  });
});

describe('createLivenessSession', () => {
  const neutral = { ear: 0.3, yaw: 0, happy: 0 };

  it('passes when the person blinks then turns left', () => {
    const s = createLivenessSession({ challenges: ['BLINK', 'TURN_LEFT'], now: 0 });
    expect(s.update(neutral, 100).state).toBe('pending');
    s.update({ ...neutral, ear: 0.1 }, 200); // eyes closed
    const afterBlink = s.update(neutral, 300); // eyes open again
    expect(afterBlink.completed).toEqual(['BLINK']);
    expect(afterBlink.challenge).toBe('TURN_LEFT');
    s.update({ ...neutral, yaw: 0.2 }, 400);
    expect(s.update({ ...neutral, yaw: 0.2 }, 500).state).toBe('passed');
  });

  it('a static photo (no change) fails after the timeout', () => {
    const s = createLivenessSession({ challenges: ['BLINK', 'SMILE'], timeoutMs: 1000, now: 0 });
    for (let t = 0; t <= 900; t += 100) expect(s.update(neutral, t).state).toBe('pending');
    expect(s.update(neutral, 1100).state).toBe('failed');
  });

  it('ignores a single noisy frame for pose challenges', () => {
    const s = createLivenessSession({ challenges: ['TURN_RIGHT'], now: 0 });
    s.update({ ...neutral, yaw: -0.3 }, 100);
    expect(s.update(neutral, 200).state).toBe('pending');
    s.update({ ...neutral, yaw: -0.3 }, 300);
    expect(s.update({ ...neutral, yaw: -0.3 }, 400).state).toBe('passed');
  });

  it('open eyes alone never count as a blink', () => {
    const s = createLivenessSession({ challenges: ['BLINK'], now: 0 });
    for (let t = 0; t < 1000; t += 100) s.update(neutral, t);
    expect(s.state).toBe('pending');
  });
});
