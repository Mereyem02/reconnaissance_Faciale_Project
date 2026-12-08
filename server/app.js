const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { requireAuth } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');

function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

  // Employee photos (read by the browser to show avatars and, as a fallback, to compute descriptors).
  app.use('/api/images', express.static(path.join(__dirname, 'public', 'images'), { maxAge: '1h' }));

  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/employees', requireAuth, require('./routes/employeeRoutes'));
  app.use('/api/attendance', requireAuth, require('./routes/attendanceRoutes'));
  app.use('/api/movements', requireAuth, require('./routes/movementRoutes'));
  app.use('/api/alerts', requireAuth, require('./routes/alertRoutes'));
  app.use('/api/stats', requireAuth, require('./routes/statsRoutes'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
