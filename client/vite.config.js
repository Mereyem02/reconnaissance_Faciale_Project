import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          faceapi: ['face-api.js'],
          charts: ['recharts'],
          vendor: ['react', 'react-dom', 'react-router-dom', 'framer-motion', 'socket.io-client', 'axios'],
        },
      },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
});
