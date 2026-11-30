import React, { useState, useEffect } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import LiveQueueTable from '../components/queue/LiveQueueTable';
import AISummaryStudio from '../components/doctor/AISummaryStudio';
import Modal from '../components/common/Modal';
import StatCard from '../components/common/StatCard';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import {
  Users,
  Clock,
  Stethoscope,
  CheckCircle2,
  FileText,
  Sparkles,
  Calendar,
  Activity,
} from 'lucide-react';

const DoctorDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'consultation'
  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [appointments, setAppointments] = useState([]);
  const [selectedAppointmentForNotes, setSelectedAppointmentForNotes] = useState(null);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchDoctorAppointments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/appointments/my');
      setAppointments(res.data.data || []);
    } catch (err) {
      toast.error("Failed to load doctor's appointment list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctorAppointments();
  }, []);

  // Real-time synchronization for Doctor's queue
  useEffect(() => {
    if (!socket) return;

    const handleCreated = (newApt) => {
      // Check if assigned to this doctor
      if (
        newApt.doctorId?._id === user?.doctorProfileId ||
        newApt.doctorId === user?.doctorProfileId
      ) {
        setAppointments((prev) => [newApt, ...prev]);
        toast.info(`New patient booked: ${newApt.patientId?.name}`);
      }
    };

    const handleStatusChanged = (updatedApt) => {
      setAppointments((prev) =>
        prev.map((item) => (item._id === updatedApt._id ? updatedApt : item))
      );
    };

    socket.on('appointment:created', handleCreated);
    socket.on('queue:status_changed', handleStatusChanged);

    return () => {
      socket.off('appointment:created', handleCreated);
      socket.off('queue:status_changed', handleStatusChanged);
    };
  }, [socket, user]);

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
      toast.error('Failed to change patient consultation status.');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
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
            Manage your daily consultations, evaluate patient records, and summarize medical notes with AI.
          </p>
        </div>

        {/* Quick Consultation Trigger */}
        {inConsultationPatient && (
          <button
            onClick={() => handleOpenNotes(inConsultationPatient)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-600/20 transition animate-bounce"
          >
            <Sparkles className="w-4 h-4 text-cyan-200" />
            <span>Consulting: {inConsultationPatient.patientId?.name} (AI Notes)</span>
          </button>
        )}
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
      {inConsultationPatient && (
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

      {/* Queue Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>Today's Patient Schedule ({todayAppointments.length})</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">{todayStr}</span>
        </div>

        {loading ? (
          <div className="py-20 text-center text-slate-400 text-sm">Loading appointments...</div>
        ) : (
          <LiveQueueTable
            appointments={todayAppointments}
            onUpdateStatus={handleUpdateStatus}
            onOpenNotes={handleOpenNotes}
            isDoctorView={true}
          />
        )}
      </div>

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
