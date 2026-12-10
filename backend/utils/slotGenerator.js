const Slot = require('../models/Slot');
const Doctor = require('../models/Doctor');

const toMinutes = (timeStr) => {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
};

const formatDateLocal = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Generate time slot intervals between startTime and endTime
const generateTimeSlots = (startStr, endStr, durationMinutes) => {
  const slots = [];
  let currentMinutes = toMinutes(startStr);
  const targetEndMinutes = toMinutes(endStr);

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

/**
 * Populate initial slots for upcoming days based on the doctor's configured availability.
 * Uses idempotent upserts so concurrent calls never create duplicate slots.
 */
const ensureDoctorDefaultSlots = async (doctor, days = 8) => {
  if (!doctor || !Array.isArray(doctor.availability) || doctor.availability.length === 0) {
    return 0;
  }

  const duration = Number(doctor.consultationDuration) || 30;
  const operations = [];

  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const dayOfWeek = d.getDay();
    const dateStr = formatDateLocal(d);

    const dayConfigs = doctor.availability.filter(
      (a) => a.active !== false && a.dayOfWeek === dayOfWeek
    );

    for (const cfg of dayConfigs) {
      const intervals = generateTimeSlots(cfg.startTime || '09:00', cfg.endTime || '17:00', duration);
      for (const interval of intervals) {
        operations.push({
          updateOne: {
            filter: {
              doctorId: doctor._id,
              date: dateStr,
              startTime: interval.startTime,
            },
            update: {
              $setOnInsert: {
                doctorId: doctor._id,
                date: dateStr,
                startTime: interval.startTime,
                endTime: interval.endTime,
                status: 'available',
                patientId: null,
              },
            },
            upsert: true,
          },
        });
      }
    }
  }

  let insertedCount = 0;
  if (operations.length > 0) {
    const result = await Slot.bulkWrite(operations, { ordered: false });
    insertedCount = result.upsertedCount || 0;
  }

  await Doctor.updateOne({ _id: doctor._id }, { $set: { slotsInitialized: true } });
  return insertedCount;
};

module.exports = {
  toMinutes,
  generateTimeSlots,
  ensureDoctorDefaultSlots,
};
