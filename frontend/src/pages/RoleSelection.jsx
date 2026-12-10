import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  User,
  Stethoscope,
  ShieldCheck,
  ArrowRight,
  Lock,
  ArrowLeft,
} from 'lucide-react';

const RoleSelection = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col justify-center p-4 sm:p-8">
      <div className="max-w-5xl w-full mx-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-8">
          <Link to="/" className="flex items-center gap-3 text-white">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Activity className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight">MediQueue</span>
              <p className="text-xs text-blue-200">Account Access & Onboarding</p>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-200 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
            Choose Your MediQueue Account Type
          </h1>
          <p className="text-sm text-slate-300 mt-2">
            Public registration is open for Patients. Physicians must complete credential
            verification, and Receptionist accounts are provisioned by Clinic Administrators.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Patient Card */}
          <div className="bg-white rounded-3xl p-7 shadow-xl border border-slate-100 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center mb-5">
                <User className="w-6 h-6" />
              </div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 mb-2">
                Public Registration
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">Patient</h2>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Create a patient account immediately to browse verified specialists, book open time
                slots, and monitor your live consultation queue status.
              </p>
            </div>

            <Link
              to="/register"
              className="mt-6 w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-blue-600/20"
            >
              <span>Sign Up as Patient</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Doctor Card */}
          <div className="bg-white rounded-3xl p-7 shadow-xl border border-slate-100 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center mb-5">
                <Stethoscope className="w-6 h-6" />
              </div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 mb-2">
                Verification Required
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">Doctor</h2>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Submit your medical registration number, qualification, specialization, experience,
                and supporting documents for Administrator verification before accessing the Doctor
                Dashboard.
              </p>
            </div>

            <Link
              to="/apply-doctor"
              className="mt-6 w-full py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-purple-600/20"
            >
              <span>Apply for Verification</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Receptionist Card */}
          <div className="bg-white rounded-3xl p-7 shadow-xl border border-slate-100 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center mb-5">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 mb-2">
                Admin-Controlled Access
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">Receptionist</h2>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Public receptionist registration is disabled for clinic security. Receptionist
                accounts are created and invited exclusively by authorized Clinic Administrators.
              </p>
              <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                <span>Already provisioned by your Clinic Admin? Sign in using your staff email.</span>
              </div>
            </div>

            <Link
              to="/login"
              className="mt-6 w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm transition flex items-center justify-center gap-2"
            >
              <span>Staff Login</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="mt-8 text-center text-xs text-slate-300">
          Already registered?{' '}
          <Link to="/login" className="text-cyan-300 hover:text-white font-bold">
            Sign In to Your Portal
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RoleSelection;
