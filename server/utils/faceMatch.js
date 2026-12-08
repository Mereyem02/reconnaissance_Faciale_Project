// Pure helpers for comparing 128-d face descriptors produced by face-api.js.

const DESCRIPTOR_LENGTH = 128;

function isValidDescriptor(d) {
  return Array.isArray(d) && d.length === DESCRIPTOR_LENGTH && d.every((v) => typeof v === 'number' && Number.isFinite(v));
}

function euclideanDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Finds the closest enrolled employee for a probe descriptor.
 * @param {number[]} probe
 * @param {{ id: string, descriptors: number[][] }[]} gallery
 * @param {number} threshold
 * @returns {{ id: string|null, distance: number }}
 */
function bestMatch(probe, gallery, threshold) {
  let best = { id: null, distance: Infinity };
  for (const person of gallery) {
    for (const d of person.descriptors || []) {
      if (!isValidDescriptor(d)) continue;
      const distance = euclideanDistance(probe, d);
      if (distance < best.distance) best = { id: person.id, distance };
    }
  }
  if (best.distance > threshold) return { id: null, distance: best.distance };
  return best;
}

module.exports = { DESCRIPTOR_LENGTH, isValidDescriptor, euclideanDistance, bestMatch };
