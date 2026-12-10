import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import LiveQueueTable from '../components/queue/LiveQueueTable';
import AISummaryStudio from '../components/doctor/AISummaryStudio';
import Modal from '../components/common/Modal';
import StatCard from '../components/common/StatCard';
import Badge from '../components/common/Badge';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { formatLocalDate } from '../utils/dateUtils';
import {
  Users,
  Clock,
  Stethoscope,
  CheckCircle2,
  Sparkles,
  Calendar,
  Plus,
  Trash2,
  RefreshCw,
} from 'lucide-react';

const DoctorDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'slots' | 'consultation'
  const [todayStr] = useState(() => formatLocalDate());
  const [appointments, setAppointments] = useState([]);
  const [selectedAppointmentForNotes, setSelectedAppointmentForNotes] = useState(null);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  // Slot Management State
  const [slotDate, setSlotDate] = useState(() => formatLocalDate());
  const [slotStartTime, setSlotStartTime] = useState('09:00');
  const [slotEndTime, setSlotEndTime] = useState('17:00');
  const [slotDuration, setSlotDuration] = useState(
    () => user?.doctorProfile?.consultationDuration || 30
  );
  const [doctorSlots, setDoctorSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [creatingSlots, setCreatingSlots] = useState(false);

  const doctorId = user?.doctorProfileId || user?.doctorProfile?._id || user?.doctorProfile;

  const fetchDoctorAppointments = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError('');
      const res = await api.get('/appointments/my');
      setAppointments(res.data.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to load doctor's appointment list.";
      setFetchError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const fetchDoctorSlots = useCallback(
    async (targetDate = slotDate) => {
      if (!doctorId || !targetDate) return;
      try {
        setSlotsLoading(true);
        setSlotsError('');
        const res = await api.get(`/slots/${doctorId}?date=${targetDate}`);
        setDoctorSlots(res.data.data || []);
      } catch (err) {
        const msg = err.response?.data?.message || 'Failed to load slots for selected date.';
        setSlotsError(msg);
      } finally {
        setSlotsLoading(false);
      }
    },
    [doctorId, slotDate]
  );

  useEffect(() => {
    fetchDoctorAppointments();
  }, [fetchDoctorAppointments]);

  useEffect(() => {
    if (doctorId) {
      fetchDoctorSlots(slotDate);
    }
  }, [doctorId, slotDate, fetchDoctorSlots]);

  // Real-time synchronization for Doctor's queue and slots
  useEffect(() => {
    if (!socket) return;

    const handleCreated = (newApt) => {
      const aptDocId = newApt.doctorId?._id || newApt.doctorId;
      if (doctorId && aptDocId === doctorId) {
        setAppointments((prev) => [newApt, ...prev.filter((a) => a._id !== newApt._id)]);
        toast.info(`New patient booked: ${newApt.patientId?.name || 'Patient'}`);
        if (newApt.appointmentDate === slotDate) {
          fetchDoctorSlots(slotDate);
        }
      }
    };

    const handleStatusChanged = (updatedApt) => {
      setAppointments((prev) =>
        prev.map((item) => (item._id === updatedApt._id ? updatedApt : item))
      );
      if (updatedApt.status === 'cancelled' && updatedApt.appointmentDate === slotDate) {
        fetchDoctorSlots(slotDate);
      }
    };

    const handleCancelled = (cancelledApt) => {
      setAppointments((prev) =>
        prev.map((item) => (item._id === cancelledApt._id ? cancelledApt : item))
      );
      toast.warning(
        `Appointment cancelled: ${cancelledApt.patientId?.name || 'Patient'} (${cancelledApt.appointmentDate})`
      );
      if (cancelledApt.appointmentDate === slotDate) {
        fetchDoctorSlots(slotDate);
      }
    };

    const handleSlotUpdated = (payload) => {
      if (doctorId && payload.doctorId === doctorId && payload.date === slotDate) {
        fetchDoctorSlots(slotDate);
      }
    };

    socket.on('appointment:created', handleCreated);
    socket.on('queue:status_changed', handleStatusChanged);
    socket.on('appointment:cancelled', handleCancelled);
    socket.on('slot:updated', handleSlotUpdated);

    return () => {
      socket.off('appointment:created', handleCreated);
      socket.off('queue:status_changed', handleStatusChanged);
      socket.off('appointment:cancelled', handleCancelled);
      socket.off('slot:updated', handleSlotUpdated);
    };
  }, [socket, doctorId, slotDate, fetchDoctorSlots, toast]);

  const handleUpdateStatus = async (appointmentId, newStatus) => {
    try {
      const res = await api.patch(`/appointments/${appointmentId}/status`, {
        status: newStatus,
      });
      toast.success(`Status updated to ${newStatus.toUpperCase()}`);
      setAppointments((prev) =>
        prev.map((a) => (a._id === appointmentId ? res.data.data : a))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change patient consultation status.');
    }
  };

  const handleCancelAppointment = async (appointmentId) => {
    if (!window.confirm('Cancel this appointment and release the time slot?')) {
      return;
    }
    try {
      const res = await api.delete(`/appointments/${appointmentId}`);
      toast.success('Appointment cancelled and slot released.');
      setAppointments((prev) =>
        prev.map((a) => (a._id === appointmentId ? res.data.data : a))
      );
      fetchDoctorSlots(slotDate);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel appointment.');
    }
  };

  const handleCreateSlots = async (e) => {
    e.preventDefault();
    if (!doctorId) {
      toast.error('Doctor profile ID not found. Please reload or re-login.');
      return;
    }

    try {
      setCreatingSlots(true);
      const res = await api.post('/slots', {
        doctorId,
        date: slotDate,
        startTime: slotStartTime,
        endTime: slotEndTime,
        duration: Number(slotDuration) || 30,
      });
      toast.success(res.data.message || 'Slots created successfully.');
      await fetchDoctorSlots(slotDate);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create slots.');
    } finally {
      setCreatingSlots(false);
    }
  };

  const handleDeleteSlot = async (slotId) => {
    try {
      await api.delete(`/slots/${slotId}`);
      toast.success('Available slot removed.');
      setDoctorSlots((prev) => prev.filter((s) => s._id !== slotId));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete slot.');
    }
  };

  const handleOpenNotes = (apt) => {
    setSelectedAppointmentForNotes(apt);
    setIsNotesModalOpen(true);
  };

  // Appointments today for this doctor
  const todayAppointments = appointments.filter((a) => a.appointmentDate === todayStr);
  const inConsultationPatient = todayAppointments.find((a) => a.status === 'in-consultation');
  const waitingCount = todayAppointments.filter(
    (a) => a.status === 'waiting' || a.status === 'checked-in'
  ).length;
  const completedCount = todayAppointments.filter((a) => a.status === 'completed').length;

  return (
    <DashboardLayout activeTab={activeTab} onTabChange={setActiveTab}>
      {/* Doctor Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Dr. {user?.name?.replace('Dr.', '').trim() || 'Physician'}
            </h1>
            <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2.5 py-0.5 rounded-full border border-purple-200">
              Doctor Console
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Manage your daily consultations, configure available time slots, and summarize medical notes with AI.
          </p>
        </div>

        {/* Quick Consultation Trigger */}
        {inConsultationPatient && (
          <button
            onClick={() => handleOpenNotes(inConsultationPatient)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-600/20 transition"
          >
            <Sparkles className="w-4 h-4 text-cyan-200" />
            <span>Consulting: {inConsultationPatient.patientId?.name} (AI Notes)</span>
          </button>
        )}
      </div>

      {/* Quick View Tabs (visible on all screen sizes) */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          onClick={() => setActiveTab('today')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'today'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Today's Queue ({todayAppointments.length})
        </button>
        <button
          onClick={() => setActiveTab('slots')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'slots'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Manage Time Slots</span>
        </button>
        <button
          onClick={() => setActiveTab('consultation')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'consultation'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI Notes Studio</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          title="Today's Caseload"
          value={todayAppointments.length}
          icon={Users}
          color="blue"
          subtitle="Scheduled for today"
        />
        <StatCard
          title="Waiting in Lobby"
          value={waitingCount}
          icon={Clock}
          color="amber"
          subtitle="Checked in and ready"
        />
        <StatCard
          title="In Consultation"
          value={inConsultationPatient ? 1 : 0}
          icon={Stethoscope}
          color="purple"
          subtitle={inConsultationPatient ? inConsultationPatient.patientId?.name : 'Examination room free'}
        />
        <StatCard
          title="Consultations Done"
          value={completedCount}
          icon={CheckCircle2}
          color="emerald"
          subtitle="Notes drafted & finalized"
        />
      </div>

      {/* Active Consultation Spotlight Card if active */}
      {inConsultationPatient && activeTab !== 'slots' && (
        <div className="mb-8 p-5 rounded-2xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white shadow-lg relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-500/30 text-purple-200 text-xs font-semibold mb-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                Active Consultation in Progress
              </div>
              <h2 className="text-xl font-black tracking-tight">
                {inConsultationPatient.patientId?.name} (Q{inConsultationPatient.queueNumber})
              </h2>
              <p className="text-xs text-purple-200 mt-1 max-w-xl">
                Chief Concern: {inConsultationPatient.reason || 'General clinical review'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => handleOpenNotes(inConsultationPatient)}
                className="px-4 py-2.5 rounded-xl bg-white text-purple-900 font-bold text-xs sm:text-sm hover:bg-purple-50 transition shadow-sm flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Open AI Clinical Notes Studio</span>
              </button>
              <button
                onClick={() => handleUpdateStatus(inConsultationPatient._id, 'completed')}
                className="px-4 py-2.5 rounded-xl bg-purple-700/80 hover:bg-purple-700 text-white font-bold text-xs sm:text-sm border border-purple-500/30 transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Complete Visit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'slots' ? (
        /* Slot Creation & Schedule Management Panel */
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-blue-600" />
                  <span>Create & Manage Appointment Slots</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Generate a single slot (e.g. 10:00 to 10:30) or a full day schedule for patients to book.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateSlots} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={slotDate}
                  min={todayStr}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Start Time
                </label>
                <input
                  type="time"
                  required
                  value={slotStartTime}
                  onChange={(e) => setSlotStartTime(e.target.value)}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  End Time
                </label>
                <input
                  type="time"
                  required
                  value={slotEndTime}
                  onChange={(e) => setSlotEndTime(e.target.value)}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Duration (mins)
                </label>
                <select
                  value={slotDuration}
                  onChange={(e) => setSlotDuration(Number(e.target.value))}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 font-semibold text-slate-800 bg-white"
                >
                  <option value={15}>15 mins</option>
                  <option value={20}>20 mins</option>
                  <option value={30}>30 mins</option>
                  <option value={45}>45 mins</option>
                  <option value={60}>60 mins</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingSlots}
                className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm transition shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{creatingSlots ? 'Creating...' : 'Create Slots'}</span>
              </button>
            </form>
          </div>

          {/* Existing Slots List for Selected Date */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-800">
                Slots for {slotDate} ({doctorSlots.filter((s) => s.status === 'available').length} Available / {doctorSlots.length} Total)
              </h3>
              <button
                type="button"
                onClick={() => fetchDoctorSlots(slotDate)}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition"
                title="Refresh Slots"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {slotsLoading ? (
              <div className="py-10 text-center text-slate-400 text-sm">Loading slots...</div>
            ) : slotsError ? (
              <div className="py-6 text-center text-rose-600 text-sm bg-rose-50 rounded-xl border border-rose-200">
                {slotsError}
              </div>
            ) : doctorSlots.length === 0 ? (
              <div className="py-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <Calendar className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-600">
                  No slots created for {slotDate} yet. Use the form above to create slots.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {doctorSlots.map((slot) => (
                  <div
                    key={slot._id}
                    className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                      slot.status === 'available'
                        ? 'bg-emerald-50/60 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">
                        {slot.startTime} - {slot.endTime}
                      </span>
                      {slot.status === 'available' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(slot._id)}
                          className="text-slate-400 hover:text-rose-600 transition"
                          title="Delete unbooked slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <Badge status={slot.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Queue Table (Today's Queue / AI Notes Studio) */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>
                {activeTab === 'consultation'
                  ? `All Scheduled Consultations (${appointments.length})`
                  : `Today's Patient Schedule (${todayAppointments.length})`}
              </span>
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 font-medium">{todayStr}</span>
              <button
                type="button"
                onClick={fetchDoctorAppointments}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 transition"
                title="Refresh Appointments"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center text-slate-400 text-sm">Loading appointments...</div>
          ) : fetchError ? (
            <div className="py-8 text-center bg-rose-50 rounded-2xl border border-rose-200 p-6">
              <p className="text-sm font-semibold text-rose-700">{fetchError}</p>
              <button
                onClick={fetchDoctorAppointments}
                className="mt-3 px-4 py-2 rounded-xl text-xs font-bold bg-white text-rose-700 border border-rose-200 hover:bg-rose-100"
              >
                Retry
              </button>
            </div>
          ) : (
            <LiveQueueTable
              appointments={activeTab === 'consultation' ? appointments : todayAppointments}
              onUpdateStatus={handleUpdateStatus}
              onCancelAppointment={handleCancelAppointment}
              onOpenNotes={handleOpenNotes}
              isDoctorView={true}
            />
          )}
        </div>
      )}

      {/* AI Medical Notes Studio Modal */}
      <Modal
        isOpen={isNotesModalOpen}
        onClose={() => setIsNotesModalOpen(false)}
        maxWidth="max-w-4xl"
        title={
          selectedAppointmentForNotes
            ? `AI Clinical Consultation Studio – ${selectedAppointmentForNotes.patientId?.name}`
            : 'AI Clinical Studio'
        }
      >
        {selectedAppointmentForNotes && (
          <AISummaryStudio
            appointment={selectedAppointmentForNotes}
            onClose={() => setIsNotesModalOpen(false)}
            onNoteSaved={() => {
              fetchDoctorAppointments();
            }}
          />
        )}
      </Modal>
    </DashboardLayout>
  );
};

export default DoctorDashboard;
