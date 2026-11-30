const MedicalNote = require('../models/MedicalNote');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const { getOpenAIClient } = require('../config/openai');

// Fallback intelligent clinical parser when OPENAI_API_KEY is not configured
const fallbackClinicalSummarizer = (notes) => {
  const text = notes.trim();
  const sentences = text.split(/(?<=[.?!])\s+/).filter(Boolean);

  // Detect negative symptoms (e.g., "no vomiting", "denies fever", "without pain")
  const negativeRegex = /\b(?:no|denies|denied|without|negative for)\s+([a-zA-Z\s]{3,30})(?:[.,;]|$)/gi;
  const negativeSymptoms = [];
  let match;
  while ((match = negativeRegex.exec(text)) !== null) {
    negativeSymptoms.push(match[0].trim());
  }

  // Symptom keywords extraction
  const commonSymptoms = [
    'headache', 'fever', 'fatigue', 'cough', 'nausea', 'vomiting', 'dizziness',
    'chest pain', 'shortness of breath', 'sore throat', 'body ache', 'chills',
    'abdominal pain', 'rash', 'weakness', 'back pain', 'joint pain'
  ];

  const lower = text.toLowerCase();
  const symptoms = [];
  for (const sym of commonSymptoms) {
    if (lower.includes(sym)) {
      // Check if it was a negative symptom
      const isNeg = negativeSymptoms.some((neg) => neg.toLowerCase().includes(sym));
      if (!isNeg && !symptoms.includes(sym)) {
        symptoms.push(sym.charAt(0).toUpperCase() + sym.slice(1));
      }
    }
  }

  if (symptoms.length === 0 && sentences.length > 0) {
    symptoms.push(sentences[0]);
  }

  // Chief complaint
  let chiefComplaint = sentences[0] || 'Unspecified patient complaint';

  // Treatment / recommendations from text
  const treatmentRegex = /\b(?:prescribed|recommended|advised|treatment|rx|take|ordered)\s+([^.]+)/i;
  const treatMatch = text.match(treatmentRegex);
  const treatmentRecommendations = treatMatch
    ? [treatMatch[0].trim()]
    : ['Awaiting physician treatment plan and prescription'];

  // Missing information check
  const missingInformation = [];
  if (!lower.includes('bp') && !lower.includes('blood pressure')) {
    missingInformation.push('Vital Signs: Blood pressure not recorded');
  }
  if (!lower.includes('temp') && !lower.includes('temperature') && !lower.includes('fever')) {
    missingInformation.push('Vital Signs: Body temperature not documented');
  }
  if (!lower.includes('duration') && !lower.includes('days') && !lower.includes('weeks') && !lower.includes('months')) {
    missingInformation.push('Symptom onset/duration timeline not specified');
  }
  if (!lower.includes('allergy') && !lower.includes('allergies')) {
    missingInformation.push('Patient drug allergies and prior medical history not verified');
  }

  return {
    chiefComplaint,
    symptoms: symptoms.length > 0 ? symptoms : ['Reported discomfort as detailed in clinical notes'],
    negativeSymptoms: negativeSymptoms.length > 0 ? negativeSymptoms : ['None explicitly stated in notes'],
    treatmentRecommendations,
    missingInformation: missingInformation.length > 0 ? missingInformation : ['Full vital signs panel pending'],
  };
};

// @route   POST /api/notes/summarize
// @desc    Generate AI-powered clinical notes summary adhering to strict safety rules
// @access  Private (Doctor, Admin)
const summarizeNotes = async (req, res, next) => {
  try {
    const { notes } = req.body;

    if (!notes || notes.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide consultation notes to summarize.',
      });
    }

    const openai = getOpenAIClient();

    if (openai) {
      try {
        const prompt = `You are a certified clinical medical documentation AI assistant.
Your task is to summarize the following raw doctor's consultation notes into a strictly structured JSON response.

CRITICAL CLINICAL SAFETY RULES:
1. Summarize ONLY the explicit information stated in the notes.
2. NEVER hallucinate or invent diagnoses, symptoms, medications, or dosages.
3. For 'negativeSymptoms', list symptoms that were explicitly denied or ruled out (e.g., 'No vomiting', 'Denies chest pain').
4. For 'missingInformation', explicitly identify missing vital clinical data (such as unrecorded vital signs, missing symptom duration, or unverified drug allergies).
5. Output ONLY valid raw JSON with this exact schema (no markdown fences, no extra text):
{
  "chiefComplaint": "string",
  "symptoms": ["string"],
  "negativeSymptoms": ["string"],
  "treatmentRecommendations": ["string"],
  "missingInformation": ["string"]
}

Consultation Notes:
"""${notes}"""`;

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are a healthcare clinical summary assistant. You output strict JSON only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.1, // low temperature for deterministic and accurate extraction
        });

        const rawContent = completion.choices[0].message.content.trim();
        // Remove code block backticks if present
        const jsonStr = rawContent.replace(/^```json\s*/, '').replace(/```$/, '').trim();
        const parsed = JSON.parse(jsonStr);

        return res.status(200).json({
          success: true,
          source: 'openai',
          data: parsed,
        });
      } catch (aiErr) {
        console.warn('[OpenAI Warning]: Fallback used due to:', aiErr.message);
        // Fallback gracefully
        const fallbackData = fallbackClinicalSummarizer(notes);
        return res.status(200).json({
          success: true,
          source: 'clinical-parser-fallback',
          notice: `OpenAI returned: ${aiErr.message}. Used built-in clinical parser.`,
          data: fallbackData,
        });
      }
    }

    // No OpenAI API key configured, use built-in clinical parser
    const fallbackData = fallbackClinicalSummarizer(notes);
    return res.status(200).json({
      success: true,
      source: 'clinical-parser',
      notice: 'OpenAI API key not configured in .env. Used built-in clinical rule-based parser.',
      data: fallbackData,
    });
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/notes
// @desc    Create a consultation medical note
// @access  Private (Doctor, Admin)
const createMedicalNote = async (req, res, next) => {
  try {
    const { appointmentId, patientId, originalNotes, aiSummary, approved } = req.body;

    if (!appointmentId || !originalNotes) {
      return res.status(400).json({
        success: false,
        message: 'Appointment ID and original consultation notes are required.',
      });
    }

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    // Identify doctor profile
    let doctorId = null;
    if (req.user.role === 'doctor') {
      const doc = await Doctor.findOne({ userId: req.user._id });
      if (doc) doctorId = doc._id;
    } else {
      doctorId = appointment.doctorId;
    }

    // Check if a note already exists for this appointment
    let existingNote = await MedicalNote.findOne({ appointmentId });

    if (existingNote) {
      existingNote.originalNotes = originalNotes;
      if (aiSummary) existingNote.aiSummary = aiSummary;
      if (approved !== undefined) {
        existingNote.approved = approved;
        if (approved) existingNote.approvedAt = new Date();
      }
      await existingNote.save();

      return res.status(200).json({
        success: true,
        message: 'Medical note updated successfully.',
        data: existingNote,
      });
    }

    const note = await MedicalNote.create({
      patientId: patientId || appointment.patientId,
      doctorId: doctorId || appointment.doctorId,
      appointmentId,
      originalNotes,
      aiSummary: aiSummary || {},
      approved: approved || false,
      approvedAt: approved ? new Date() : null,
    });

    res.status(201).json({
      success: true,
      message: 'Medical note saved successfully.',
      data: note,
    });
  } catch (error) {
    next(error);
  }
};

// @route   PATCH /api/notes/:id/approve
// @desc    Doctor review and approval of AI-generated summary
// @access  Private (Doctor, Admin)
const approveMedicalNote = async (req, res, next) => {
  try {
    const { aiSummary, originalNotes } = req.body;
    const note = await MedicalNote.findById(req.params.id);

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Medical note not found.',
      });
    }

    if (aiSummary) {
      note.aiSummary = aiSummary;
    }
    if (originalNotes) {
      note.originalNotes = originalNotes;
    }

    note.approved = true;
    note.approvedAt = new Date();
    await note.save();

    res.status(200).json({
      success: true,
      message: 'Medical note approved and finalized.',
      data: note,
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/notes/appointment/:appointmentId
// @desc    Get medical notes for an appointment with privacy checks
// @access  Private
const getNotesByAppointment = async (req, res, next) => {
  try {
    const { appointmentId } = req.params;
    const appointment = await Appointment.findById(appointmentId);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    // Role-based privacy:
    // If patient, make sure patient owns this appointment
    if (req.user.role === 'patient' && appointment.patientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You cannot access clinical notes for another patient.',
      });
    }

    const note = await MedicalNote.findOne({ appointmentId })
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      });

    res.status(200).json({
      success: true,
      data: note,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  summarizeNotes,
  createMedicalNote,
  approveMedicalNote,
  getNotesByAppointment,
};
