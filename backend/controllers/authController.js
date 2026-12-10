const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { ensureDoctorDefaultSlots } = require('../utils/slotGenerator');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'mediqueue_super_secret_jwt_key_2026_clinic_secure', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, role, specialization, roomNumber, consultationDuration } = req.body;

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

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      phone: phone || '',
      role: role || 'patient',
    });

    // If registered as doctor, create Doctor profile
    let doctorProfile = null;
    if (user.role === 'doctor') {
      try {
        doctorProfile = await Doctor.create({
          userId: user._id,
          specialization: specialization || 'General Medicine',
          roomNumber: roomNumber || 'Room 101',
          consultationDuration: consultationDuration || 30,
          availability: [
            { dayOfWeek: 1, dayName: 'Monday', startTime: '09:00', endTime: '17:00', active: true },
            { dayOfWeek: 2, dayName: 'Tuesday', startTime: '09:00', endTime: '17:00', active: true },
            { dayOfWeek: 3, dayName: 'Wednesday', startTime: '09:00', endTime: '17:00', active: true },
            { dayOfWeek: 4, dayName: 'Thursday', startTime: '09:00', endTime: '17:00', active: true },
            { dayOfWeek: 5, dayName: 'Friday', startTime: '09:00', endTime: '17:00', active: true },
          ],
        });
        await ensureDoctorDefaultSlots(doctorProfile);
      } catch (docErr) {
        await User.findByIdAndDelete(user._id);
        throw docErr;
      }
    }

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        doctorProfileId: doctorProfile ? doctorProfile._id : null,
        doctorProfile: doctorProfile || null,
      },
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

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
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
    if (user.role === 'doctor') {
      doctorProfile = await Doctor.findOne({ userId: user._id });
    }

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        doctorProfileId: doctorProfile ? doctorProfile._id : null,
        doctorProfile: doctorProfile || null,
      },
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
    if (user.role === 'doctor') {
      doctorProfile = await Doctor.findOne({ userId: user._id });
    }

    res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        doctorProfileId: doctorProfile ? doctorProfile._id : null,
        doctorProfile: doctorProfile || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
};
