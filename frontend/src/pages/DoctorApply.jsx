import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  FileText,
  Lock,
  Mail,
  Phone,
  Plus,
  Stethoscope,
  Trash2,
  Upload,
  User,
} from 'lucide-react';

const DoctorApply = () => {
  const { applyDoctor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [medicalRegistrationNumber, setMedicalRegistrationNumber] = useState('');
  const [qualification, setQualification] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [roomNumber, setRoomNumber] = useState('Room 101');
  const [bio, setBio] = useState('');
  const [documents, setDocuments] = useState([]);
  const [docTitle, setDocTitle] = useState('');
  const [docLink, setDocLink] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (file.size > 2 * 1024 * 1024) {
        toast.warning(`${file.name} exceeds 2 MB limit. Please upload a smaller file or provide a link.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setDocuments((prev) => [
          ...prev,
          {
            title: file.name,
            fileName: file.name,
            fileType: file.type || 'application/octet-stream',
            fileUrl: typeof reader.result === 'string' ? reader.result : '',
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleAddDocLink = () => {
    if (!docLink.trim()) {
      toast.warning('Please enter a document URL or reference.');
      return;
    }
    setDocuments((prev) => [
      ...prev,
      {
        title: docTitle.trim() || 'Medical Credential Link',
        fileName: docTitle.trim() || docLink.trim(),
        fileType: 'url',
        fileUrl: docLink.trim(),
      },
    ]);
    setDocTitle('');
    setDocLink('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!/^\+91 [6-9]\d{9}$/.test(phone)) {
      toast.warning('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (documents.length === 0) {
      toast.warning('Please attach at least one credential document or verification link.');
      return;
    }

    try {
      setLoading(true);
      await applyDoctor({
        name,
        email,
        password,
        phone,
        medicalRegistrationNumber,
        qualification,
        specialization,
        experienceYears: Number(experienceYears),
        roomNumber,
        bio,
        documents,
      });
      navigate('/doctor-status');
    } catch {
      // toast shown in AuthContext
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/signup"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Role Selection</span>
          </Link>
          <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
            Admin Verification Required
          </span>
        </div>

        <div className="flex items-center gap-3 mb-6">
          <Link
            to="/"
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/25 shrink-0"
          >
            <Activity className="w-7 h-7 stroke-[2.5]" />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Doctor Verification Application
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              Submit your medical credentials. Accounts remain pending until approved by a Clinic
              Administrator.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Personal & Account Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Aarav Mehta"
                  className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="doctor@clinic.com"
                  className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => {
                    let digits = e.target.value.replace(/\D/g, '');
                    if (digits.startsWith('91')) digits = digits.slice(2);
                    digits = digits.slice(0, 10);
                    setPhone('+91 ' + digits);
                  }}
                  maxLength={14}
                  placeholder="+91 9876543210"
                  className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Account Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Medical Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Medical Registration Number
              </label>
              <div className="relative">
                <Award className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={medicalRegistrationNumber}
                  onChange={(e) => setMedicalRegistrationNumber(e.target.value)}
                  placeholder="MCI-2026-48291"
                  className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Qualification
              </label>
              <input
                type="text"
                required
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="MBBS, MD (Internal Medicine)"
                className="w-full text-sm px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Specialization
              </label>
              <div className="relative">
                <Stethoscope className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="Cardiology, Neurology, Pediatrics..."
                  className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Experience (Yrs)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={70}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  placeholder="6"
                  className="w-full text-sm px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Room / Suite
                </label>
                <input
                  type="text"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="Suite 204"
                  className="w-full text-sm px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Professional Bio (Optional)
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Brief clinical background and areas of focus..."
              className="w-full text-sm p-3 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-600"
            />
          </div>

          {/* Supporting Documents */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Supporting Credential Documents *
                </label>
                <p className="text-[11px] text-slate-500">
                  Upload your medical license/degree (max 2 MB each) or add a verification link.
                </p>
              </div>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-blue-700 hover:bg-blue-50 transition">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title (e.g. Medical License)"
                className="sm:col-span-4 text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-hidden"
              />
              <input
                type="text"
                value={docLink}
                onChange={(e) => setDocLink(e.target.value)}
                placeholder="https://... credential link or certificate ID"
                className="sm:col-span-6 text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleAddDocLink}
                className="sm:col-span-2 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {documents.length > 0 && (
              <ul className="space-y-2 pt-1">
                {documents.map((doc, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="font-semibold text-slate-800 truncate">{doc.title}</span>
                      <span className="text-slate-400 truncate">({doc.fileName})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDocuments(documents.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-600/25 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{loading ? 'Submitting Application...' : 'Submit Application for Review'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-500">
          Already applied or approved?{' '}
          <Link to="/login" className="text-blue-600 hover:text-blue-700 font-bold">
            Sign In to Check Status
          </Link>
        </div>
      </div>
    </div>
  );
};

export default DoctorApply;
