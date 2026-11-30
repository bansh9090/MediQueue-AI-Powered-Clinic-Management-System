import React from 'react';

const Badge = ({ status, className = '' }) => {
  const getBadgeStyle = (st) => {
    switch (st?.toLowerCase()) {
      case 'available':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20';
      case 'booked':
        return 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/20';
      case 'checked-in':
        return 'bg-cyan-50 text-cyan-700 border-cyan-200 ring-cyan-500/20';
      case 'waiting':
        return 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20';
      case 'in-consultation':
        return 'bg-purple-50 text-purple-700 border-purple-200 ring-purple-500/20 animate-pulse';
      case 'completed':
        return 'bg-slate-100 text-slate-700 border-slate-200 ring-slate-500/20';
      case 'cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20';
      default:
        return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  };

  const getStatusLabel = (st) => {
    switch (st?.toLowerCase()) {
      case 'in-consultation':
        return 'In Consultation';
      case 'checked-in':
        return 'Checked In';
      default:
        return st ? st.charAt(0).toUpperCase() + st.slice(1) : 'Unknown';
    }
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getBadgeStyle(
        status
      )} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-80" />
      {getStatusLabel(status)}
    </span>
  );
};

export default Badge;
