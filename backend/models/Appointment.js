const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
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
    slotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Slot',
      required: true,
    },
    appointmentDate: {
      type: String, // "YYYY-MM-DD"
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['booked', 'checked-in', 'waiting', 'in-consultation', 'completed', 'cancelled'],
      default: 'booked',
      index: true,
    },
    reason: {
      type: String,
      default: 'Routine Checkup / Consultation',
      trim: true,
    },
    queueNumber: {
      type: Number,
      default: null,
    },
    checkedInAt: {
      type: Date,
    },
    consultationStartedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Enforce at most one non-cancelled appointment per slot while allowing released slots to be re-booked
appointmentSchema.index(
  { slotId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['booked', 'checked-in', 'waiting', 'in-consultation', 'completed'] },
    },
  }
);

// Helpful index to quickly query appointments for today's queue
appointmentSchema.index({ appointmentDate: 1, status: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
