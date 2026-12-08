import { describe, it, expect } from 'vitest';
import { FaceTracker, zoneFor } from '../tracker';

const box = (x, y = 100) => ({ x, y, width: 80, height: 80 });
const det = (x, employeeId = 'e1', label = 'Alice') => ({ box: box(x), employeeId, label });

describe('zoneFor', () => {
  it('maps x to equal vertical strips', () => {
    const zones = ['Entrée', 'Atelier', 'Sortie'];
    expect(zoneFor(10, 600, zones)).toBe('Entrée');
    expect(zoneFor(300, 600, zones)).toBe('Atelier');
    expect(zoneFor(599, 600, zones)).toBe('Sortie');
    expect(zoneFor(700, 600, zones)).toBe('Sortie');
  });
});

describe('FaceTracker', () => {
  it('keeps the same id while a face moves a little', () => {
    const t = new FaceTracker({ frameWidth: 600 });
    const a = t.update([det(100)]).tracks[0].id;
    const b = t.update([det(130)]).tracks[0].id;
    expect(b).toBe(a);
  });

  it('creates separate tracks for two faces', () => {
    const t = new FaceTracker({ frameWidth: 600 });
    const { tracks } = t.update([det(50, 'e1'), det(450, 'e2', 'Bob')]);
    expect(tracks.map((x) => x.id)).toHaveLength(2);
  });

  it('smooths identity by majority vote', () => {
    const t = new FaceTracker({ frameWidth: 600 });
    t.update([det(100)]);
    t.update([det(100)]);
    const { tracks } = t.update([det(100, null, 'Inconnu')]);
    expect(tracks[0].label).toBe('Alice');
  });

  it('reports a zone transition only once the face is stable in the new zone', () => {
    const t = new FaceTracker({ frameWidth: 600, zones: ['Entrée', 'Atelier', 'Sortie'], zoneStableFrames: 2, maxDistance: 1000 });
    expect(t.update([det(20)]).events).toHaveLength(0);
    const first = t.update([det(20)]).events;
    expect(first).toEqual([expect.objectContaining({ fromZone: null, toZone: 'Entrée', employeeId: 'e1' })]);
    expect(t.update([det(260)]).events).toHaveLength(0); // one frame in Atelier: not yet
    const moved = t.update([det(270)]).events;
    expect(moved).toEqual([expect.objectContaining({ fromZone: 'Entrée', toZone: 'Atelier' })]);
  });

  it('drops tracks after too many missed frames', () => {
    const t = new FaceTracker({ frameWidth: 600, maxMissed: 1 });
    t.update([det(100)]);
    t.update([]);
    t.update([]);
    expect(t.tracks.size).toBe(0);
  });
});
