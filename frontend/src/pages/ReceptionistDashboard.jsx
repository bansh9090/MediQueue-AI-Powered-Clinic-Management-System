import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import LiveQueueTable from '../components/queue/LiveQueueTable';
import StatCard from '../components/common/StatCard';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { formatLocalDate } from '../utils/dateUtils';
import {
  Users,
  Clock,
  Stethoscope,
  CheckCircle2,
  Search,
  Calendar,
  RefreshCw,
} from 'lucide-react';

const ReceptionistDashboard = () => {
  const { socket } = useSocket();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'all-appointments'
  const [todayStr, setTodayStr] = useState(() => formatLocalDate());
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    booked: 0,
    checkedIn: 0,
    waiting: 0,
    inConsultation: 0,
    completed: 0,
    cancelled: 0,
  });
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  // Fetch doctors for filter dropdown
  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const res = await api.get('/doctors');
        setDoctors(res.data.data || []);
      } catch (err) {
        console.error('Failed to load doctors list:', err);
      }
    };
    fetchDoctors();
  }, []);

  const fetchQueue = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError('');
      const params = new URLSearchParams();
      if (activeTab === 'queue') {
        params.append('date', todayStr);
      }
      if (selectedDoctorId !== 'All') params.append('doctorId', selectedDoctorId);
      if (selectedStatus !== 'All') params.append('status', selectedStatus);
      if (activeTab === 'queue' && searchQuery.trim()) {
        params.append('search', searchQuery.trim());
      }

      const endpoint =
        activeTab === 'all-appointments'
          ? `/staff/appointments?${params.toString()}`
          : `/staff/queue?${params.toString()}`;

      const res = await api.get(endpoint);
      let rows = res.data.data || [];

      if (activeTab === 'all-appointments' && searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        rows = rows.filter((apt) => {
          const patientName = apt.patientId?.name?.toLowerCase() || '';
          const patientPhone = apt.patientId?.phone?.toLowerCase() || '';
          const doctorName = apt.doctorId?.userId?.name?.toLowerCase() || '';
          return patientName.includes(q) || patientPhone.includes(q) || doctorName.includes(q);
        });
      }

      setAppointments(rows);
      if (res.data.stats) {
        setStats(res.data.stats);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch patient queue.';
      setFetchError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [activeTab, todayStr, selectedDoctorId, selectedStatus, searchQuery, toast]);

  useEffect(() => {
    fetchQueue();
  }, [activeTab, todayStr, selectedDoctorId, selectedStatus]);

  const refreshTodayStats = useCallback(async () => {
    try {
      const res = await api.get(`/staff/queue?date=${todayStr}`);
      if (res.data.stats) setStats(res.data.stats);
    } catch (err) {
      console.warn('Failed to refresh queue stats:', err.message);
    }
  }, [todayStr]);

  // Real-time synchronization using Socket.IO
  useEffect(() => {
    if (!socket) return;

    const handleAppointmentCreated = (newAppointment) => {
      const matchesDate =
        activeTab === 'all-appointments' || newAppointment.appointmentDate === todayStr;
      const newDocId = newAppointment.doctorId?._id || newAppointment.doctorId;
      const matchesDoctor = selectedDoctorId === 'All' || newDocId === selectedDoctorId;
      const matchesStatus =
        selectedStatus === 'All' || newAppointment.status === selectedStatus;

      if (matchesDate && matchesDoctor && matchesStatus) {
        setAppointments((prev) => [
          newAppointment,
          ...prev.filter((item) => item._id !== newAppointment._id),
        ]);
      }

      if (newAppointment.appointmentDate === todayStr) {
        refreshTodayStats();
      }
    };

    const handleStatusChanged = (updatedApt) => {
      setAppointments((prev) =>
        prev.map((item) => (item._id === updatedApt._id ? updatedApt : item))
      );
      refreshTodayStats();
    };

    const handleCancelled = (cancelledApt) => {
      setAppointments((prev) =>
        prev.map((item) => (item._id === cancelledApt._id ? cancelledApt : item))
      );
      refreshTodayStats();
    };

    socket.on('appointment:created', handleAppointmentCreated);
    socket.on('queue:status_changed', handleStatusChanged);
    socket.on('appointment:cancelled', handleCancelled);

    return () => {
      socket.off('appointment:created', handleAppointmentCreated);
      socket.off('queue:status_changed', handleStatusChanged);
      socket.off('appointment:cancelled', handleCancelled);
    };
  }, [socket, activeTab, todayStr, selectedDoctorId, selectedStatus, refreshTodayStats]);

  const handleUpdateStatus = async (appointmentId, newStatus) => {
    try {
      const res = await api.patch(`/appointments/${appointmentId}/status`, {
        status: newStatus,
      });
      toast.success(`Patient moved to ${newStatus.toUpperCase()}`);
      setAppointments((prev) =>
        prev.map((a) => (a._id === appointmentId ? res.data.data : a))
      );
      refreshTodayStats();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update patient status.');
    }
  };

  const handleCancelAppointment = async (appointmentId) => {
    if (!window.confirm('Cancel this appointment and release the slot immediately?')) {
      return;
    }

    try {
      await api.delete(`/appointments/${appointmentId}`);
      toast.success('Appointment cancelled and slot released.');
      fetchQueue();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel appointment.');
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchQueue();
  };

  return (
    <DashboardLayout activeTab={activeTab} onTabChange={setActiveTab}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Reception Desk & Live Queue
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
              Live Sync
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Real-time patient intake, lobby queue prioritization, and clinic attendance.
          </p>
        </div>

        {/* Date Selector + Refresh */}
        <div className="flex items-center gap-3">
          {activeTab === 'queue' && (
            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs">
              <Calendar className="w-4 h-4 text-blue-600" />
              <input
                type="date"
                value={todayStr}
                onChange={(e) => setTodayStr(e.target.value)}
                className="bg-transparent focus:outline-hidden text-slate-800 font-bold"
              />
            </div>
          )}
          <button
            onClick={fetchQueue}
            title="Refresh Queue"
            className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition shadow-2xs"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Daily Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          title="Total Scheduled Today"
          value={stats.total}
          icon={Users}
          color="blue"
          subtitle={`${stats.booked} booked`}
        />
        <StatCard
          title="Lobby / Waiting"
          value={stats.waiting + stats.checkedIn}
          icon={Clock}
          color="amber"
          subtitle={`${stats.checkedIn} checked in`}
        />
        <StatCard
          title="In Consultation"
          value={stats.inConsultation}
          icon={Stethoscope}
          color="purple"
          subtitle="Currently with physician"
        />
        <StatCard
          title="Completed Today"
          value={stats.completed}
          icon={CheckCircle2}
          color="emerald"
          subtitle={`${stats.cancelled} cancellations`}
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs mb-6 flex flex-col md:flex-row gap-3 items-center justify-between">
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient name or phone..."
            className="w-full text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          {/* Doctor Filter */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold hidden sm:inline">Doctor:</span>
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="text-xs font-semibold py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-hidden focus:border-blue-500"
            >
              <option value="All">All Specialists</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.userId?.name} ({d.specialization})
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold hidden sm:inline">Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs font-semibold py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-hidden focus:border-blue-500"
            >
              <option value="All">All Statuses</option>
              <option value="booked">Booked</option>
              <option value="checked-in">Checked In</option>
              <option value="waiting">Waiting</option>
              <option value="in-consultation">In Consultation</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Real-Time Patient Queue Table */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 text-sm">
          Loading live queue feed...
        </div>
      ) : fetchError ? (
        <div className="py-8 text-center bg-rose-50 rounded-2xl border border-rose-200 p-6">
          <p className="text-sm font-semibold text-rose-700">{fetchError}</p>
          <button
            onClick={fetchQueue}
            className="mt-3 px-4 py-2 rounded-xl text-xs font-bold bg-white text-rose-700 border border-rose-200 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      ) : (
        <LiveQueueTable
          appointments={appointments}
          onUpdateStatus={handleUpdateStatus}
          onCancelAppointment={handleCancelAppointment}
          isDoctorView={false}
        />
      )}
    </DashboardLayout>
  );
};

export default ReceptionistDashboard;
