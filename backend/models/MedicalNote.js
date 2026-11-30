const mongoose = require('mongoose');

const aiSummarySchema = new mongoose.Schema(
  {
    chiefComplaint: {
      type: String,
      default: '',
    },
    symptoms: [
      {
        type: String,
      },
    ],
    negativeSymptoms: [
      {
        type: String,
      },
    ],
    treatmentRecommendations: [
      {
        type: String,
      },
    ],
    missingInformation: [
      {
        type: String,
      },
    ],
  },
  { _id: false }
);

const medicalNoteSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
      index: true,
    },
    originalNotes: {
      type: String,
      required: [true, 'Original clinical notes are required'],
      trim: true,
    },
    aiSummary: {
      type: aiSummarySchema,
      default: () => ({}),
    },
    approved: {
      type: Boolean,
      default: false,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('MedicalNote', medicalNoteSchema);
