// services/socket.js
import { io } from 'socket.io-client';

let socket;

export const initSocket = (userId) => {
  if (socket) {
    socket.disconnect();
  }
  
  socket = io('http://localhost:5000', {
    transports: ['websocket'],
    withCredentials: true
  });
  
  socket.on('connect', () => {
    console.log('🔌 Socket connecté');
    // Envoyer les deux événements pour être sûr
    socket.emit('join-room', userId);
    socket.emit('register-user', userId);
  });
  
  return socket;
};

export const getSocket = () => socket;