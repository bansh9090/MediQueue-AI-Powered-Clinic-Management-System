const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token = null;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authentication token provided.',
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'mediqueue_super_secret_jwt_key_2026_clinic_secure'
    );
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid session. User no longer exists.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Token verification failed or token has expired.',
      error: error.message,
    });
  }
};

const isDoctorApproved = (user) => {
  if (!user) return false;
  if (user.role !== 'doctor') return true;
  return (user.verificationStatus || 'approved') === 'approved';
};

const requireApprovedDoctor = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }
  if (!isDoctorApproved(req.user)) {
    return res.status(403).json({
      success: false,
      message: `Forbidden: Doctor account is ${req.user.verificationStatus}. Admin verification is required.`,
      verificationStatus: req.user.verificationStatus,
    });
  }
  next();
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: User role '${req.user.role}' is not authorized to access this resource.`,
      });
    }
    if (!isDoctorApproved(req.user)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Doctor account is ${req.user.verificationStatus}. Admin verification is required.`,
        verificationStatus: req.user.verificationStatus,
      });
    }
    next();
  };
};

module.exports = {
  protect,
  authorize,
  requireApprovedDoctor,
  isDoctorApproved,
};
