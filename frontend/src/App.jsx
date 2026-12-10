import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';

// Public Pages
import LandingPage from './pages/LandingPage';
import RoleSelection from './pages/RoleSelection';
import Login from './pages/Login';
import Register from './pages/Register';
import DoctorApply from './pages/DoctorApply';

// Protected Pages
import DoctorPending from './pages/DoctorPending';
import PatientDashboard from './pages/PatientDashboard';
import ReceptionistDashboard from './pages/ReceptionistDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import AdminDashboard from './pages/AdminDashboard';

const redirectForRole = (user) => {
  if (!user) return '/login';
  if (user.role === 'patient') return '/patient';
  if (user.role === 'receptionist') return '/receptionist';
  if (user.role === 'admin') return '/admin';
  if (user.role === 'doctor') {
    return (user.verificationStatus || 'approved') === 'approved'
      ? '/doctor'
      : '/doctor-status';
  }
  return '/login';
};

// Protected Route Guard
const ProtectedRoute = ({ children, allowedRoles, requireApprovedDoctor = false }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Verifying credentials...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={redirectForRole(user)} replace />;
  }

  if (
    requireApprovedDoctor &&
    user.role === 'doctor' &&
    (user.verificationStatus || 'approved') !== 'approved'
  ) {
    return <Navigate to="/doctor-status" replace />;
  }

  return children;
};

// Guard for pending/rejected doctor application status page
const DoctorStatusRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'doctor') return <Navigate to={redirectForRole(user)} replace />;
  if ((user.verificationStatus || 'approved') === 'approved') {
    return <Navigate to="/doctor" replace />;
  }

  return <DoctorPending />;
};

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Landing & Auth Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/signup" element={<RoleSelection />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/apply-doctor" element={<DoctorApply />} />

              {/* Doctor Verification Status Route */}
              <Route path="/doctor-status" element={<DoctorStatusRoute />} />

              {/* Role-Specific Protected Dashboards */}
              <Route
                path="/patient"
                element={
                  <ProtectedRoute allowedRoles={['patient', 'admin']}>
                    <PatientDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/receptionist"
                element={
                  <ProtectedRoute allowedRoles={['receptionist', 'admin']}>
                    <ReceptionistDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/doctor"
                element={
                  <ProtectedRoute allowedRoles={['doctor', 'admin']} requireApprovedDoctor={true}>
                    <DoctorDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
