import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  Activity,
  Clock,
  XCircle,
  CheckCircle2,
  RefreshCw,
  LogOut,
  FileText,
  Award,
} from 'lucide-react';

const DoctorPending = () => {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [application, setApplication] = useState(user?.doctorApplication || null);
  const [status, setStatus] = useState(user?.verificationStatus || 'pending');
  const [checking, setChecking] = useState(false);

  const checkStatus = useCallback(async () => {
    try {
      setChecking(true);
      const res = await api.get('/auth/application-status');
      setStatus(res.data.verificationStatus);
      setApplication(res.data.application);

      if (res.data.verificationStatus === 'approved') {
        await refreshUser();
        navigate('/doctor', { replace: true });
      }
    } catch (err) {
      console.error('Failed to check application status:', err);
    } finally {
      setChecking(false);
    }
  }, [refreshUser, navigate]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const isRejected = status === 'rejected';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white">
            <Activity className="w-5 h-5" />
          </div>
          <span className="text-lg font-extrabold text-slate-900">MediQueue</span>
        </Link>

        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 px-3 py-2 rounded-xl border border-slate-200 bg-white transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                isRejected
                  ? 'bg-rose-50 text-rose-600 border border-rose-200'
                  : 'bg-amber-50 text-amber-600 border border-amber-200'
              }`}
            >
              {isRejected ? <XCircle className="w-7 h-7" /> : <Clock className="w-7 h-7" />}
            </div>

            <div>
              <span
                className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border mb-1.5 ${
                  isRejected
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {isRejected ? 'Application Rejected' : 'Pending Administrator Approval'}
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                {isRejected
                  ? 'Verification Not Approved'
                  : 'Your Doctor Application is Under Review'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                {isRejected
                  ? 'A clinic administrator reviewed your credentials and could not approve this application.'
                  : 'For patient safety, only verified physicians can access the Doctor Console, create slots, or view patient appointments.'}
              </p>
            </div>
          </div>

          {isRejected && application?.rejectionReason && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800">
              <strong className="block mb-1">Administrator Feedback:</strong>
              {application.rejectionReason}
            </div>
          )}

          {application && (
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <div className="font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Award className="w-4 h-4 text-purple-600" />
                <span>Submitted Credentials</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                <div>
                  <span className="text-slate-400 block">Applicant</span>
                  <span className="font-bold">{user?.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Medical Reg. Number</span>
                  <span className="font-bold">{application.medicalRegistrationNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Qualification</span>
                  <span className="font-bold">{application.qualification}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Specialization & Exp</span>
                  <span className="font-bold">
                    {application.specialization} • {application.experienceYears} yrs
                  </span>
                </div>
              </div>

              {Array.isArray(application.documents) && application.documents.length > 0 && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-slate-400 block mb-1.5">Submitted Documents</span>
                  <div className="flex flex-wrap gap-2">
                    {application.documents.map((doc, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium"
                      >
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        <span>{doc.title || doc.fileName}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              to="/"
              className="text-xs font-bold text-slate-600 hover:text-blue-600 transition"
            >
              ← Return to Home Page
            </Link>

            <button
              type="button"
              disabled={checking}
              onClick={checkStatus}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
            >
              {status === 'approved' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              )}
              <span>{checking ? 'Checking...' : 'Refresh Verification Status'}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default DoctorPending;
