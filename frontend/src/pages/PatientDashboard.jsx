import React, { useState, useEffect } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import DoctorCard from '../components/doctor/DoctorCard';
import SlotPicker from '../components/doctor/SlotPicker';
import Modal from '../components/common/Modal';
import Badge from '../components/common/Badge';
import StatCard from '../components/common/StatCard';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import {
  Calendar,
  Clock,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Stethoscope,
  Filter,
} from 'lucide-react';

const PatientDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'appointments'
  const [doctors, setDoctors] = useState([]);
  const [myAppointments, setMyAppointments] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] = useState('All');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const specializations = [
    'All',
    ...new Set([
      'Cardiology',
      'Neurology',
      'Pediatrics',
      ...doctors.map((d) => d.specialization).filter(Boolean),
    ]),
  ];

  const fetchDoctors = async () => {
    try {
      setFetchError('');
      const res = await api.get('/doctors');
      setDoctors(res.data.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load clinic doctors.';
      setFetchError(msg);
      toast.error(msg);
    }
  };

  const fetchMyAppointments = async () => {
    try {
      const res = await api.get('/appointments/my');
      setMyAppointments(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load your appointments.');
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchDoctors(), fetchMyAppointments()]);
      setLoading(false);
    };
    loadData();
  }, []);

  // Real-time socket event listener to update appointments if receptionist/doctor changes state
  useEffect(() => {
    if (!socket) return;

    const handleStatusChanged = (updateData) => {
      setMyAppointments((prev) =>
        prev.map((apt) => (apt._id === updateData._id ? updateData : apt))
      );
    };

    const handleAppointmentCancelled = (cancelledData) => {
      setMyAppointments((prev) =>
        prev.map((apt) => (apt._id === cancelledData._id ? cancelledData : apt))
      );
    };

    socket.on('queue:status_changed', handleStatusChanged);
    socket.on('appointment:cancelled', handleAppointmentCancelled);
    return () => {
      socket.off('queue:status_changed', handleStatusChanged);
      socket.off('appointment:cancelled', handleAppointmentCancelled);
    };
  }, [socket]);

  const handleSelectDoctor = (doctor) => {
    setSelectedDoctor(doctor);
    setIsSlotModalOpen(true);
  };

  const handleBookingSuccess = (newAppointment) => {
    setMyAppointments((prev) => [
      newAppointment,
      ...prev.filter((a) => a._id !== newAppointment._id),
    ]);
    setActiveTab('appointments');
  };

  const handleCancelAppointment = async (appointmentId) => {
    if (!window.confirm('Are you sure you want to cancel this appointment and release your slot?')) {
      return;
    }

    try {
      await api.delete(`/appointments/${appointmentId}`);
      toast.success('Appointment cancelled. Slot has been freed.');
      fetchMyAppointments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel appointment.');
    }
  };

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSpec =
      selectedSpecialization === 'All' ||
      doc.specialization?.toLowerCase() === selectedSpecialization.toLowerCase();
    const matchesSearch =
      doc.userId?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.specialization?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSpec && matchesSearch;
  });

  const upcomingAppointments = myAppointments.filter(
    (a) => a.status !== 'cancelled' && a.status !== 'completed'
  );
  const pastAppointments = myAppointments.filter(
    (a) => a.status === 'cancelled' || a.status === 'completed'
  );

  return (
    <DashboardLayout activeTab={activeTab} onTabChange={setActiveTab}>
      {/* Header Banner */}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Welcome back, {user?.name || 'Patient'}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Schedule doctor visits, select convenient time slots, and monitor real-time queue status.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard
          title="Active Appointments"
          value={upcomingAppointments.length}
          icon={Calendar}
          color="blue"
          subtitle="Scheduled or In Queue"
        />
        <StatCard
          title="Available Specialists"
          value={doctors.length}
          icon={Stethoscope}
          color="emerald"
          subtitle="Top board-certified doctors"
        />
        <StatCard
          title="Completed Consultations"
          value={myAppointments.filter((a) => a.status === 'completed').length}
          icon={CheckCircle2}
          color="purple"
          subtitle="Prescriptions & notes saved"
        />
      </div>

      {/* Main Tab Content */}
      {activeTab === 'browse' ? (
        <section className="space-y-6">
          {/* Search & Specialization Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-4 justify-between items-center">
            {/* Search Input */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search doctor or specialty..."
                className="w-full text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            {/* Specialty Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
              <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                Specialty:
              </span>
              {specializations.map((spec) => (
                <button
                  key={spec}
                  onClick={() => setSelectedSpecialization(spec)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedSpecialization === spec
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {spec}
                </button>
              ))}
            </div>
          </div>

          {/* Doctors Grid */}
          {loading ? (
            <div className="py-20 text-center text-slate-400 text-sm">
              Loading medical specialists...
            </div>
          ) : fetchError ? (
            <div className="bg-rose-50 rounded-2xl border border-rose-200 p-8 text-center">
              <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
              <h3 className="font-bold text-rose-800">{fetchError}</h3>
              <button
                onClick={fetchDoctors}
                className="mt-3 px-4 py-2 rounded-xl text-xs font-bold bg-white text-rose-700 border border-rose-200 hover:bg-rose-100 transition"
              >
                Retry Loading Doctors
              </button>
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="font-bold text-slate-700">No doctors found</h3>
              <p className="text-xs text-slate-500 mt-1">Try adjusting your search query or filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredDoctors.map((doc) => (
                <DoctorCard
                  key={doc._id}
                  doctor={doc}
                  onSelectDoctor={handleSelectDoctor}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        /* My Appointments Tab */
        <section className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              <span>Upcoming & Active Appointments</span>
            </h2>

            {upcomingAppointments.length === 0 ? (
              <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-600">No active appointments scheduled.</p>
                <button
                  onClick={() => setActiveTab('browse')}
                  className="mt-3 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition shadow-xs"
                >
                  Browse Doctors & Book Now
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingAppointments.map((apt) => (
                  <div
                    key={apt._id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-blue-100 border border-blue-200 text-blue-700 font-extrabold flex items-center justify-center text-sm shrink-0">
                        Q{apt.queueNumber || '-'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-base">
                            {apt.doctorId?.userId?.name || 'Dr. Specialist'}
                          </h4>
                          <span className="text-xs text-blue-600 font-semibold bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                            {apt.doctorId?.specialization}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                          <span className="flex items-center gap-1 font-medium text-slate-700">
                            <Calendar className="w-3.5 h-3.5 text-blue-500" />
                            {apt.appointmentDate}
                          </span>
                          <span className="flex items-center gap-1 font-medium text-slate-700">
                            <Clock className="w-3.5 h-3.5 text-blue-500" />
                            {apt.slotId?.startTime} - {apt.slotId?.endTime}
                          </span>
                          <span>• Room: {apt.doctorId?.roomNumber || 'Room 101'}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 italic">"{apt.reason}"</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <Badge status={apt.status} />
                      <button
                        onClick={() => handleCancelAppointment(apt._id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Past Consultations */}
          {pastAppointments.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
              <h3 className="text-base font-bold text-slate-700 mb-4">Past Appointments</h3>
              <div className="space-y-2.5">
                {pastAppointments.map((apt) => (
                  <div
                    key={apt._id}
                    className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-600"
                  >
                    <div>
                      <span className="font-bold text-slate-800">
                        {apt.doctorId?.userId?.name} ({apt.doctorId?.specialization})
                      </span>
                      <span className="ml-2 text-slate-400">
                        {apt.appointmentDate} at {apt.slotId?.startTime}
                      </span>
                    </div>
                    <Badge status={apt.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Booking Slot Picker Modal */}
      <Modal
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        title={selectedDoctor ? `Book Appointment with ${selectedDoctor.userId?.name}` : 'Select Time Slot'}
      >
        {selectedDoctor && (
          <SlotPicker
            doctor={selectedDoctor}
            onBookingSuccess={handleBookingSuccess}
            onClose={() => setIsSlotModalOpen(false)}
          />
        )}
      </Modal>
    </DashboardLayout>
  );
};

export default PatientDashboard;
