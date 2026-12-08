const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const env = require('./config/env');
const connectDB = require('./config/db');
const createApp = require('./app');

async function start() {
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);

  // Real-time channel: dashboards receive attendance, movement and alert events as they happen.
  const io = new Server(server, { cors: { origin: env.CLIENT_ORIGIN } });
  io.use((socket, next) => {
    try {
      socket.user = jwt.verify(socket.handshake.auth?.token, env.JWT_SECRET);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    socket.emit('welcome', { message: 'Connecté au flux temps réel' });
  });
  app.set('io', io);

  server.listen(env.PORT, () => console.log(`✅ API démarrée sur http://localhost:${env.PORT}`));

  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('❌ Démarrage impossible :', err.message);
  process.exit(1);
});
