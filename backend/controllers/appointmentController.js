const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const Doctor = require('../models/Doctor');
const {
  emitAppointmentBooked,
  emitQueueStatusChanged,
  emitAppointmentCancelled,
  emitSlotUpdated,
} = require('../config/socket');

const isTransactionUnsupportedError = (err) => {
  if (!err) return false;
  const msg = err.message || '';
  return (
    err.code === 20 ||
    err.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
    msg.includes('sessions are not supported')
  );
};

const runWithOptionalTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    if (isTransactionUnsupportedError(err)) {
      return await work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};

const populateAppointment = (appointmentId) => {
  return Appointment.findById(appointmentId)
    .populate('patientId', 'name email phone')
    .populate({
      path: 'doctorId',
      populate: { path: 'userId', select: 'name email phone' },
    })
    .populate('slotId');
};

// @route   POST /api/appointments
// @desc    Book an appointment atomically preventing double booking
// @access  Private (Patient or Receptionist on behalf of patient)
const bookAppointment = async (req, res, next) => {
  try {
    const { slotId, reason, patientId: customPatientId } = req.body;

    if (!slotId || !mongoose.Types.ObjectId.isValid(slotId)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid slotId to book.',
      });
    }

    // Determine booking patient: either current user or receptionist/admin booking for patient
    let bookingPatientId = req.user._id;
    if (customPatientId && (req.user.role === 'receptionist' || req.user.role === 'admin')) {
      if (!mongoose.Types.ObjectId.isValid(customPatientId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid patientId format.',
        });
      }
      bookingPatientId = customPatientId;
    }

    const { appointment, lockedSlot } = await runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};

      // Step 1: Verify slot exists
      const existingSlot = await Slot.findById(slotId, null, sessionOpt);
      if (!existingSlot) {
        const err = new Error('Appointment slot not found.');
        err.statusCode = 404;
        throw err;
      }

      if (existingSlot.status !== 'available') {
        const err = new Error(
          'Slot is already booked or no longer available. Please select another slot.'
        );
        err.statusCode = 409;
        throw err;
      }

      // Step 2: Atomic conditional lock using findOneAndUpdate
      const claimedSlot = await Slot.findOneAndUpdate(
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
          ...sessionOpt,
        }
      );

      if (!claimedSlot) {
        const err = new Error(
          'Conflict: Slot was already booked by another patient simultaneously.'
        );
        err.statusCode = 409;
        throw err;
      }

      // Step 3: Compute sequential daily queue number for doctor
      const lastAppointment = await Appointment.findOne(
        {
          doctorId: claimedSlot.doctorId,
          appointmentDate: claimedSlot.date,
        },
        'queueNumber',
        sessionOpt
      ).sort({ queueNumber: -1 });
      const queueNumber = (lastAppointment?.queueNumber || 0) + 1;

      // Step 4: Create appointment record
      let createdAppointment;
      try {
        const docs = await Appointment.create(
          [
            {
              patientId: bookingPatientId,
              doctorId: claimedSlot.doctorId,
              slotId: claimedSlot._id,
              appointmentDate: claimedSlot.date,
              queueNumber,
              reason: reason || 'Clinical Consultation',
              status: 'booked',
            },
          ],
          sessionOpt
        );
        createdAppointment = docs[0];
      } catch (createErr) {
        // On standalone MongoDB (no transaction), explicitly rollback the slot lock
        if (!session) {
          await Slot.findByIdAndUpdate(claimedSlot._id, {
            $set: { status: 'available', patientId: null },
          });
        }
        if (createErr.code === 11000) {
          const conflictErr = new Error(
            'Conflict: Slot was already booked by another patient simultaneously.'
          );
          conflictErr.statusCode = 409;
          throw conflictErr;
        }
        throw createErr;
      }

      return { appointment: createdAppointment, lockedSlot: claimedSlot };
    });

    // Step 5: Populate details AFTER DB commit
    const populatedAppointment = await populateAppointment(appointment._id);

    console.log(
      `[Appointment] Booked ${appointment._id} for slot ${lockedSlot._id} (${lockedSlot.date} ${lockedSlot.startTime})`
    );

    // Step 6: Broadcast real-time notifications only after DB persistence succeeds
    try {
      emitAppointmentBooked(populatedAppointment);
      emitSlotUpdated({
        slotId: lockedSlot._id.toString(),
        doctorId: lockedSlot.doctorId.toString(),
        date: lockedSlot.date,
        startTime: lockedSlot.startTime,
        endTime: lockedSlot.endTime,
        status: 'booked',
        action: 'booked',
      });
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast appointment event:', socketErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      data: populatedAppointment,
    });
  } catch (error) {
    if (error.statusCode === 409 || error.code === 112 || error.code === 11000) {
      console.warn(`[Appointment Conflict] slot=${req.body?.slotId}: ${error.message}`);
      return res.status(409).json({
        success: false,
        message:
          error.statusCode === 409
            ? error.message
            : 'Conflict: Slot was already booked by another patient simultaneously.',
      });
    }
    if (error.statusCode === 404) {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }
    console.error('[Appointment] Booking error:', error.message);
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
    console.error('[Appointment] Failed to fetch user appointments:', error.message);
    next(error);
  }
};

// @route   GET /api/appointments/:id
// @access  Private
const getAppointmentById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID format.',
      });
    }

    const appointment = await populateAppointment(req.params.id);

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

    if (req.user.role === 'doctor') {
      const doctorProfile = await Doctor.findOne({ userId: req.user._id });
      if (
        !doctorProfile ||
        appointment.doctorId._id.toString() !== doctorProfile._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You do not have access to view another doctor appointment.',
        });
      }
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
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID format.',
      });
    }

    const { status } = req.body;
    const validStatuses = ['booked', 'checked-in', 'waiting', 'in-consultation', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const existing = await Appointment.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const doctorProfile = await Doctor.findOne({ userId: req.user._id });
      if (!doctorProfile || existing.doctorId.toString() !== doctorProfile._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You can only update your own appointments.',
        });
      }
    }

    if (existing.status === 'cancelled' && status !== 'cancelled') {
      return res.status(409).json({
        success: false,
        message: 'Cancelled appointments cannot be reactivated because their slot was released.',
      });
    }

    const releasedSlot = await runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const appointment = await Appointment.findById(req.params.id, null, sessionOpt);
      const now = new Date();

      appointment.status = status;
      if (status === 'checked-in' && !appointment.checkedInAt) {
        appointment.checkedInAt = now;
      } else if (status === 'in-consultation' && !appointment.consultationStartedAt) {
        appointment.consultationStartedAt = now;
      } else if (status === 'completed' && !appointment.completedAt) {
        appointment.completedAt = now;
      }

      await appointment.save(sessionOpt);

      if (status === 'cancelled') {
        return await Slot.findByIdAndUpdate(
          appointment.slotId,
          { $set: { status: 'available', patientId: null } },
          { new: true, ...sessionOpt }
        );
      }
      return null;
    });

    const populated = await populateAppointment(req.params.id);

    try {
      emitQueueStatusChanged(populated);
      if (status === 'cancelled') {
        emitAppointmentCancelled(populated);
        if (releasedSlot) {
          emitSlotUpdated({
            slotId: releasedSlot._id.toString(),
            doctorId: releasedSlot.doctorId.toString(),
            date: releasedSlot.date,
            startTime: releasedSlot.startTime,
            endTime: releasedSlot.endTime,
            status: 'available',
            action: 'released',
          });
        }
      }
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast queue update:', socketErr.message);
    }

    res.status(200).json({
      success: true,
      message: `Appointment status updated to ${status}.`,
      data: populated,
    });
  } catch (error) {
    console.error('[Appointment] Failed to update status:', error.message);
    next(error);
  }
};

// @route   DELETE /api/appointments/:id
// @desc    Cancel an appointment and release slot safely
// @access  Private (Patient owning appointment, Receptionist, Doctor, Admin)
const cancelAppointment = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID format.',
      });
    }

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

    if (req.user.role === 'doctor') {
      const doctorProfile = await Doctor.findOne({ userId: req.user._id });
      if (!doctorProfile || appointment.doctorId.toString() !== doctorProfile._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You can only cancel your own appointments.',
        });
      }
    }

    if (appointment.status === 'cancelled') {
      return res.status(409).json({
        success: false,
        message: 'This appointment has already been cancelled.',
      });
    }

    if (appointment.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Completed appointments cannot be cancelled.',
      });
    }

    const { releasedSlot } = await runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};

      const cancelledDoc = await Appointment.findOneAndUpdate(
        {
          _id: appointment._id,
          status: { $nin: ['cancelled', 'completed'] },
        },
        { $set: { status: 'cancelled' } },
        { new: true, ...sessionOpt }
      );

      if (!cancelledDoc) {
        const err = new Error('Appointment could not be cancelled (already cancelled or completed).');
        err.statusCode = 409;
        throw err;
      }

      const freedSlot = await Slot.findByIdAndUpdate(
        appointment.slotId,
        {
          $set: {
            status: 'available',
            patientId: null,
          },
        },
        { new: true, ...sessionOpt }
      );

      return { releasedSlot: freedSlot };
    });

    const populated = await populateAppointment(appointment._id);

    console.log(
      `[Appointment] Cancelled ${appointment._id} and released slot ${appointment.slotId}`
    );

    // Broadcast cancellation via Socket.IO after DB commit
    try {
      emitAppointmentCancelled(populated);
      if (releasedSlot) {
        emitSlotUpdated({
          slotId: releasedSlot._id.toString(),
          doctorId: releasedSlot.doctorId.toString(),
          date: releasedSlot.date,
          startTime: releasedSlot.startTime,
          endTime: releasedSlot.endTime,
          status: 'available',
          action: 'released',
        });
      }
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast cancellation:', socketErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully and slot released.',
      data: populated,
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        message: error.message,
      });
    }
    console.error('[Appointment] Cancellation error:', error.message);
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
