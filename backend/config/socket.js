const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { corsOptions } = require('./cors');

let io = null;

const extractId = (val) => {
  if (!val) return null;
  if (typeof val === 'object' && val._id) return val._id.toString();
  return val.toString();
};

const canJoinRoom = (socket, room) => {
  const user = socket.user;
  if (!user) return false;

  if (user.role === 'admin') return true;

  if (room === 'receptionist') {
    return user.role === 'receptionist';
  }

  if (room.startsWith('doctor:')) {
    const requestedDocId = room.slice('doctor:'.length);
    return (
      user.role === 'doctor' &&
      socket.doctorProfileId &&
      socket.doctorProfileId === requestedDocId
    );
  }

  if (room.startsWith('patient:')) {
    const requestedPatId = room.slice('patient:'.length);
    return user._id.toString() === requestedPatId;
  }

  // Sanitized non-PII slot availability room for live SlotPicker / Doctor updates
  if (room.startsWith('slots:')) {
    return true;
  }

  return false;
};

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: corsOptions,
    transports: ['websocket', 'polling'],
  });

  // Authenticate every socket connection via JWT
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const token =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null);

      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'mediqueue_super_secret_jwt_key_2026_clinic_secure'
      );
      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      socket.user = user;
      if (user.role === 'doctor') {
        if ((user.verificationStatus || 'approved') !== 'approved') {
          socket.doctorProfileId = null;
        } else {
          const doctorProfile = await Doctor.findOne({ userId: user._id }).select('_id');
          socket.doctorProfileId = doctorProfile ? doctorProfile._id.toString() : null;
        }
      }

      next();
    } catch (err) {
      console.warn(`[Socket Auth] Rejected connection: ${err.message}`);
      next(new Error('Authentication error: Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(
      `[Socket] Client connected: ${socket.id} (user=${socket.user._id}, role=${socket.user.role})`
    );

    socket.on('join_room', (room) => {
      if (typeof room !== 'string' || !room.trim()) return;
      const targetRoom = room.trim();

      if (!canJoinRoom(socket, targetRoom)) {
        console.warn(
          `[Socket] Unauthorized join_room attempt by ${socket.user._id} (${socket.user.role}) for room: ${targetRoom}`
        );
        return;
      }

      socket.join(targetRoom);
      console.log(`[Socket] ${socket.id} joined room: ${targetRoom}`);
    });

    socket.on('leave_room', (room) => {
      if (typeof room !== 'string' || !room.trim()) return;
      const targetRoom = room.trim();
      socket.leave(targetRoom);
      console.log(`[Socket] ${socket.id} left room: ${targetRoom}`);
    });

    socket.on('disconnect', (reason) => {
      console.log(`[Socket] Client disconnected: ${socket.id} (${reason})`);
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

const emitAppointmentBooked = (appointmentData) => {
  if (!io || !appointmentData) return;

  io.to('receptionist').emit('appointment:created', appointmentData);

  const docId = extractId(appointmentData.doctorId);
  if (docId) {
    io.to(`doctor:${docId}`).emit('appointment:created', appointmentData);
  }
};

const emitQueueStatusChanged = (updateData) => {
  if (!io || !updateData) return;

  io.to('receptionist').emit('queue:status_changed', updateData);

  const docId = extractId(updateData.doctorId);
  if (docId) {
    io.to(`doctor:${docId}`).emit('queue:status_changed', updateData);
  }

  const patId = extractId(updateData.patientId);
  if (patId) {
    io.to(`patient:${patId}`).emit('queue:status_changed', updateData);
  }
};

const emitAppointmentCancelled = (cancelData) => {
  if (!io || !cancelData) return;

  io.to('receptionist').emit('appointment:cancelled', cancelData);

  const docId = extractId(cancelData.doctorId);
  if (docId) {
    io.to(`doctor:${docId}`).emit('appointment:cancelled', cancelData);
  }

  const patId = extractId(cancelData.patientId);
  if (patId) {
    io.to(`patient:${patId}`).emit('appointment:cancelled', cancelData);
  }
};

const emitSlotUpdated = (slotPayload) => {
  if (!io || !slotPayload) return;

  const docId = extractId(slotPayload.doctorId);
  if (!docId) return;

  // Strictly sanitized payload (no patient PII)
  const safePayload = {
    slotId: slotPayload.slotId || null,
    doctorId: docId,
    date: slotPayload.date,
    startTime: slotPayload.startTime || null,
    endTime: slotPayload.endTime || null,
    status: slotPayload.status || null,
    action: slotPayload.action || 'updated',
  };

  io.to(`slots:${docId}`).emit('slot:updated', safePayload);
  io.to(`doctor:${docId}`).emit('slot:updated', safePayload);
};

module.exports = {
  initSocket,
  getIO,
  emitAppointmentBooked,
  emitQueueStatusChanged,
  emitAppointmentCancelled,
  emitSlotUpdated,
};
