import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { Activity, LogOut, Wifi, WifiOff } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const Navbar = () => {
  const { user, logout, quickLogin } = useAuth();
  const { isConnected } = useSocket();
  const navigate = useNavigate();

  const handleRoleSwitch = async (role) => {
    try {
      const switchedUser = await quickLogin(role);
      if (role === 'patient') navigate('/patient');
      else if (role === 'receptionist') navigate('/receptionist');
      else if (role === 'admin') navigate('/admin');
      else if (role === 'doctor') {
        navigate(
          (switchedUser?.verificationStatus || 'approved') === 'approved'
            ? '/doctor'
            : '/doctor-status'
        );
      }
    } catch {
      // error toast shown in AuthContext
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <Activity className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-950 to-blue-700 bg-clip-text text-transparent">
                MediQueue
              </span>
              <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
                AI Clinic
              </span>
            </div>
            <p className="text-[11px] text-slate-600 hidden sm:block font-medium">Smart Queue & Consultation Platform</p>
          </div>
        </Link>

        {/* Center: Live Socket Status + Persona Switcher */}
        <div className="hidden lg:flex items-center gap-4">
          {/* Socket status */}
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
              isConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {isConnected ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping mr-0.5" />
                <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                <span>Live Socket Active</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                <span>Socket Connecting...</span>
              </>
            )}
          </div>

          {/* Quick Demo Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <span className="px-2 font-semibold text-slate-500 uppercase text-[10px] tracking-wider">
              Demo Switch:
            </span>
            <button
              onClick={() => handleRoleSwitch('patient')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                user?.role === 'patient'
                  ? 'bg-white text-blue-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Patient
            </button>
            <button
              onClick={() => handleRoleSwitch('receptionist')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                user?.role === 'receptionist'
                  ? 'bg-white text-blue-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Receptionist
            </button>
            <button
              onClick={() => handleRoleSwitch('doctor')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                user?.role === 'doctor'
                  ? 'bg-white text-blue-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Doctor
            </button>
          </div>
        </div>

        {/* User profile & actions */}
        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-semibold text-slate-800">{user.name}</div>
                <div className="text-xs text-blue-600 capitalize font-medium">{user.role} Portal</div>
              </div>
              <div className="w-9 h-9 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-700 font-bold">
                {user.name.charAt(0)}
              </div>
              <button
                onClick={logout}
                title="Log Out"
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition shadow-xs"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
