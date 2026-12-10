const mongoose = require('mongoose');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const DoctorApplication = require('../models/DoctorApplication');
const Appointment = require('../models/Appointment');
const { ensureDoctorDefaultSlots } = require('../utils/slotGenerator');

const DEFAULT_AVAILABILITY = [
  { dayOfWeek: 1, dayName: 'Monday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 2, dayName: 'Tuesday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 3, dayName: 'Wednesday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 4, dayName: 'Thursday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 5, dayName: 'Friday', startTime: '09:00', endTime: '17:00', active: true },
];

// @route   GET /api/admin/overview
// @access  Private (Admin)
const getAdminOverview = async (req, res, next) => {
  try {
    const [
      pendingApplications,
      approvedApplications,
      rejectedApplications,
      totalDoctors,
      totalReceptionists,
      totalPatients,
      totalAppointments,
    ] = await Promise.all([
      DoctorApplication.countDocuments({ status: 'pending' }),
      DoctorApplication.countDocuments({ status: 'approved' }),
      DoctorApplication.countDocuments({ status: 'rejected' }),
      Doctor.countDocuments({}),
      User.countDocuments({ role: 'receptionist' }),
      User.countDocuments({ role: 'patient' }),
      Appointment.countDocuments({}),
    ]);

    res.status(200).json({
      success: true,
      data: {
        pendingApplications,
        approvedApplications,
        rejectedApplications,
        totalDoctors,
        totalReceptionists,
        totalPatients,
        totalAppointments,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/admin/doctor-applications
// @access  Private (Admin)
const getDoctorApplications = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      query.status = status;
    }

    const applications = await DoctorApplication.find(query)
      .sort({ createdAt: -1 })
      .populate('userId', 'name email phone role verificationStatus createdAt')
      .populate('reviewedBy', 'name email');

    res.status(200).json({
      success: true,
      count: applications.length,
      data: applications,
    });
  } catch (error) {
    next(error);
  }
};

// @route   PATCH /api/admin/doctor-applications/:id/approve
// @access  Private (Admin)
const approveDoctorApplication = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid application ID.' });
    }

    const application = await DoctorApplication.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Doctor application not found.' });
    }

    const applicantUser = await User.findById(application.userId);
    if (!applicantUser) {
      return res.status(404).json({ success: false, message: 'Applicant user account not found.' });
    }

    application.status = 'approved';
    application.rejectionReason = '';
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    await application.save();

    applicantUser.role = 'doctor';
    applicantUser.verificationStatus = 'approved';
    await applicantUser.save();

    let doctorProfile = await Doctor.findOne({ userId: applicantUser._id });
    if (!doctorProfile) {
      doctorProfile = await Doctor.create({
        userId: applicantUser._id,
        specialization: application.specialization,
        experienceYears: application.experienceYears,
        bio: application.bio,
        roomNumber: application.roomNumber || 'Room 101',
        consultationDuration: 30,
        availability: DEFAULT_AVAILABILITY,
      });
      await ensureDoctorDefaultSlots(doctorProfile);
    }

    const populated = await DoctorApplication.findById(application._id)
      .populate('userId', 'name email phone role verificationStatus')
      .populate('reviewedBy', 'name email');

    console.log(`[Admin] Approved doctor application ${application._id} by admin ${req.user._id}`);

    res.status(200).json({
      success: true,
      message: `Dr. ${applicantUser.name} has been verified and approved.`,
      data: populated,
      doctorProfile,
    });
  } catch (error) {
    next(error);
  }
};

// @route   PATCH /api/admin/doctor-applications/:id/reject
// @access  Private (Admin)
const rejectDoctorApplication = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid application ID.' });
    }

    const application = await DoctorApplication.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Doctor application not found.' });
    }

    const applicantUser = await User.findById(application.userId);
    if (!applicantUser) {
      return res.status(404).json({ success: false, message: 'Applicant user account not found.' });
    }

    application.status = 'rejected';
    application.rejectionReason =
      (req.body?.reason || '').trim() ||
      'Application rejected by administrator after credential review.';
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    await application.save();

    applicantUser.verificationStatus = 'rejected';
    await applicantUser.save();

    const populated = await DoctorApplication.findById(application._id)
      .populate('userId', 'name email phone role verificationStatus')
      .populate('reviewedBy', 'name email');

    console.log(`[Admin] Rejected doctor application ${application._id} by admin ${req.user._id}`);

    res.status(200).json({
      success: true,
      message: 'Doctor application has been rejected.',
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/admin/receptionists
// @access  Private (Admin)
const getReceptionists = async (req, res, next) => {
  try {
    const receptionists = await User.find({ role: 'receptionist' })
      .select('-password')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: receptionists.length,
      data: receptionists,
    });
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/admin/receptionists
// @desc    Admin-only creation of Receptionist accounts
// @access  Private (Admin)
const createReceptionist = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const receptionist = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone || '',
      role: 'receptionist',
      verificationStatus: 'approved',
    });

    console.log(`[Admin] Created receptionist account ${receptionist._id} by admin ${req.user._id}`);

    res.status(201).json({
      success: true,
      message: `Receptionist account created for ${receptionist.name}.`,
      data: {
        _id: receptionist._id,
        name: receptionist.name,
        email: receptionist.email,
        phone: receptionist.phone,
        role: receptionist.role,
        verificationStatus: receptionist.verificationStatus,
        createdAt: receptionist.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAdminOverview,
  getDoctorApplications,
  approveDoctorApplication,
  rejectDoctorApplication,
  getReceptionists,
  createReceptionist,
};
