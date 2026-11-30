const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const Doctor = require('../models/Doctor');
const {
  emitAppointmentBooked,
  emitQueueStatusChanged,
  emitAppointmentCancelled,
} = require('../config/socket');

// @route   POST /api/appointments
// @desc    Book an appointment atomically preventing double booking
// @access  Private (Patient or Receptionist on behalf of patient)
const bookAppointment = async (req, res, next) => {
  try {
    const { slotId, reason, patientId: customPatientId } = req.body;

    if (!slotId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid slotId to book.',
      });
    }

    // Determine booking patient: either current user or receptionist booking for patient
    let bookingPatientId = req.user._id;
    if (customPatientId && (req.user.role === 'receptionist' || req.user.role === 'admin')) {
      bookingPatientId = customPatientId;
    }

    // Step 1: Check existing slot existence
    const existingSlot = await Slot.findById(slotId);
    if (!existingSlot) {
      return res.status(404).json({
        success: false,
        message: 'Appointment slot not found.',
      });
    }

    if (existingSlot.status !== 'available') {
      return res.status(409).json({
        success: false,
        message: 'Slot is already booked or no longer available. Please select another slot.',
      });
    }

    // Step 2: Atomic conditional lock using findOneAndUpdate
    // Guarantees only one concurrent request can successfully mutate status from 'available' to 'booked'
    const lockedSlot = await Slot.findOneAndUpdate(
      {
        _id: slotId,
        status: 'available',
      },
      {
        $set: {
          status: 'booked',
          patientId: bookingPatientId,
        },
      },
      {
        new: true,
      }
    );

    // If another concurrent request claimed this slot a fraction of a millisecond earlier:
    if (!lockedSlot) {
      return res.status(409).json({
        success: false,
        message: 'Conflict: Slot was already booked by another patient simultaneously.',
      });
    }

    // Step 3: Compute daily sequential queue number for doctor
    const countForDay = await Appointment.countDocuments({
      doctorId: lockedSlot.doctorId,
      appointmentDate: lockedSlot.date,
      status: { $ne: 'cancelled' },
    });
    const queueNumber = countForDay + 1;

    // Step 4: Create appointment record
    let appointment;
    try {
      appointment = await Appointment.create({
        patientId: bookingPatientId,
        doctorId: lockedSlot.doctorId,
        slotId: lockedSlot._id,
        appointmentDate: lockedSlot.date,
        queueNumber,
        reason: reason || 'Clinical Consultation',
        status: 'booked',
      });
    } catch (createErr) {
      // Rollback slot lock in case appointment creation failed
      await Slot.findByIdAndUpdate(lockedSlot._id, {
        $set: { status: 'available', patientId: null },
      });
      throw createErr;
    }

    // Step 5: Populate details for response & real-time broadcast
    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .populate('slotId');

    // Step 6: Dispatch real-time Socket.IO notification to Receptionist and Doctor
    try {
      emitAppointmentBooked(populatedAppointment);
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast appointment event:', socketErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      data: populatedAppointment,
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/appointments/my
// @desc    Get appointments for the logged-in user
// @access  Private
const getMyAppointments = async (req, res, next) => {
  try {
    let query = {};

    if (req.user.role === 'patient') {
      query.patientId = req.user._id;
    } else if (req.user.role === 'doctor') {
      const doctorProfile = await Doctor.findOne({ userId: req.user._id });
      if (!doctorProfile) {
        return res.status(200).json({ success: true, count: 0, data: [] });
      }
      query.doctorId = doctorProfile._id;
    }

    const appointments = await Appointment.find(query)
      .sort({ appointmentDate: -1, createdAt: -1 })
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .populate('slotId');

    res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/appointments/:id
// @access  Private
const getAppointmentById = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .populate('slotId');

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    // Role-based privacy verification
    if (
      req.user.role === 'patient' &&
      appointment.patientId._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have access to view this appointment.',
      });
    }

    res.status(200).json({
      success: true,
      data: appointment,
    });
  } catch (error) {
    next(error);
  }
};

// @route   PATCH /api/appointments/:id/status
// @desc    Update appointment status (Checked-In, Waiting, In Consultation, Completed, Cancelled)
// @access  Private (Receptionist, Doctor, Admin)
const updateAppointmentStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const validStatuses = ['booked', 'checked-in', 'waiting', 'in-consultation', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    let appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    appointment.status = status;
    const now = new Date();

    if (status === 'checked-in' && !appointment.checkedInAt) {
      appointment.checkedInAt = now;
    } else if (status === 'in-consultation' && !appointment.consultationStartedAt) {
      appointment.consultationStartedAt = now;
    } else if (status === 'completed' && !appointment.completedAt) {
      appointment.completedAt = now;
    } else if (status === 'cancelled') {
      // Release slot safely
      await Slot.findByIdAndUpdate(appointment.slotId, {
        $set: { status: 'available', patientId: null },
      });
    }

    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .populate('slotId');

    // Broadcast queue update via Socket.IO
    try {
      emitQueueStatusChanged(populated);
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast queue update:', socketErr.message);
    }

    res.status(200).json({
      success: true,
      message: `Appointment status updated to ${status}.`,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @route   DELETE /api/appointments/:id
// @desc    Cancel an appointment and release slot safely
// @access  Private (Patient owning appointment, Receptionist, Doctor, Admin)
const cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    // Check ownership
    if (
      req.user.role === 'patient' &&
      appointment.patientId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only cancel your own appointments.',
      });
    }

    // Set status to cancelled
    appointment.status = 'cancelled';
    await appointment.save();

    // Release the slot safely so another patient can book it
    await Slot.findByIdAndUpdate(appointment.slotId, {
      $set: {
        status: 'available',
        patientId: null,
      },
    });

    const populated = await Appointment.findById(appointment._id)
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .populate('slotId');

    // Broadcast cancellation via Socket.IO
    try {
      emitAppointmentCancelled(populated);
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast cancellation:', socketErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully and slot released.',
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  getAppointmentById,
  updateAppointmentStatus,
  cancelAppointment,
};
