import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('mediqueue_token'));
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('mediqueue_token');
    if (!storedToken) {
      setUser(null);
      setToken(null);
      return null;
    }
    const res = await api.get('/auth/me');
    setUser(res.data.user);
    return res.data.user;
  }, []);

  useEffect(() => {
    const fetchCurrentUser = async () => {
      const storedToken = localStorage.getItem('mediqueue_token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        await refreshUser();
      } catch (err) {
        console.error('Failed to restore session:', err);
        localStorage.removeItem('mediqueue_token');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchCurrentUser();

    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('mediqueue:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('mediqueue:unauthorized', handleUnauthorized);
    };
  }, [refreshUser]);

  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      const { token: newToken, user: userData } = res.data;

      localStorage.setItem('mediqueue_token', newToken);
      setToken(newToken);
      setUser(userData);
      toast.success(`Welcome back, ${userData.name}!`);
      return userData;
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed. Please check credentials.';
      toast.error(msg);
      throw err;
    }
  };

  // Public Patient registration only
  const register = async ({ name, email, password, phone }) => {
    try {
      const res = await api.post('/auth/register', { name, email, password, phone });
      const { token: newToken, user: userData } = res.data;

      localStorage.setItem('mediqueue_token', newToken);
      setToken(newToken);
      setUser(userData);
      toast.success(`Account registered! Welcome to MediQueue, ${userData.name}.`);
      return userData;
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed.';
      toast.error(msg);
      throw err;
    }
  };

  // Public Doctor verification application
  const applyDoctor = async (applicationData) => {
    try {
      const res = await api.post('/auth/apply-doctor', applicationData);
      const { token: newToken, user: userData } = res.data;

      localStorage.setItem('mediqueue_token', newToken);
      setToken(newToken);
      setUser(userData);
      toast.success('Application submitted! Pending administrator verification.');
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Doctor application submission failed.';
      toast.error(msg);
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem('mediqueue_token');
    setToken(null);
    setUser(null);
    toast.info('Logged out successfully.');
  };

  // Demo switcher credentials helper
  const quickLogin = async (role) => {
    const credentials = {
      patient: { email: 'patient.john@mediqueue.com', password: 'password123' },
      receptionist: { email: 'receptionist@mediqueue.com', password: 'password123' },
      doctor: { email: 'doctor.sarah@mediqueue.com', password: 'password123' },
      admin: { email: 'admin@mediqueue.com', password: 'password123' },
    };

    const target = credentials[role];
    if (target) {
      return await login(target.email, target.password);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        applyDoctor,
        refreshUser,
        logout,
        quickLogin,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
