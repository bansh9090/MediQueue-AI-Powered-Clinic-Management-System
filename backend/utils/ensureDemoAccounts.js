const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { ensureDoctorDefaultSlots } = require('./slotGenerator');

const DEMO_PASSWORD = 'password123';

const DEFAULT_AVAILABILITY = [
  { dayOfWeek: 1, dayName: 'Monday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 2, dayName: 'Tuesday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 3, dayName: 'Wednesday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 4, dayName: 'Thursday', startTime: '09:00', endTime: '17:00', active: true },
  { dayOfWeek: 5, dayName: 'Friday', startTime: '09:00', endTime: '17:00', active: true },
];

const ensureUser = async ({ name, email, phone, role }) => {
  let user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    user = await User.create({
      name,
      email: email.toLowerCase(),
      password: DEMO_PASSWORD,
      phone,
      role,
    });
  }
  return user;
};

/**
 * Non-destructively ensures the 3 Quick Demo Role Switching accounts exist
 * without deleting or modifying any existing user/clinic records.
 */
const ensureDemoAccounts = async () => {
  try {
    await ensureUser({
      name: 'John Doe',
      email: 'patient.john@mediqueue.com',
      phone: '+91 9876543210',
      role: 'patient',
    });

    await ensureUser({
      name: 'Clara Oswald',
      email: 'receptionist@mediqueue.com',
      phone: '+91 9876543211',
      role: 'receptionist',
    });

    await ensureUser({
      name: 'MediQueue Admin',
      email: 'admin@mediqueue.com',
      phone: '+91 9876543299',
      role: 'admin',
    });

    const doctorUser = await ensureUser({
      name: 'Dr. Sarah Jenkins',
      email: 'doctor.sarah@mediqueue.com',
      phone: '+91 9876543212',
      role: 'doctor',
    });

    let doctorProfile = await Doctor.findOne({ userId: doctorUser._id });
    if (!doctorProfile) {
      doctorProfile = await Doctor.create({
        userId: doctorUser._id,
        specialization: 'Cardiology',
        experienceYears: 12,
        bio: 'Board-certified cardiologist specializing in cardiovascular health, preventative cardiology, and hypertension management.',
        roomNumber: 'Suite 204',
        consultationDuration: 30,
        availability: DEFAULT_AVAILABILITY,
      });
      await ensureDoctorDefaultSlots(doctorProfile);
    }
  } catch (err) {
    console.warn('[Demo Seed Warning]:', err.message);
  }
};

module.exports = { ensureDemoAccounts };
