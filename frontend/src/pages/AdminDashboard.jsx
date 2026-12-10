import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatCard from '../components/common/StatCard';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  ShieldCheck,
  Stethoscope,
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  UserPlus,
  FileText,
  RefreshCw,
  Award,
  ExternalLink,
} from 'lucide-react';

const AdminDashboard = () => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('applications'); // 'applications' | 'receptionists'
  const [overview, setOverview] = useState({
    pendingApplications: 0,
    approvedApplications: 0,
    rejectedApplications: 0,
    totalDoctors: 0,
    totalReceptionists: 0,
    totalPatients: 0,
    totalAppointments: 0,
  });

  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending'); // 'pending' | 'approved' | 'rejected' | 'all'
  const [loadingApps, setLoadingApps] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [rejectReasons, setRejectReasons] = useState({});

  const [receptionists, setReceptionists] = useState([]);
  const [loadingReceps, setLoadingReceps] = useState(true);
  const [recName, setRecName] = useState('');
  const [recEmail, setRecEmail] = useState('');
  const [recPhone, setRecPhone] = useState('');
  const [recPassword, setRecPassword] = useState('');
  const [creatingRec, setCreatingRec] = useState(false);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await api.get('/admin/overview');
      if (res.data.data) setOverview(res.data.data);
    } catch (err) {
      console.error('Failed to load admin overview:', err);
    }
  }, []);

  const fetchApplications = useCallback(async () => {
    try {
      setLoadingApps(true);
      const query = statusFilter === 'all' ? '' : `?status=${statusFilter}`;
      const res = await api.get(`/admin/doctor-applications${query}`);
      setApplications(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load doctor applications.');
    } finally {
      setLoadingApps(false);
    }
  }, [statusFilter, toast]);

  const fetchReceptionists = useCallback(async () => {
    try {
      setLoadingReceps(true);
      const res = await api.get('/admin/receptionists');
      setReceptionists(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load receptionists.');
    } finally {
      setLoadingReceps(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchOverview();
    fetchReceptionists();
  }, [fetchOverview, fetchReceptionists]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleApprove = async (appId) => {
    try {
      setActionLoadingId(appId);
      const res = await api.patch(`/admin/doctor-applications/${appId}/approve`);
      toast.success(res.data.message || 'Doctor application approved.');
      await Promise.all([fetchOverview(), fetchApplications()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve application.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (appId) => {
    try {
      setActionLoadingId(appId);
      const reason = rejectReasons[appId] || '';
      const res = await api.patch(`/admin/doctor-applications/${appId}/reject`, { reason });
      toast.info(res.data.message || 'Doctor application rejected.');
      await Promise.all([fetchOverview(), fetchApplications()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject application.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCreateReceptionist = async (e) => {
    e.preventDefault();
    if (!/^\+91 [6-9]\d{9}$/.test(recPhone)) {
      toast.warning('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    try {
      setCreatingRec(true);
      const res = await api.post('/admin/receptionists', {
        name: recName,
        email: recEmail,
        phone: recPhone,
        password: recPassword,
      });
      toast.success(res.data.message || 'Receptionist account created.');
      setRecName('');
      setRecEmail('');
      setRecPhone('');
      setRecPassword('');
      await Promise.all([fetchOverview(), fetchReceptionists()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create receptionist.');
    } finally {
      setCreatingRec(false);
    }
  };

  return (
    <DashboardLayout activeTab={activeTab} onTabChange={setActiveTab}>
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Clinic Administration
            </h1>
            <span className="bg-indigo-100 text-indigo-800 text-xs font-bold px-2.5 py-0.5 rounded-full border border-indigo-200">
              Admin Control
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Verify physician applications and provision authorized receptionist staff accounts.
          </p>
        </div>

        <button
          onClick={() => {
            fetchOverview();
            fetchApplications();
            fetchReceptionists();
          }}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:text-blue-600 transition shadow-2xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Tab Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          onClick={() => setActiveTab('applications')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'applications'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Stethoscope className="w-3.5 h-3.5" />
          <span>Doctor Applications ({overview.pendingApplications} Pending)</span>
        </button>

        <button
          onClick={() => setActiveTab('receptionists')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'receptionists'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Manage Receptionists ({overview.totalReceptionists})</span>
        </button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          title="Pending Verifications"
          value={overview.pendingApplications}
          icon={Clock}
          color="amber"
          subtitle="Awaiting admin review"
        />
        <StatCard
          title="Verified Doctors"
          value={overview.totalDoctors}
          icon={Stethoscope}
          color="purple"
          subtitle="Active clinic specialists"
        />
        <StatCard
          title="Reception Staff"
          value={overview.totalReceptionists}
          icon={ShieldCheck}
          color="emerald"
          subtitle="Admin-provisioned accounts"
        />
        <StatCard
          title="Registered Patients"
          value={overview.totalPatients}
          icon={Users}
          color="blue"
          subtitle={`${overview.totalAppointments} total bookings`}
        />
      </div>

      {activeTab === 'applications' ? (
        <section className="space-y-4">
          {/* Status Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              Doctor Verification Applications
            </h2>
            <div className="flex items-center gap-1.5">
              {['pending', 'approved', 'rejected', 'all'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                    statusFilter === st
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loadingApps ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              Loading doctor applications...
            </div>
          ) : applications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
              <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-600">
                No {statusFilter === 'all' ? '' : statusFilter} doctor applications found.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => {
                const applicant = app.userId || {};
                const isPending = app.status === 'pending';
                const isBusy = actionLoadingId === app._id;

                return (
                  <div
                    key={app._id}
                    className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-extrabold text-slate-900">
                            {applicant.name || 'Doctor Applicant'}
                          </h3>
                          <span
                            className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                              app.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : app.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {app.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {applicant.email} • {applicant.phone || 'No phone'}
                        </p>
                      </div>

                      {isPending && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            disabled={isBusy}
                            onClick={() => handleApprove(app._id)}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Approve & Activate</span>
                          </button>
                          <button
                            disabled={isBusy}
                            onClick={() => handleReject(app._id)}
                            className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
                      <div>
                        <span className="text-slate-400 block">Reg. Number</span>
                        <span className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                          <Award className="w-3.5 h-3.5 text-purple-600" />
                          {app.medicalRegistrationNumber}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Qualification</span>
                        <span className="font-bold text-slate-800 mt-0.5 block">
                          {app.qualification}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Specialization</span>
                        <span className="font-bold text-slate-800 mt-0.5 block">
                          {app.specialization}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Experience & Room</span>
                        <span className="font-bold text-slate-800 mt-0.5 block">
                          {app.experienceYears} yrs • {app.roomNumber}
                        </span>
                      </div>
                    </div>

                    {/* Documents */}
                    {Array.isArray(app.documents) && app.documents.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-500">Documents:</span>
                        {app.documents.map((doc, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium"
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-600" />
                            <span>{doc.title || doc.fileName}</span>
                            {doc.fileUrl &&
                              (doc.fileUrl.startsWith('http') ||
                                doc.fileUrl.startsWith('data:')) && (
                                <a
                                  href={doc.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  download={doc.fileUrl.startsWith('data:') ? doc.fileName : undefined}
                                  className="text-blue-600 hover:text-blue-800"
                                  title="View Document"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                          </span>
                        ))}
                      </div>
                    )}

                    {isPending && (
                      <div>
                        <input
                          type="text"
                          value={rejectReasons[app._id] || ''}
                          onChange={(e) =>
                            setRejectReasons((prev) => ({ ...prev, [app._id]: e.target.value }))
                          }
                          placeholder="Optional rejection reason (used only if clicking Reject)..."
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
                        />
                      </div>
                    )}

                    {app.status === 'rejected' && app.rejectionReason && (
                      <p className="text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
                        <strong>Rejection Reason:</strong> {app.rejectionReason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* Receptionist Provisioning & Directory */
        <section className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-1">
              <UserPlus className="w-5 h-5 text-blue-600" />
              <span>Create Receptionist Account</span>
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Public receptionist signup is disabled. Only administrators can provision staff desk
              accounts.
            </p>

            <form
              onSubmit={handleCreateReceptionist}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={recName}
                  onChange={(e) => setRecName(e.target.value)}
                  placeholder="Priya Sharma"
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Staff Email
                </label>
                <input
                  type="email"
                  required
                  value={recEmail}
                  onChange={(e) => setRecEmail(e.target.value)}
                  placeholder="desk@mediqueue.com"
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Phone (+91)
                </label>
                <input
                  type="tel"
                  required
                  value={recPhone}
                  onChange={(e) => {
                    let digits = e.target.value.replace(/\D/g, '');
                    if (digits.startsWith('91')) digits = digits.slice(2);
                    digits = digits.slice(0, 10);
                    setRecPhone('+91 ' + digits);
                  }}
                  maxLength={14}
                  placeholder="+91 9876543210"
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={recPassword}
                  onChange={(e) => setRecPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={creatingRec}
                className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm transition shadow-sm disabled:opacity-50"
              >
                {creatingRec ? 'Creating...' : 'Create Staff Account'}
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Active Receptionist Staff ({receptionists.length})
            </h3>
            {loadingReceps ? (
              <div className="py-8 text-center text-slate-400 text-sm">Loading staff...</div>
            ) : receptionists.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-sm">
                No receptionist accounts found.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {receptionists.map((r) => (
                  <div
                    key={r._id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 text-sm">{r.name}</span>
                      <span className="text-slate-500 ml-2">{r.email}</span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500">
                      <span>{r.phone || 'No phone'}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                        Active Receptionist
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </DashboardLayout>
  );
};

export default AdminDashboard;
