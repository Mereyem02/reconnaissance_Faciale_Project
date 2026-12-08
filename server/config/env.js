const path = require('path');
const dotenv = require('dotenv');

// Load server/.env first, then the repo-root .env as a fallback.
dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/facetrack',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
  CLIENT_ORIGIN: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  // Euclidean distance under which two face descriptors are considered the same person.
  FACE_MATCH_THRESHOLD: Number(process.env.FACE_MATCH_THRESHOLD) || 0.5,
  // Work-day start used to flag late arrivals (HH:mm, server local time).
  WORKDAY_START: process.env.WORKDAY_START || '08:30',
};

if (!env.JWT_SECRET) {
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  env.JWT_SECRET = 'dev-only-secret-change-me';
  console.warn('⚠️  JWT_SECRET not set — using an insecure development secret.');
}

module.exports = env;
