import { io } from 'socket.io-client';
import { API_URL, auth } from './api';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(API_URL, { autoConnect: false, auth: (cb) => cb({ token: auth.token }) });
  }
  if (!socket.connected && auth.token) socket.connect();
  return socket;
}

export function closeSocket() {
  if (socket) socket.disconnect();
  socket = null;
}
