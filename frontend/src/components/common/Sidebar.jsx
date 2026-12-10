import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Calendar,
  Users,
  Clock,
  FileText,
  Stethoscope,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

const Sidebar = ({ activeTab, onTabChange }) => {
  const { user } = useAuth();

  const getNavItems = () => {
    if (user?.role === 'patient') {
      return [
        { id: 'browse', label: 'Browse Doctors & Book', icon: Stethoscope },
        { id: 'appointments', label: 'My Appointments', icon: Calendar },
      ];
    }
    if (user?.role === 'receptionist') {
      return [
        { id: 'queue', label: 'Live Queue Desk', icon: Clock },
        { id: 'all-appointments', label: 'Clinic Schedule', icon: Calendar },
      ];
    }
    if (user?.role === 'doctor') {
      return [
        { id: 'today', label: "Today's Queue", icon: LayoutDashboard },
        { id: 'slots', label: 'Manage Slots', icon: Calendar },
        { id: 'consultation', label: 'AI Notes Studio', icon: FileText },
      ];
    }
    if (user?.role === 'admin') {
      return [
        { id: 'applications', label: 'Doctor Applications', icon: Stethoscope },
        { id: 'receptionists', label: 'Manage Receptionists', icon: ShieldCheck },
      ];
    }
    return [];
  };

  const navItems = getNavItems();

  return (
    <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col shrink-0 min-h-[calc(100vh-4rem)] p-4">
      {/* Role Banner */}
      <div className="mb-6 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
          <span>Active Role</span>
        </div>
        <div className="text-sm font-bold text-slate-800 capitalize">
          {user?.role} Portal
        </div>
        <div className="text-xs text-slate-600 truncate mt-0.5">{user?.email}</div>
      </div>

      {/* Nav list */}
      <div className="text-xs font-semibold text-slate-600 uppercase tracking-wider px-3 mb-2">
        Navigation
      </div>
      <nav className="space-y-1.5 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition text-left ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* System Status info box */}
      <div className="mt-auto pt-4 border-t border-slate-200">
        <div className="rounded-xl p-3 bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 text-xs text-slate-600">
          <div className="font-semibold text-blue-900 mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            MediQueue Core
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Real-time double booking prevention active with atomic MongoDB guarantees.
          </p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
