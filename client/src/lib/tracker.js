// Multi-face tracker: gives every face a stable track id across frames (centroid
// matching), smooths the recognised identity over time and reports when a person
// moves from one zone of the camera view to another.
// Pure logic — boxes are plain { x, y, width, height } objects.

export function centroid(box) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Zones are vertical strips of equal width, from left to right of the displayed image. */
export function zoneFor(x, frameWidth, zones) {
  if (!zones || zones.length === 0) return null;
  const i = Math.floor((x / frameWidth) * zones.length);
  return zones[Math.max(0, Math.min(zones.length - 1, i))];
}

function majority(labels) {
  const counts = new Map();
  for (const l of labels) counts.set(l, (counts.get(l) || 0) + 1);
  let best = null;
  let bestCount = 0;
  for (const [l, c] of counts) {
    if (c > bestCount) {
      best = l;
      bestCount = c;
    }
  }
  return best;
}

export class FaceTracker {
  constructor({
    zones = [],
    frameWidth = 640,
    maxDistance = 120, // px a face may move between two frames and keep its id
    maxMissed = 5, // frames a track survives without a detection
    labelHistory = 7, // frames used for identity voting
    zoneStableFrames = 3, // frames a face must stay in a zone before a transition is reported
  } = {}) {
    Object.assign(this, { zones, frameWidth, maxDistance, maxMissed, labelHistory, zoneStableFrames });
    this.nextId = 1;
    this.tracks = new Map();
  }

  /**
   * @param {{ box, label, employeeId?, distance?, data? }[]} detections
   * @param {number} now
   * @returns {{ tracks: object[], events: { trackId, label, employeeId, fromZone, toZone }[] }}
   */
  update(detections, now = Date.now()) {
    const events = [];
    const unmatched = new Set(this.tracks.keys());

    // Greedy nearest-centroid assignment.
    const pairs = [];
    detections.forEach((det, di) => {
      const c = centroid(det.box);
      for (const [id, track] of this.tracks) {
        const d = Math.hypot(c.x - track.centroid.x, c.y - track.centroid.y);
        if (d <= this.maxDistance) pairs.push({ di, id, d });
      }
    });
    pairs.sort((a, b) => a.d - b.d);
    const usedDetections = new Set();
    for (const { di, id } of pairs) {
      if (usedDetections.has(di) || !unmatched.has(id)) continue;
      usedDetections.add(di);
      unmatched.delete(id);
      this.#apply(this.tracks.get(id), detections[di], now, events);
    }

    detections.forEach((det, di) => {
      if (usedDetections.has(di)) return;
      const track = { id: this.nextId++, labels: [], firstSeen: now, missed: 0, zone: null, pendingZone: null, pendingCount: 0 };
      this.tracks.set(track.id, track);
      this.#apply(track, det, now, events);
    });

    for (const id of unmatched) {
      const track = this.tracks.get(id);
      track.missed += 1;
      if (track.missed > this.maxMissed) this.tracks.delete(id);
    }

    return { tracks: this.activeTracks(), events };
  }

  activeTracks() {
    return [...this.tracks.values()].filter((t) => t.missed === 0);
  }

  #apply(track, det, now, events) {
    track.box = det.box;
    track.centroid = centroid(det.box);
    track.lastSeen = now;
    track.missed = 0;
    track.data = det.data;
    track.distance = det.distance;
    track.labels.push(det.employeeId ? `${det.employeeId}|${det.label}` : 'unknown|Inconnu');
    if (track.labels.length > this.labelHistory) track.labels.shift();
    const [employeeId, label] = majority(track.labels).split('|');
    track.employeeId = employeeId === 'unknown' ? null : employeeId;
    track.label = label;

    const zone = zoneFor(track.centroid.x, this.frameWidth, this.zones);
    if (!zone) return;
    if (zone === track.zone) {
      track.pendingZone = null;
      track.pendingCount = 0;
      return;
    }
    if (zone === track.pendingZone) track.pendingCount += 1;
    else {
      track.pendingZone = zone;
      track.pendingCount = 1;
    }
    // Also applies to a new track, so its identity vote has settled before the first event.
    if (track.pendingCount >= this.zoneStableFrames) {
      events.push({ trackId: track.id, label: track.label, employeeId: track.employeeId, fromZone: track.zone, toZone: zone });
      track.zone = zone;
      track.pendingZone = null;
      track.pendingCount = 0;
    }
  }
}
