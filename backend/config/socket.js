const { Server } = require('socket.io');

let io = null;

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    // Join role-specific or entity-specific rooms
    socket.on('join_room', (room) => {
      socket.join(room);
      console.log(`[Socket] ${socket.id} joined room: ${room}`);
    });

    socket.on('leave_room', (room) => {
      socket.leave(room);
      console.log(`[Socket] ${socket.id} left room: ${room}`);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io has not been initialized yet!');
  }
  return io;
};

// Real-time helper dispatchers
const emitAppointmentBooked = (appointmentData) => {
  if (!io) return;
  // Notify receptionist dashboard
  io.to('receptionist').emit('appointment:created', appointmentData);
  // Notify the assigned doctor if doctor is connected
  if (appointmentData.doctorId) {
    const docId = typeof appointmentData.doctorId === 'object' ? appointmentData.doctorId._id : appointmentData.doctorId;
    io.to(`doctor:${docId}`).emit('appointment:created', appointmentData);
  }
};

const emitQueueStatusChanged = (updateData) => {
  if (!io) return;
  // Broadcast to receptionists
  io.to('receptionist').emit('queue:status_changed', updateData);
  // Broadcast to relevant doctor
  if (updateData.doctorId) {
    const docId = typeof updateData.doctorId === 'object' ? updateData.doctorId._id : updateData.doctorId;
    io.to(`doctor:${docId}`).emit('queue:status_changed', updateData);
  }
  // Broadcast to the patient
  if (updateData.patientId) {
    const patId = typeof updateData.patientId === 'object' ? updateData.patientId._id : updateData.patientId;
    io.to(`patient:${patId}`).emit('queue:status_changed', updateData);
  }
};

const emitAppointmentCancelled = (cancelData) => {
  if (!io) return;
  io.to('receptionist').emit('appointment:cancelled', cancelData);
  if (cancelData.doctorId) {
    const docId = typeof cancelData.doctorId === 'object' ? cancelData.doctorId._id : cancelData.doctorId;
    io.to(`doctor:${docId}`).emit('appointment:cancelled', cancelData);
  }
  if (cancelData.patientId) {
    const patId = typeof cancelData.patientId === 'object' ? cancelData.patientId._id : cancelData.patientId;
    io.to(`patient:${patId}`).emit('appointment:cancelled', cancelData);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitAppointmentBooked,
  emitQueueStatusChanged,
  emitAppointmentCancelled,
};
