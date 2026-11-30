const Slot = require('../models/Slot');
const Doctor = require('../models/Doctor');

// Helper: Generate time slot intervals between startTime and endTime
const generateTimeSlots = (startStr, endStr, durationMinutes) => {
  const slots = [];
  const [startHour, startMin] = startStr.split(':').map(Number);
  const [endHour, endMin] = endStr.split(':').map(Number);

  let currentMinutes = startHour * 60 + startMin;
  const targetEndMinutes = endHour * 60 + endMin;

  while (currentMinutes + durationMinutes <= targetEndMinutes) {
    const sH = Math.floor(currentMinutes / 60).toString().padStart(2, '0');
    const sM = (currentMinutes % 60).toString().padStart(2, '0');
    const nextMinutes = currentMinutes + durationMinutes;
    const eH = Math.floor(nextMinutes / 60).toString().padStart(2, '0');
    const eM = (nextMinutes % 60).toString().padStart(2, '0');

    slots.push({
      startTime: `${sH}:${sM}`,
      endTime: `${eH}:${eM}`,
    });

    currentMinutes = nextMinutes;
  }
  return slots;
};

// @route   GET /api/slots/:doctorId
// @access  Public / Authenticated
const getSlotsByDoctor = async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const { date, status } = req.query;

    const query = { doctorId };
    if (date) {
      query.date = date; // "YYYY-MM-DD"
    }
    if (status) {
      query.status = status;
    }

    const slots = await Slot.find(query)
      .sort({ date: 1, startTime: 1 })
      .populate('patientId', 'name email phone');

    res.status(200).json({
      success: true,
      count: slots.length,
      data: slots,
    });
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/slots
// @desc    Generate slots for a doctor on a specific date or date range
// @access  Private (Doctor, Receptionist, Admin)
const generateSlots = async (req, res, next) => {
  try {
    const { doctorId, date, startTime, endTime, duration } = req.body;

    if (!doctorId || !date) {
      return res.status(400).json({
        success: false,
        message: 'Doctor ID and date (YYYY-MM-DD) are required.',
      });
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    // Default to doctor's configured duration and shift times if not provided
    const slotDuration = duration || doctor.consultationDuration || 30;
    const shiftStart = startTime || '09:00';
    const shiftEnd = endTime || '17:00';

    const intervals = generateTimeSlots(shiftStart, shiftEnd, slotDuration);
    const createdSlots = [];

    for (const interval of intervals) {
      try {
        const slot = await Slot.findOneAndUpdate(
          {
            doctorId,
            date,
            startTime: interval.startTime,
          },
          {
            $setOnInsert: {
              doctorId,
              date,
              startTime: interval.startTime,
              endTime: interval.endTime,
              status: 'available',
              patientId: null,
            },
          },
          { upsert: true, new: true }
        );
        createdSlots.push(slot);
      } catch (err) {
        // Skip duplicate conflicts gracefully
        if (err.code !== 11000) throw err;
      }
    }

    res.status(201).json({
      success: true,
      message: `Generated ${createdSlots.length} slots for date ${date}`,
      count: createdSlots.length,
      data: createdSlots,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSlotsByDoctor,
  generateSlots,
};
