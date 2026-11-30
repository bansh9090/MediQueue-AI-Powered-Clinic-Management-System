const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');

// Helper to get today's date formatted as YYYY-MM-DD
const getTodayDateString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// @route   GET /api/staff/queue
// @desc    Get real-time patient queue for today (or specified date) with live stats
// @access  Private (Receptionist, Doctor, Admin)
const getLiveQueue = async (req, res, next) => {
  try {
    const { date = getTodayDateString(), doctorId, search, status } = req.query;

    let matchQuery = {
      appointmentDate: date,
    };

    if (doctorId && doctorId !== 'All') {
      matchQuery.doctorId = doctorId;
    }

    if (status && status !== 'All') {
      matchQuery.status = status;
    }

    let appointments = await Appointment.find(matchQuery)
      .sort({ queueNumber: 1, createdAt: 1 })
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .populate('slotId');

    // Filter by patient search if provided
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      appointments = appointments.filter((apt) => {
        const patientName = apt.patientId?.name?.toLowerCase() || '';
        const patientPhone = apt.patientId?.phone?.toLowerCase() || '';
        const doctorName = apt.doctorId?.userId?.name?.toLowerCase() || '';
        return patientName.includes(q) || patientPhone.includes(q) || doctorName.includes(q);
      });
    }

    // Compute comprehensive daily clinic statistics
    const allTodayAppointments = await Appointment.find({ appointmentDate: date });
    const stats = {
      total: allTodayAppointments.length,
      booked: allTodayAppointments.filter((a) => a.status === 'booked').length,
      checkedIn: allTodayAppointments.filter((a) => a.status === 'checked-in').length,
      waiting: allTodayAppointments.filter((a) => a.status === 'waiting').length,
      inConsultation: allTodayAppointments.filter((a) => a.status === 'in-consultation').length,
      completed: allTodayAppointments.filter((a) => a.status === 'completed').length,
      cancelled: allTodayAppointments.filter((a) => a.status === 'cancelled').length,
    };

    res.status(200).json({
      success: true,
      date,
      count: appointments.length,
      stats,
      data: appointments,
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/staff/appointments
// @desc    Get all clinic appointments with filtering by doctor, date, or status
// @access  Private (Receptionist, Admin)
const getAllStaffAppointments = async (req, res, next) => {
  try {
    const { date, doctorId, status, page = 1, limit = 50 } = req.query;
    let query = {};

    if (date) query.appointmentDate = date;
    if (doctorId && doctorId !== 'All') query.doctorId = doctorId;
    if (status && status !== 'All') query.status = status;

    const skip = (Number(page) - 1) * Number(limit);

    const appointments = await Appointment.find(query)
      .sort({ appointmentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .populate('slotId');

    const total = await Appointment.countDocuments(query);

    res.status(200).json({
      success: true,
      count: appointments.length,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      data: appointments,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLiveQueue,
  getAllStaffAppointments,
};
