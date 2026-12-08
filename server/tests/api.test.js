// HTTP-level checks that do not need a database: routing, auth guard, validation.
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const createApp = require('../app');
const { signToken } = require('../middleware/auth');

const app = createApp();

test('GET /api/health is public', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('protected routes reject requests without a token', async () => {
  for (const url of ['/api/employees', '/api/attendance/today', '/api/alerts', '/api/movements', '/api/stats/overview']) {
    const res = await request(app).get(url);
    assert.equal(res.status, 401, url);
  }
});

test('protected routes reject a forged token', async () => {
  const res = await request(app).get('/api/employees').set('Authorization', 'Bearer abc.def.ghi');
  assert.equal(res.status, 401);
});

test('login validates its body', async () => {
  const res = await request(app).post('/api/auth/login').send({});
  assert.equal(res.status, 400);
});

test('face enrollment rejects malformed descriptors before touching the DB', async () => {
  const token = signToken({ _id: '507f1f77bcf86cd799439011' });
  const res = await request(app)
    .put('/api/employees/507f1f77bcf86cd799439011/face')
    .set('Authorization', `Bearer ${token}`)
    .send({ descriptors: [[1, 2, 3]] });
  assert.equal(res.status, 400);
});

test('unknown routes return 404 JSON', async () => {
  const res = await request(app).get('/api/nope');
  assert.equal(res.status, 404);
});
