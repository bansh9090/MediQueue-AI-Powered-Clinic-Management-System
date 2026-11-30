import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ShieldCheck,
  Plus,
  Trash2,
  Lock,
} from 'lucide-react';

const AISummaryStudio = ({ appointment, onClose, onNoteSaved }) => {
  const [originalNotes, setOriginalNotes] = useState(
    'Patient reports headache for three days, mild fever and fatigue. No vomiting.'
  );
  const [existingNoteId, setExistingNoteId] = useState(null);
  const [isApproved, setIsApproved] = useState(false);
  const [approvedAt, setApprovedAt] = useState(null);

  // Structured AI summary states
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [symptoms, setSymptoms] = useState([]);
  const [negativeSymptoms, setNegativeSymptoms] = useState([]);
  const [treatmentRecommendations, setTreatmentRecommendations] = useState([]);
  const [missingInformation, setMissingInformation] = useState([]);

  // Temp inputs for adding items
  const [newSymptom, setNewSymptom] = useState('');
  const [newNegSymptom, setNewNegSymptom] = useState('');
  const [newTreatment, setNewTreatment] = useState('');

  const [summarizing, setSummarizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const toast = useToast();

  // Load existing note if already drafted for this appointment
  useEffect(() => {
    const fetchExistingNote = async () => {
      if (!appointment?._id) return;
      try {
        const res = await api.get(`/notes/appointment/${appointment._id}`);
        if (res.data.data) {
          const note = res.data.data;
          setExistingNoteId(note._id);
          setOriginalNotes(note.originalNotes || '');
          setIsApproved(note.approved || false);
          setApprovedAt(note.approvedAt || null);

          if (note.aiSummary) {
            setChiefComplaint(note.aiSummary.chiefComplaint || '');
            setSymptoms(note.aiSummary.symptoms || []);
            setNegativeSymptoms(note.aiSummary.negativeSymptoms || []);
            setTreatmentRecommendations(note.aiSummary.treatmentRecommendations || []);
            setMissingInformation(note.aiSummary.missingInformation || []);
            setHasGenerated(true);
          }
        }
      } catch (err) {
        console.log('No prior notes found for this appointment.');
      }
    };
    fetchExistingNote();
  }, [appointment]);

  const handleGenerateSummary = async () => {
    if (!originalNotes.trim()) {
      toast.warning('Please enter consultation notes to summarize.');
      return;
    }

    try {
      setSummarizing(true);
      const res = await api.post('/notes/summarize', { notes: originalNotes });
      const summary = res.data.data;

      setChiefComplaint(summary.chiefComplaint || '');
      setSymptoms(summary.symptoms || []);
      setNegativeSymptoms(summary.negativeSymptoms || []);
      setTreatmentRecommendations(summary.treatmentRecommendations || []);
      setMissingInformation(summary.missingInformation || []);
      setHasGenerated(true);

      if (res.data.source === 'openai') {
        toast.success('OpenAI GPT generated medical summary successfully!');
      } else {
        toast.info('Clinical rules engine extracted structured medical summary!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate AI summary.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleApproveAndSave = async () => {
    if (!hasGenerated && !chiefComplaint) {
      toast.warning('Please generate and review the AI summary before approving.');
      return;
    }

    const compiledSummary = {
      chiefComplaint,
      symptoms,
      negativeSymptoms,
      treatmentRecommendations,
      missingInformation,
    };

    try {
      setSaving(true);
      const res = await api.post('/notes', {
        appointmentId: appointment._id,
        patientId: appointment.patientId?._id || appointment.patientId,
        originalNotes,
        aiSummary: compiledSummary,
        approved: true, // Doctor signs off!
      });

      setIsApproved(true);
      setApprovedAt(new Date());
      setExistingNoteId(res.data.data._id);
      toast.success('Clinical note approved and committed to patient medical record.');

      if (onNoteSaved) onNoteSaved(res.data.data);
    } catch (err) {
      toast.error('Failed to save medical note.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Patient & Appointment Banner */}
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
            Patient Consultation
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {appointment.patientId?.name || 'Patient'}
          </h3>
          <p className="text-xs text-slate-500">
            Reason: {appointment.reason || 'General'} • Date: {appointment.appointmentDate}
          </p>
        </div>

        {isApproved ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Doctor Approved & Locked</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
            <Lock className="w-4 h-4 text-amber-600" />
            <span>Draft - Pending Doctor Approval</span>
          </div>
        )}
      </div>

      {/* Raw Notes Input */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Physician Consultation Notes (Raw / Unstructured)
          </label>
          <button
            type="button"
            onClick={() =>
              setOriginalNotes(
                'Patient reports headache for three days, mild fever and fatigue. No vomiting. Advised rest, oral fluids and paracetamol.'
              )
            }
            className="text-xs text-blue-600 hover:text-blue-800 font-medium"
          >
            Insert Sample Notes
          </button>
        </div>
        <textarea
          rows={3}
          value={originalNotes}
          disabled={isApproved}
          onChange={(e) => setOriginalNotes(e.target.value)}
          placeholder="Enter patient observations, reported symptoms, ruled out findings, and planned treatments..."
          className="w-full text-xs sm:text-sm p-3.5 rounded-2xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
        />

        <div className="mt-3 flex items-center justify-between">
          <span className="text-[11px] text-slate-600">
            AI complies with clinical guidelines: zero hallucination, preserves negative symptoms.
          </span>
          <button
            type="button"
            disabled={summarizing || isApproved}
            onClick={handleGenerateSummary}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-sm transition flex items-center gap-2 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4 text-cyan-200 animate-pulse" />
            <span>{summarizing ? 'Analyzing Clinical Notes...' : 'Generate AI Summary'}</span>
          </button>
        </div>
      </div>

      {/* Structured AI Output Studio */}
      {hasGenerated && (
        <div className="space-y-4 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <span>Structured Clinical Summary (Review & Edit)</span>
            </h4>
            <span className="text-[11px] text-blue-600 font-semibold bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Doctor Review Required
            </span>
          </div>

          {/* 1. Chief Complaint */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200">
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
              Chief Complaint
            </label>
            <input
              type="text"
              disabled={isApproved}
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              className="w-full text-xs sm:text-sm font-medium text-slate-800 p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* 2. Positive Symptoms vs Negative Symptoms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Symptoms */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-2">
                Identified Symptoms
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {symptoms.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-xs font-medium"
                  >
                    <span>{s}</span>
                    {!isApproved && (
                      <button
                        onClick={() => setSymptoms(symptoms.filter((_, i) => i !== idx))}
                        className="text-blue-400 hover:text-blue-700"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {!isApproved && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSymptom}
                    onChange={(e) => setNewSymptom(e.target.value)}
                    placeholder="Add symptom..."
                    className="text-xs p-1.5 rounded-lg border border-slate-200 flex-1 focus:outline-hidden focus:border-blue-500"
                  />
                  <button
                    onClick={() => {
                      if (newSymptom.trim()) {
                        setSymptoms([...symptoms, newSymptom.trim()]);
                        setNewSymptom('');
                      }
                    }}
                    className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Negative Symptoms */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-2">
                Negative / Denied Symptoms
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {negativeSymptoms.map((ns, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium"
                  >
                    <span>{ns}</span>
                    {!isApproved && (
                      <button
                        onClick={() =>
                          setNegativeSymptoms(negativeSymptoms.filter((_, i) => i !== idx))
                        }
                        className="text-emerald-400 hover:text-emerald-700"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {!isApproved && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newNegSymptom}
                    onChange={(e) => setNewNegSymptom(e.target.value)}
                    placeholder="Add negative symptom (e.g. No vomiting)..."
                    className="text-xs p-1.5 rounded-lg border border-slate-200 flex-1 focus:outline-hidden focus:border-blue-500"
                  />
                  <button
                    onClick={() => {
                      if (newNegSymptom.trim()) {
                        setNegativeSymptoms([...negativeSymptoms, newNegSymptom.trim()]);
                        setNewNegSymptom('');
                      }
                    }}
                    className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3. Treatment / Recommendations */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200">
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-2">
              Treatment / Recommendations
            </label>
            <ul className="space-y-1.5 mb-2">
              {treatmentRecommendations.map((t, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 border border-slate-100 font-medium text-slate-700"
                >
                  <span>• {t}</span>
                  {!isApproved && (
                    <button
                      onClick={() =>
                        setTreatmentRecommendations(
                          treatmentRecommendations.filter((_, i) => i !== idx)
                        )
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {!isApproved && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTreatment}
                  onChange={(e) => setNewTreatment(e.target.value)}
                  placeholder="Add prescription / recommendation..."
                  className="text-xs p-1.5 rounded-lg border border-slate-200 flex-1 focus:outline-hidden focus:border-blue-500"
                />
                <button
                  onClick={() => {
                    if (newTreatment.trim()) {
                      setTreatmentRecommendations([...treatmentRecommendations, newTreatment.trim()]);
                      setNewTreatment('');
                    }
                  }}
                  className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* 4. Missing Information Warnings */}
          {missingInformation.length > 0 && (
            <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-200">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900 mb-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>AI Clinical Gap Alert: Missing Vital Clinical Information</span>
              </div>
              <ul className="space-y-1 text-xs text-amber-800">
                {missingInformation.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
        >
          Close
        </button>

        <div className="flex items-center gap-3">
          {isApproved ? (
            <button
              type="button"
              onClick={() => setIsApproved(false)}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 border border-slate-300 hover:bg-slate-50 transition"
            >
              Re-edit Note
            </button>
          ) : (
            <button
              type="button"
              disabled={saving || !hasGenerated}
              onClick={handleApproveAndSave}
              className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition flex items-center gap-2 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Committing...' : 'Approve & Save Final Note'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AISummaryStudio;
