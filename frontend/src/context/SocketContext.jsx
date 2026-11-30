import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const toast = useToast();

  useEffect(() => {
    // Socket initialization
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const newSocket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    newSocket.on('connect', () => {
      console.log('[Socket] Connected to server with ID:', newSocket.id);
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('[Socket] Disconnected from server');
      setIsConnected(false);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Room management when user role changes
  useEffect(() => {
    if (!socket || !user) return;

    if (user.role === 'receptionist' || user.role === 'admin') {
      socket.emit('join_room', 'receptionist');
    }

    if (user.role === 'doctor') {
      const docId = user.doctorProfileId || user._id;
      socket.emit('join_room', `doctor:${docId}`);
      socket.emit('join_room', 'receptionist'); // Doctors also listen to general clinic queue
    }

    if (user.role === 'patient') {
      socket.emit('join_room', `patient:${user._id}`);
    }

    // Default global listener for queue updates
    const handleAppointmentCreated = (appointment) => {
      if (user.role === 'receptionist') {
        toast.info(`🔔 New appointment booked: ${appointment.patientId?.name || 'Patient'} for ${appointment.appointmentDate} at ${appointment.slotId?.startTime || ''}`);
      }
    };

    const handleStatusChanged = (updateData) => {
      if (user.role === 'patient' && updateData.patientId?._id === user._id) {
        toast.info(`🏥 Appointment status updated to: ${updateData.status.toUpperCase()}`);
      }
    };

    socket.on('appointment:created', handleAppointmentCreated);
    socket.on('queue:status_changed', handleStatusChanged);

    return () => {
      socket.off('appointment:created', handleAppointmentCreated);
      socket.off('queue:status_changed', handleStatusChanged);
    };
  }, [socket, user, toast]);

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
