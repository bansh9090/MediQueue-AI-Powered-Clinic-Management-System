const mongoose = require('mongoose');
const Slot = require('../models/Slot');
const Doctor = require('../models/Doctor');
const { emitSlotUpdated } = require('../config/socket');
const {
  toMinutes,
  generateTimeSlots,
  ensureDoctorDefaultSlots,
} = require('../utils/slotGenerator');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

// @route   GET /api/slots/:doctorId
// @access  Public / Authenticated
const getSlotsByDoctor = async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const { date, status } = req.query;

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID format.',
      });
    }

    if (date && !DATE_REGEX.test(date)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Expected YYYY-MM-DD.',
      });
    }

    // Auto-populate upcoming Mon-Fri slots once for doctors who have never had slots initialized
    const doctor = await Doctor.findById(doctorId).select(
      '_id availability consultationDuration slotsInitialized'
    );
    if (doctor && !doctor.slotsInitialized) {
      const hasAnySlot = await Slot.exists({ doctorId });
      if (!hasAnySlot) {
        await ensureDoctorDefaultSlots(doctor);
      } else {
        await Doctor.updateOne({ _id: doctorId }, { $set: { slotsInitialized: true } });
      }
    }

    const query = { doctorId };
    if (date) {
      query.date = date; // "YYYY-MM-DD"
    }
    if (status) {
      query.status = status;
    }

    // Do not expose patient PII on public slot availability listings
    const slots = await Slot.find(query)
      .select('_id doctorId date startTime endTime status createdAt updatedAt')
      .sort({ date: 1, startTime: 1 });

    res.status(200).json({
      success: true,
      count: slots.length,
      data: slots,
    });
  } catch (error) {
    console.error(`[Slots] Failed to fetch slots for doctor ${req.params.doctorId}:`, error.message);
    next(error);
  }
};

// @route   POST /api/slots
// @desc    Generate slots for a doctor on a specific date
// @access  Private (Doctor, Receptionist, Admin)
const generateSlots = async (req, res, next) => {
  try {
    let { doctorId, date, startTime, endTime, duration } = req.body;

    // Allow logged-in doctor to omit doctorId and resolve their own Doctor profile
    if (req.user.role === 'doctor') {
      const ownDoctor = await Doctor.findOne({ userId: req.user._id });
      if (!ownDoctor) {
        return res.status(404).json({
          success: false,
          message: 'Doctor profile not found for your account.',
        });
      }
      if (doctorId && doctorId.toString() !== ownDoctor._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: Doctors can only manage their own time slots.',
        });
      }
      doctorId = ownDoctor._id.toString();
    }

    if (!doctorId || !date) {
      return res.status(400).json({
        success: false,
        message: 'Doctor ID and date (YYYY-MM-DD) are required.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID format.',
      });
    }

    if (!DATE_REGEX.test(date)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Expected YYYY-MM-DD.',
      });
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    const shiftStart = startTime || '09:00';
    const shiftEnd = endTime || '17:00';

    if (!TIME_REGEX.test(shiftStart) || !TIME_REGEX.test(shiftEnd)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid time format. Expected HH:MM (24-hour).',
      });
    }

    const startMins = toMinutes(shiftStart);
    const endMins = toMinutes(shiftEnd);
    if (endMins <= startMins) {
      return res.status(400).json({
        success: false,
        message: 'End time must be after start time.',
      });
    }

    const slotDuration = Number(duration) || doctor.consultationDuration || 30;
    if (slotDuration < 5 || slotDuration > 240) {
      return res.status(400).json({
        success: false,
        message: 'Slot duration must be between 5 and 240 minutes.',
      });
    }

    const intervals = generateTimeSlots(shiftStart, shiftEnd, slotDuration);
    if (intervals.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Time range ${shiftStart} - ${shiftEnd} is shorter than the ${slotDuration}-minute slot duration.`,
      });
    }

    const results = [];
    let newlyCreatedCount = 0;

    for (const interval of intervals) {
      try {
        const existing = await Slot.findOne({
          doctorId,
          date,
          startTime: interval.startTime,
        });

        if (existing) {
          results.push(existing);
          continue;
        }

        const slot = await Slot.create({
          doctorId,
          date,
          startTime: interval.startTime,
          endTime: interval.endTime,
          status: 'available',
          patientId: null,
        });
        newlyCreatedCount += 1;
        results.push(slot);
      } catch (err) {
        if (err.code === 11000) {
          const existing = await Slot.findOne({
            doctorId,
            date,
            startTime: interval.startTime,
          });
          if (existing) results.push(existing);
        } else {
          throw err;
        }
      }
    }

    if (!doctor.slotsInitialized) {
      await Doctor.updateOne({ _id: doctor._id }, { $set: { slotsInitialized: true } });
    }

    try {
      emitSlotUpdated({
        doctorId: doctor._id.toString(),
        date,
        action: 'generated',
      });
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast slot generation:', socketErr.message);
    }

    res.status(201).json({
      success: true,
      message:
        newlyCreatedCount > 0
          ? `Created ${newlyCreatedCount} new slot(s) for ${date}.`
          : `All ${results.length} slot(s) in this range already exist for ${date}.`,
      count: results.length,
      createdCount: newlyCreatedCount,
      data: results,
    });
  } catch (error) {
    console.error('[Slots] Error generating slots:', error.message);
    next(error);
  }
};

// @route   DELETE /api/slots/:slotId
// @desc    Delete an available (unbooked) slot
// @access  Private (Doctor, Receptionist, Admin)
const deleteAvailableSlot = async (req, res, next) => {
  try {
    const { slotId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(slotId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid slot ID format.',
      });
    }

    const slot = await Slot.findById(slotId);
    if (!slot) {
      return res.status(404).json({
        success: false,
        message: 'Slot not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const ownDoctor = await Doctor.findOne({ userId: req.user._id });
      if (!ownDoctor || slot.doctorId.toString() !== ownDoctor._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You can only delete your own slots.',
        });
      }
    }

    const deleted = await Slot.findOneAndDelete({ _id: slotId, status: 'available' });
    if (!deleted) {
      return res.status(409).json({
        success: false,
        message: 'Only available (unbooked) slots can be deleted.',
      });
    }

    await Doctor.updateOne({ _id: deleted.doctorId }, { $set: { slotsInitialized: true } });

    try {
      emitSlotUpdated({
        slotId: deleted._id.toString(),
        doctorId: deleted.doctorId.toString(),
        date: deleted.date,
        action: 'deleted',
      });
    } catch (socketErr) {
      console.warn('[Socket Warning] Could not broadcast slot deletion:', socketErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Slot deleted successfully.',
      data: { _id: deleted._id },
    });
  } catch (error) {
    console.error(`[Slots] Failed to delete slot ${req.params.slotId}:`, error.message);
    next(error);
  }
};

module.exports = {
  getSlotsByDoctor,
  generateSlots,
  deleteAvailableSlot,
};
