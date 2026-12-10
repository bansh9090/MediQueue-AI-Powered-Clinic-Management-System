const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true,
      default: 'Medical Credential Document',
    },
    fileName: {
      type: String,
      trim: true,
      default: '',
    },
    fileType: {
      type: String,
      trim: true,
      default: '',
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const doctorApplicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    medicalRegistrationNumber: {
      type: String,
      required: [true, 'Medical registration number is required'],
      trim: true,
      unique: true,
    },
    qualification: {
      type: String,
      required: [true, 'Qualification is required'],
      trim: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
    },
    experienceYears: {
      type: Number,
      required: [true, 'Years of experience is required'],
      min: 0,
    },
    roomNumber: {
      type: String,
      default: 'Room 101',
      trim: true,
    },
    bio: {
      type: String,
      default: 'Experienced medical practitioner committed to providing high quality healthcare.',
      trim: true,
    },
    documents: {
      type: [documentSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one supporting credential document or link is required.',
      },
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('DoctorApplication', doctorApplicationSchema);
