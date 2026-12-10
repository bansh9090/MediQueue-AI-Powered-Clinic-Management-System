import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  Activity,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  HeartPulse,
  Brain,
  Baby,
  Stethoscope,
  ShieldCheck,
  Sparkles,
  Users,
  MapPin,
  Mail,
  Phone,
  Menu,
  X,
  Lock,
} from 'lucide-react';

const getDashboardPath = (user) => {
  if (!user) return '/login';
  if (user.role === 'admin') return '/admin';
  if (user.role === 'receptionist') return '/receptionist';
  if (user.role === 'doctor') {
    return (user.verificationStatus || 'approved') === 'approved'
      ? '/doctor'
      : '/doctor-status';
  }
  return '/patient';
};

const LandingPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadDoctors = async () => {
      try {
        const res = await api.get('/doctors');
        if (active) setDoctors((res.data.data || []).slice(0, 6));
      } catch {
        // Silently degrade on landing page if backend is cold-starting
      } finally {
        if (active) setLoadingDoctors(false);
      }
    };
    loadDoctors();
    return () => {
      active = false;
    };
  }, []);

  const handleBookCta = () => {
    if (user) {
      navigate(getDashboardPath(user));
    } else {
      navigate('/register');
    }
  };

  const services = [
    {
      icon: HeartPulse,
      title: 'Cardiology & Heart Care',
      desc: 'Preventive heart screening, ECG evaluation, blood pressure management, and specialist follow-ups.',
      color: 'text-rose-600 bg-rose-50 border-rose-100',
    },
    {
      icon: Brain,
      title: 'Neurology & Migraine Clinic',
      desc: 'Targeted diagnostic consultations for headaches, sleep medicine, and neuromuscular conditions.',
      color: 'text-indigo-600 bg-indigo-50 border-indigo-100',
    },
    {
      icon: Baby,
      title: 'Pediatrics & Family Care',
      desc: 'Comprehensive wellness visits, developmental tracking, and compassionate child healthcare.',
      color: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    },
    {
      icon: Stethoscope,
      title: 'General Medicine',
      desc: 'Same-day outpatient consultations, chronic care plans, and rapid diagnostic referrals.',
      color: 'text-blue-600 bg-blue-50 border-blue-100',
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'Browse Verified Doctors',
      desc: 'Filter specialists by department and inspect live, timezone-accurate appointment availability.',
    },
    {
      step: '02',
      title: 'Lock Your Slot Atomically',
      desc: 'Confirm your visit with database-backed double-booking protection so your time slot is truly yours.',
    },
    {
      step: '03',
      title: 'Track Live Clinic Queue',
      desc: 'Receive real-time Socket.IO status notifications from Check-In to Waiting to Consultation.',
    },
    {
      step: '04',
      title: 'AI-Structured Clinical Notes',
      desc: 'Physicians review AI-organized symptom summaries and treatment plans for clear post-visit records.',
    },
  ];

  const features = [
    {
      icon: Lock,
      title: 'Zero Double-Booking Guarantee',
      desc: 'Atomic MongoDB conditional slot locks and partial unique indexes eliminate simultaneous booking conflicts.',
    },
    {
      icon: Clock,
      title: 'Real-Time Queue Synchronization',
      desc: 'Instant Socket.IO updates keep patient, receptionist, and doctor consoles synchronized without page reloads.',
    },
    {
      icon: Sparkles,
      title: 'AI Clinical Notes Studio',
      desc: 'Turns unstructured doctor notes into structured complaints, negative findings, treatments, and clinical gap alerts.',
    },
    {
      icon: ShieldCheck,
      title: 'Verified Role-Based Access',
      desc: 'Doctor credentials require administrator approval before activation, and staff accounts are strictly admin-controlled.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Sticky Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-blue-500/25">
              <Activity className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-extrabold tracking-tight text-slate-900">
                  MediQueue
                </span>
                <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
                  AI Clinic
                </span>
              </div>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="#services" className="hover:text-blue-600 transition">
              Services
            </a>
            <a href="#how-it-works" className="hover:text-blue-600 transition">
              How It Works
            </a>
            <a href="#find-doctors" className="hover:text-blue-600 transition">
              Find Doctors
            </a>
            <a href="#features" className="hover:text-blue-600 transition">
              Features
            </a>
            <a href="#about" className="hover:text-blue-600 transition">
              About
            </a>
          </nav>

          {/* Top-Right Auth Buttons */}
          <div className="hidden sm:flex items-center gap-3">
            {user ? (
              <>
                <button
                  onClick={() => navigate(getDashboardPath(user))}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition"
                >
                  Open Dashboard
                </button>
                <button
                  onClick={logout}
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 transition"
                >
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-bold text-slate-700 hover:text-blue-700 hover:bg-slate-100 transition"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 transition"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-semibold text-slate-700">
              <a href="#services" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Services
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                How It Works
              </a>
              <a href="#find-doctors" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Find Doctors
              </a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Features
              </a>
              <a href="#about" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                About
              </a>
            </div>
            <div className="pt-3 border-t border-slate-100 flex gap-2">
              {user ? (
                <button
                  onClick={() => navigate(getDashboardPath(user))}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white"
                >
                  Open Dashboard
                </button>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold text-center border border-slate-200 text-slate-700"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold text-center bg-blue-600 text-white"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/50 to-cyan-50/40 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI-Powered Clinic & Queue Management</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-[1.12]">
              Smart Healthcare Scheduling &{' '}
              <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
                Live Patient Queues
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Book verified specialists in seconds with zero double-booking conflicts, monitor
              real-time waiting room updates, and streamline consultations with AI-structured
              clinical notes.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={handleBookCta}
                className="px-6 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-600/25 transition flex items-center gap-2"
              >
                <Calendar className="w-4 h-4" />
                <span>Book Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#find-doctors"
                className="px-5 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm border border-slate-200 shadow-2xs transition"
              >
                Find Doctors
              </a>

              {!user && (
                <Link
                  to="/apply-doctor"
                  className="px-4 py-3 text-sm font-bold text-blue-700 hover:text-blue-800 transition"
                >
                  Doctor Application →
                </Link>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80 max-w-lg">
              <div>
                <div className="text-xl font-black text-slate-900">100%</div>
                <div className="text-xs text-slate-500 font-medium">Verified Specialists</div>
              </div>
              <div>
                <div className="text-xl font-black text-slate-900">Real-Time</div>
                <div className="text-xs text-slate-500 font-medium">Live Queue Sync</div>
              </div>
              <div>
                <div className="text-xl font-black text-slate-900">Atomic</div>
                <div className="text-xs text-slate-500 font-medium">Slot Protection</div>
              </div>
            </div>
          </div>

          {/* Hero Visual */}
          <div className="lg:col-span-6 relative">
            <div className="rounded-3xl overflow-hidden shadow-2xl border border-slate-200 bg-white">
              <img
                src="/hero-clinic.jpg"
                alt="Doctor consulting with a patient inside a modern digital clinic"
                className="w-full h-72 sm:h-96 object-cover"
              />
            </div>

            <div className="hidden sm:flex items-center gap-3 bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl px-4 py-3 shadow-xl absolute -bottom-5 left-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">Instant Slot Confirmation</div>
                <div className="text-[11px] text-slate-500">Live queue alerts & zero conflicts</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-16 bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Clinical Departments
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
              Comprehensive Outpatient Services
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Connect with board-certified physicians across core specialties with transparent slot
              availability.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {services.map((svc) => {
              const Icon = svc.icon;
              return (
                <div
                  key={svc.title}
                  className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-md transition"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-4 ${svc.color}`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-base mb-2">{svc.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{svc.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 bg-slate-50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Seamless Clinic Flow
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
              How MediQueue Works
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              From online slot booking to live lobby intake and post-consultation AI summaries.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs relative"
              >
                <span className="inline-block text-xs font-black text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-lg mb-4">
                  STEP {item.step}
                </span>
                <h3 className="font-bold text-slate-900 text-base mb-2">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Find Doctors Section */}
      <section id="find-doctors" className="py-16 bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Verified Medical Team
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                Find Available Doctors
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Every listed specialist has been verified by clinic administration.
              </p>
            </div>
            <button
              onClick={handleBookCta}
              className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs"
            >
              Book a Visit →
            </button>
          </div>

          {loadingDoctors ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Loading verified clinic doctors...
            </div>
          ) : doctors.length === 0 ? (
            <div className="bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-10 text-center">
              <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Sign up or log in to explore specialists and open consultation slots.
              </p>
              <Link
                to="/signup"
                className="inline-block mt-3 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                Create Patient Account
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {doctors.map((doc) => {
                const name = doc.userId?.name || 'Medical Specialist';
                const initial = name.replace('Dr.', '').trim().charAt(0) || 'D';
                return (
                  <div
                    key={doc._id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-bold text-lg flex items-center justify-center shrink-0">
                          {initial}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900">{name}</h3>
                          <span className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 mt-1">
                            {doc.specialization}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 mb-4">{doc.bio}</p>
                      <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100 mb-4">
                        <span>{doc.experienceYears || 5}+ yrs exp</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-blue-600" />
                          {doc.roomNumber || 'Room 101'}
                        </span>
                        <span>{doc.consultationDuration || 30}m slot</span>
                      </div>
                    </div>

                    <button
                      onClick={handleBookCta}
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                    >
                      Book Appointment
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Platform Features */}
      <section id="features" className="py-16 bg-slate-50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Built for Reliability
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
              Enterprise-Grade Clinic Features
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-white rounded-2xl border border-slate-200 p-6 flex items-start gap-4 shadow-2xs"
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{feat.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About MediQueue */}
      <section id="about" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <span className="inline-block text-xs font-bold uppercase tracking-wider text-cyan-300">
                About MediQueue
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                Designed for Patients, Verified Doctors, and Front-Desk Staff
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                MediQueue unifies online appointment booking, front-desk intake queues, strict
                credential verification for medical practitioners, and AI-assisted clinical
                documentation into one cohesive clinic platform.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
              <Link
                to="/signup"
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm text-center transition"
              >
                Get Started Now
              </Link>
              <Link
                to="/login"
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm text-center border border-white/20 transition"
              >
                Sign In to Portal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-slate-900 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                <Activity className="w-5 h-5" />
              </div>
              <span className="text-lg font-extrabold text-white">MediQueue</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              AI-powered clinic scheduling, verified physician onboarding, and real-time queue
              management.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Navigation
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="#services" className="hover:text-white transition">
                  Services
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-white transition">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#find-doctors" className="hover:text-white transition">
                  Find Doctors
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-white transition">
                  Features
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Portals
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/register" className="hover:text-white transition">
                  Patient Registration
                </Link>
              </li>
              <li>
                <Link to="/apply-doctor" className="hover:text-white transition">
                  Apply as Doctor
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-white transition">
                  Role Selection
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition">
                  Portal Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Contact Clinic Support
            </h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-blue-400" />
                <span>support@mediqueue.com</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-blue-400" />
                <span>+91 1800-102-6334</span>
              </li>
              <li className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-blue-400" />
                <span>Mon – Fri, 09:00 – 17:00 IST</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} MediQueue Healthcare Systems. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
