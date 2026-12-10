const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const DoctorApplication = require('../models/DoctorApplication');

const generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET || 'mediqueue_super_secret_jwt_key_2026_clinic_secure',
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

const formatUserPayload = (user, doctorProfile = null, doctorApplication = null) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  verificationStatus: user.verificationStatus || 'approved',
  doctorProfileId: doctorProfile ? doctorProfile._id : null,
  doctorProfile: doctorProfile || null,
  doctorApplication: doctorApplication || null,
});

// @route   POST /api/auth/register
// @desc    Public patient registration (strictly enforces role = 'patient')
// @access  Public
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    // Security: Always assign 'patient' role on public signup regardless of request payload
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone || '',
      role: 'patient',
      verificationStatus: 'approved',
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: formatUserPayload(user),
    });
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/auth/apply-doctor
// @desc    Submit a doctor verification application (creates pending account until Admin approval)
// @access  Public
const applyDoctor = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      medicalRegistrationNumber,
      qualification,
      specialization,
      experienceYears,
      roomNumber,
      bio,
      documents,
    } = req.body;

    if (
      !name ||
      !email ||
      !password ||
      !medicalRegistrationNumber ||
      !qualification ||
      !specialization ||
      experienceYears === undefined ||
      experienceYears === ''
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Name, email, password, medical registration number, qualification, specialization, and experience are required.',
      });
    }

    const normalizedDocs = Array.isArray(documents)
      ? documents
          .map((doc) => {
            if (typeof doc === 'string' && doc.trim()) {
              return {
                title: 'Medical Credential Document',
                fileName: doc.trim(),
                fileUrl: doc.trim(),
              };
            }
            if (doc && typeof doc === 'object' && (doc.fileUrl || doc.fileName || doc.title)) {
              return {
                title: (doc.title || 'Medical Credential Document').trim(),
                fileName: (doc.fileName || doc.title || 'document').trim(),
                fileType: (doc.fileType || '').trim(),
                fileUrl: (doc.fileUrl || '').trim(),
              };
            }
            return null;
          })
          .filter(Boolean)
      : [];

    if (normalizedDocs.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please attach at least one credential document or verification link.',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const existingReg = await DoctorApplication.findOne({
      medicalRegistrationNumber: medicalRegistrationNumber.trim(),
    });
    if (existingReg) {
      return res.status(409).json({
        success: false,
        message: 'An application with this medical registration number already exists.',
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone || '',
      role: 'doctor',
      verificationStatus: 'pending',
    });

    let application;
    try {
      application = await DoctorApplication.create({
        userId: user._id,
        medicalRegistrationNumber: medicalRegistrationNumber.trim(),
        qualification: qualification.trim(),
        specialization: specialization.trim(),
        experienceYears: Number(experienceYears),
        roomNumber: roomNumber ? roomNumber.trim() : 'Room 101',
        bio: bio
          ? bio.trim()
          : 'Experienced medical practitioner committed to providing high quality healthcare.',
        documents: normalizedDocs,
        status: 'pending',
      });
    } catch (appErr) {
      await User.findByIdAndDelete(user._id);
      throw appErr;
    }

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Doctor application submitted and is pending administrator verification.',
      token,
      user: formatUserPayload(user, null, application),
      application,
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/auth/application-status
// @desc    Get logged-in doctor's application verification status
// @access  Private (Doctor)
const getMyApplicationStatus = async (req, res, next) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only doctor accounts have verification applications.',
      });
    }

    const application = await DoctorApplication.findOne({ userId: req.user._id });
    const doctorProfile = await Doctor.findOne({ userId: req.user._id });

    res.status(200).json({
      success: true,
      verificationStatus: req.user.verificationStatus || 'approved',
      application,
      doctorProfile,
    });
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password credentials.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password credentials.',
      });
    }

    let doctorProfile = null;
    let doctorApplication = null;
    if (user.role === 'doctor') {
      doctorApplication = await DoctorApplication.findOne({ userId: user._id });
      if ((user.verificationStatus || 'approved') === 'approved') {
        doctorProfile = await Doctor.findOne({ userId: user._id });
      }
    }

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      token,
      user: formatUserPayload(user, doctorProfile, doctorApplication),
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    let doctorProfile = null;
    let doctorApplication = null;
    if (user.role === 'doctor') {
      doctorApplication = await DoctorApplication.findOne({ userId: user._id });
      if ((user.verificationStatus || 'approved') === 'approved') {
        doctorProfile = await Doctor.findOne({ userId: user._id });
      }
    }

    res.status(200).json({
      success: true,
      user: formatUserPayload(user, doctorProfile, doctorApplication),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  applyDoctor,
  getMyApplicationStatus,
  login,
  getMe,
};
