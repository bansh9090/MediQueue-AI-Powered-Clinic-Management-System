const mongoose = require('mongoose');

const slotSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    date: {
      type: String, // "YYYY-MM-DD" formatted for clean timezone-neutral matching
      required: true,
      index: true,
    },
    startTime: {
      type: String, // "09:00"
      required: true,
    },
    endTime: {
      type: String, // "09:30"
      required: true,
    },
    status: {
      type: String,
      enum: ['available', 'booked', 'locked', 'cancelled'],
      default: 'available',
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Critical Unique Index: Never allow duplicate slots for the same doctor, date, and startTime
slotSchema.index({ doctorId: 1, date: 1, startTime: 1 }, { unique: true });

module.exports = mongoose.model('Slot', slotSchema);
