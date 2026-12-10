import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { Activity, Lock, Mail, ArrowRight, UserCheck, ArrowLeft } from 'lucide-react';

const getPostLoginRoute = (user) => {
  if (!user) return '/';
  if (user.role === 'patient') return '/patient';
  if (user.role === 'receptionist') return '/receptionist';
  if (user.role === 'admin') return '/admin';
  if (user.role === 'doctor') {
    return (user.verificationStatus || 'approved') === 'approved'
      ? '/doctor'
      : '/doctor-status';
  }
  return '/';
};

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, quickLogin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const user = await login(email, password);
      navigate(getPostLoginRoute(user));
    } catch {
      // toast shown in AuthContext
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (role) => {
    try {
      setLoading(true);
      const user = await quickLogin(role);
      navigate(getPostLoginRoute(user));
    } catch {
      // toast shown in AuthContext
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-100 p-8 sm:p-10 relative overflow-hidden">
        {/* Glow decoration */}
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-40 h-40 rounded-full bg-blue-500/10 blur-2xl pointer-events-none" />

        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        {/* Brand */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
            <Activity className="w-7 h-7 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">MediQueue</h1>
            <p className="text-xs text-slate-600 font-medium">AI-Powered Clinic Management System</p>
          </div>
        </div>

        {/* 1-Click Demo Accounts */}
        <div className="mb-6 bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>1-Click Demo Roles:</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickLogin('patient')}
              className="py-2 px-2 rounded-xl text-xs font-bold bg-white text-blue-700 border border-slate-200 hover:border-blue-400 hover:shadow-xs transition text-center disabled:opacity-50"
            >
              Patient
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickLogin('receptionist')}
              className="py-2 px-2 rounded-xl text-xs font-bold bg-white text-emerald-700 border border-slate-200 hover:border-emerald-400 hover:shadow-xs transition text-center disabled:opacity-50"
            >
              Receptionist
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickLogin('doctor')}
              className="py-2 px-2 rounded-xl text-xs font-bold bg-white text-purple-700 border border-slate-200 hover:border-purple-400 hover:shadow-xs transition text-center disabled:opacity-50"
            >
              Doctor
            </button>
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-[11px] text-slate-500">
              Demo password: <span className="font-semibold text-slate-700">password123</span>
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickLogin('admin')}
              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 transition disabled:opacity-50"
            >
              Admin Demo →
            </button>
          </div>
        </div>

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@mediqueue.com"
                className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 px-4 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/25 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In to Portal'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-500">
          New to MediQueue?{' '}
          <Link to="/signup" className="text-blue-600 hover:text-blue-700 font-bold">
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
