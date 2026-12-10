import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { SOCKET_URL } from '../config/env';

const SocketContext = createContext(null);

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

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const userId = user?._id;
  const userRole = user?.role;
  const doctorProfileId = user?.doctorProfileId || user?.doctorProfile?._id || user?.doctorProfile;

  useEffect(() => {
    if (!token || !userId) {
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
      const rooms = getTargetRoomsForUser({
        _id: userId,
        role: userRole,
        doctorProfileId,
      });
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
      if (userRole === 'receptionist') {
        toastRef.current.info(
          `New appointment booked: ${appointment.patientId?.name || 'Patient'} for ${appointment.appointmentDate} at ${appointment.slotId?.startTime || ''}`
        );
      }
    };

    const handleStatusChanged = (updateData) => {
      const patId = updateData.patientId?._id || updateData.patientId;
      if (userRole === 'patient' && patId === userId) {
        toastRef.current.info(
          `Appointment status updated to: ${String(updateData.status || '').toUpperCase()}`
        );
      }
    };

    const handleAppointmentCancelled = (cancelData) => {
      const patId = cancelData.patientId?._id || cancelData.patientId;
      if (userRole === 'patient' && patId === userId) {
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
      const rooms = getTargetRoomsForUser({
        _id: userId,
        role: userRole,
        doctorProfileId,
      });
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
  }, [token, userId, userRole, doctorProfileId]);

  const activeSocket = token && userId ? socket : null;
  const activeConnected = token && userId ? isConnected : false;

  return (
    <SocketContext.Provider value={{ socket: activeSocket, isConnected: activeConnected }}>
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
