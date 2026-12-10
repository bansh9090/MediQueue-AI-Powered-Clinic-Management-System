const Doctor = require('../models/Doctor');
const User = require('../models/User');

// @route   GET /api/doctors
// @access  Public
const getAllDoctors = async (req, res, next) => {
  try {
    const { specialization, search } = req.query;
    let query = {};

    if (specialization && specialization !== 'All') {
      query.specialization = new RegExp(specialization, 'i');
    }

    let doctors = await Doctor.find(query).populate(
      'userId',
      'name email phone verificationStatus'
    );

    // Exclude any doctor account that is pending or rejected
    doctors = doctors.filter(
      (doc) => doc.userId && (doc.userId.verificationStatus || 'approved') === 'approved'
    );

    if (search) {
      const searchRegex = new RegExp(search, 'i');
      doctors = doctors.filter((doc) => {
        return (
          doc.specialization.match(searchRegex) ||
          (doc.userId && doc.userId.name.match(searchRegex)) ||
          doc.roomNumber.match(searchRegex)
        );
      });
    }

    res.status(200).json({
      success: true,
      count: doctors.length,
      data: doctors,
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/doctors/:id
// @access  Public
const getDoctorById = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate(
      'userId',
      'name email phone verificationStatus'
    );
    if (!doctor || (doctor.userId?.verificationStatus || 'approved') !== 'approved') {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found with specified ID.',
      });
    }

    res.status(200).json({
      success: true,
      data: doctor,
    });
  } catch (error) {
    next(error);
  }
};

// @route   PATCH /api/doctors/:id
// @access  Private (Doctor or Admin)
const updateDoctorProfile = async (req, res, next) => {
  try {
    let doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    // Check authorization: must be the doctor or admin
    if (doctor.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized to update another doctor profile.',
      });
    }

    const { specialization, bio, roomNumber, consultationDuration, availability } = req.body;

    if (specialization) doctor.specialization = specialization;
    if (bio !== undefined) doctor.bio = bio;
    if (roomNumber) doctor.roomNumber = roomNumber;
    if (consultationDuration) doctor.consultationDuration = consultationDuration;
    if (availability) doctor.availability = availability;

    await doctor.save();
    doctor = await Doctor.findById(doctor._id).populate('userId', 'name email phone');

    res.status(200).json({
      success: true,
      message: 'Doctor profile updated successfully.',
      data: doctor,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllDoctors,
  getDoctorById,
  updateDoctorProfile,
};
