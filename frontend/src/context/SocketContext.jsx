import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext(null);

const PRODUCTION_SOCKET_URL = 'https://mediqueue-backend-wnjg.onrender.com';
const DEVELOPMENT_SOCKET_URL = 'http://localhost:5000';

const resolveSocketUrl = () => {
  const envUrl = (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/+$/, '');

  if (import.meta.env.PROD) {
    if (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) {
      return PRODUCTION_SOCKET_URL;
    }
    return envUrl;
  }

  return envUrl || DEVELOPMENT_SOCKET_URL;
};

export const SOCKET_URL = resolveSocketUrl();

const getTargetRoomsForUser = (user) => {
  if (!user) return [];
  const rooms = [];
  if (user.role === 'receptionist' || user.role === 'admin') {
    rooms.push('receptionist');
  }
  if (user.role === 'doctor') {
    const docId = user.doctorProfileId || user.doctorProfile?._id || user.doctorProfile;
    if (docId) {
      rooms.push(`doctor:${docId}`);
    }
  }
  if (user.role === 'patient') {
    rooms.push(`patient:${user._id}`);
  }
  return rooms;
};

export const SocketProvider = ({ children }) => {
  const { user, token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    if (!token || !user) {
      setSocket(null);
      setIsConnected(false);
      return;
    }

    const newSocket = io(SOCKET_URL, {
      auth: { token },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    const joinRooms = () => {
      const rooms = getTargetRoomsForUser(user);
      rooms.forEach((room) => {
        newSocket.emit('join_room', room);
      });
    };

    const handleConnect = () => {
      console.log(`[Socket] Connected (${newSocket.id}) to ${SOCKET_URL}`);
      setIsConnected(true);
      // Join rooms on initial connection and rejoin automatically after every reconnect
      joinRooms();
    };

    const handleDisconnect = (reason) => {
      console.warn(`[Socket] Disconnected (${reason})`);
      setIsConnected(false);
    };

    const handleConnectError = (err) => {
      console.error(`[Socket] Connection error to ${SOCKET_URL}:`, err.message);
      setIsConnected(false);
    };

    const handleAppointmentCreated = (appointment) => {
      if (user.role === 'receptionist') {
        toastRef.current.info(
          `New appointment booked: ${appointment.patientId?.name || 'Patient'} for ${appointment.appointmentDate} at ${appointment.slotId?.startTime || ''}`
        );
      }
    };

    const handleStatusChanged = (updateData) => {
      const patId = updateData.patientId?._id || updateData.patientId;
      if (user.role === 'patient' && patId === user._id) {
        toastRef.current.info(
          `Appointment status updated to: ${String(updateData.status || '').toUpperCase()}`
        );
      }
    };

    const handleAppointmentCancelled = (cancelData) => {
      const patId = cancelData.patientId?._id || cancelData.patientId;
      if (user.role === 'patient' && patId === user._id) {
        toastRef.current.warning(
          `Appointment on ${cancelData.appointmentDate} was cancelled.`
        );
      }
    };

    newSocket.on('connect', handleConnect);
    newSocket.on('disconnect', handleDisconnect);
    newSocket.on('connect_error', handleConnectError);
    newSocket.on('appointment:created', handleAppointmentCreated);
    newSocket.on('queue:status_changed', handleStatusChanged);
    newSocket.on('appointment:cancelled', handleAppointmentCancelled);

    setSocket(newSocket);

    return () => {
      const rooms = getTargetRoomsForUser(user);
      if (newSocket.connected) {
        rooms.forEach((room) => newSocket.emit('leave_room', room));
      }
      newSocket.off('connect', handleConnect);
      newSocket.off('disconnect', handleDisconnect);
      newSocket.off('connect_error', handleConnectError);
      newSocket.off('appointment:created', handleAppointmentCreated);
      newSocket.off('queue:status_changed', handleStatusChanged);
      newSocket.off('appointment:cancelled', handleAppointmentCancelled);
      newSocket.disconnect();
      setIsConnected(false);
      setSocket(null);
    };
  }, [token, user?._id, user?.role, user?.doctorProfileId]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
