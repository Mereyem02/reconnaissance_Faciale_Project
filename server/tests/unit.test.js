const test = require('node:test');
const assert = require('node:assert/strict');
const { euclideanDistance, bestMatch, isValidDescriptor } = require('../utils/faceMatch');
const { dayKey, isLate, minutesBetween } = require('../utils/time');
const { directionFor } = require('../controllers/movementController');

const vec = (v) => Array(128).fill(v);

test('isValidDescriptor accepts only 128 finite numbers', () => {
  assert.equal(isValidDescriptor(vec(0.1)), true);
  assert.equal(isValidDescriptor(vec(0.1).slice(1)), false);
  assert.equal(isValidDescriptor([...vec(0).slice(1), NaN]), false);
  assert.equal(isValidDescriptor('nope'), false);
});

test('euclideanDistance', () => {
  assert.equal(euclideanDistance([0, 0], [3, 4]), 5);
});

test('bestMatch returns the closest employee under the threshold', () => {
  const gallery = [
    { id: 'a', descriptors: [vec(0)] },
    { id: 'b', descriptors: [vec(0.5)] },
  ];
  assert.equal(bestMatch(vec(0.01), gallery, 0.5).id, 'a');
  assert.equal(bestMatch(vec(0.49), gallery, 0.5).id, 'b');
  assert.equal(bestMatch(vec(5), gallery, 0.5).id, null);
});

test('dayKey / isLate / minutesBetween', () => {
  assert.equal(dayKey(new Date(2025, 5, 3, 10, 0)), '2025-06-03');
  assert.equal(isLate(new Date(2025, 5, 3, 8, 30), '08:30'), false);
  assert.equal(isLate(new Date(2025, 5, 3, 8, 31), '08:30'), true);
  assert.equal(minutesBetween(new Date(2025, 0, 1, 8), new Date(2025, 0, 1, 17, 30)), 570);
});

test('movement direction', () => {
  assert.equal(directionFor(undefined, 'Entrée'), 'entrée');
  assert.equal(directionFor('Atelier', 'Sortie'), 'sortie');
  assert.equal(directionFor('Entrée', 'Atelier'), 'déplacement');
});
