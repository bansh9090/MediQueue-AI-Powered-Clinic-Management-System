require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const MedicalNote = require('../models/MedicalNote');

const getFormattedDate = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const generateTimeIntervals = (startHour, endHour, durationMin) => {
  const intervals = [];
  let currentMinutes = startHour * 60;
  const endMinutes = endHour * 60;

  while (currentMinutes + durationMin <= endMinutes) {
    const sH = Math.floor(currentMinutes / 60).toString().padStart(2, '0');
    const sM = (currentMinutes % 60).toString().padStart(2, '0');
    const nextMinutes = currentMinutes + durationMin;
    const eH = Math.floor(nextMinutes / 60).toString().padStart(2, '0');
    const eM = (nextMinutes % 60).toString().padStart(2, '0');

    intervals.push({
      startTime: `${sH}:${sM}`,
      endTime: `${eH}:${eM}`,
    });

    currentMinutes = nextMinutes;
  }
  return intervals;
};

const seedDatabase = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mediqueue';
    console.log(`Connecting to MongoDB at: ${uri}`);
    await mongoose.connect(uri);

    console.log('Clearing existing collections...');
    await User.deleteMany({});
    await Doctor.deleteMany({});
    await Slot.deleteMany({});
    await Appointment.deleteMany({});
    await MedicalNote.deleteMany({});

    console.log('Creating users...');
    // Receptionist
    const receptionistUser = await User.create({
      name: 'Clara Oswald',
      email: 'receptionist@mediqueue.com',
      password: 'password123',
      phone: '+1 (555) 012-3456',
      role: 'receptionist',
    });

    // Patients
    const patient1 = await User.create({
      name: 'John Doe',
      email: 'patient.john@mediqueue.com',
      password: 'password123',
      phone: '+1 (555) 019-2831',
      role: 'patient',
    });

    const patient2 = await User.create({
      name: 'Sarah Connor',
      email: 'patient.sarah@mediqueue.com',
      password: 'password123',
      phone: '+1 (555) 019-9482',
      role: 'patient',
    });

    const patient3 = await User.create({
      name: 'David Miller',
      email: 'patient.david@mediqueue.com',
      password: 'password123',
      phone: '+1 (555) 014-4921',
      role: 'patient',
    });

    // Doctors
    const doc1User = await User.create({
      name: 'Dr. Sarah Jenkins',
      email: 'doctor.sarah@mediqueue.com',
      password: 'password123',
      phone: '+1 (555) 011-2233',
      role: 'doctor',
    });

    const doc2User = await User.create({
      name: 'Dr. Michael Chen',
      email: 'doctor.chen@mediqueue.com',
      password: 'password123',
      phone: '+1 (555) 011-4455',
      role: 'doctor',
    });

    const doc3User = await User.create({
      name: 'Dr. Emily Rodriguez',
      email: 'doctor.emily@mediqueue.com',
      password: 'password123',
      phone: '+1 (555) 011-6677',
      role: 'doctor',
    });

    console.log('Creating Doctor profiles...');
    const doctor1 = await Doctor.create({
      userId: doc1User._id,
      specialization: 'Cardiology',
      experienceYears: 12,
      bio: 'Board-certified cardiologist specializing in cardiovascular health, preventative cardiology, and hypertension management.',
      roomNumber: 'Suite 204',
      consultationDuration: 30,
      availability: [
        { dayOfWeek: 1, dayName: 'Monday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 2, dayName: 'Tuesday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 3, dayName: 'Wednesday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 4, dayName: 'Thursday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 5, dayName: 'Friday', startTime: '09:00', endTime: '17:00', active: true },
      ],
    });

    const doctor2 = await Doctor.create({
      userId: doc2User._id,
      specialization: 'Neurology',
      experienceYears: 9,
      bio: 'Consultant neurologist with deep clinical expertise in migraine management, neuromuscular disorders, and sleep medicine.',
      roomNumber: 'Suite 308',
      consultationDuration: 30,
      availability: [
        { dayOfWeek: 1, dayName: 'Monday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 2, dayName: 'Tuesday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 3, dayName: 'Wednesday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 4, dayName: 'Thursday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 5, dayName: 'Friday', startTime: '09:00', endTime: '17:00', active: true },
      ],
    });

    const doctor3 = await Doctor.create({
      userId: doc3User._id,
      specialization: 'Pediatrics',
      experienceYears: 7,
      bio: 'Compassionate pediatrician focused on comprehensive child healthcare, developmental milestones, and routine wellness checks.',
      roomNumber: 'Suite 102',
      consultationDuration: 30,
      availability: [
        { dayOfWeek: 1, dayName: 'Monday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 2, dayName: 'Tuesday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 3, dayName: 'Wednesday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 4, dayName: 'Thursday', startTime: '09:00', endTime: '17:00', active: true },
        { dayOfWeek: 5, dayName: 'Friday', startTime: '09:00', endTime: '17:00', active: true },
      ],
    });

    const doctors = [doctor1, doctor2, doctor3];
    const todayStr = getFormattedDate(0);
    const tomorrowStr = getFormattedDate(1);
    const dayAfterStr = getFormattedDate(2);
    const dates = [todayStr, tomorrowStr, dayAfterStr];

    const timeSlots = generateTimeIntervals(9, 17, 30); // 09:00 to 17:00 in 30min slots

    console.log('Generating calendar slots for 3 doctors over 3 days...');
    const allSlots = [];

    for (const doc of doctors) {
      for (const date of dates) {
        for (const interval of timeSlots) {
          allSlots.push({
            doctorId: doc._id,
            date,
            startTime: interval.startTime,
            endTime: interval.endTime,
            status: 'available',
            patientId: null,
          });
        }
      }
    }

    const insertedSlots = await Slot.insertMany(allSlots);
    console.log(`Inserted ${insertedSlots.length} slots.`);

    // Find today's slots for Dr. Sarah Jenkins to create live queue appointments
    const drSarahTodaySlots = insertedSlots.filter(
      (s) => s.doctorId.toString() === doctor1._id.toString() && s.date === todayStr
    );

    console.log("Setting up today's live queue appointments...");

    // Slot 1: Completed appointment for John Doe
    const slot0 = drSarahTodaySlots[0]; // 09:00
    slot0.status = 'booked';
    slot0.patientId = patient1._id;
    await slot0.save();

    const apt1 = await Appointment.create({
      patientId: patient1._id,
      doctorId: doctor1._id,
      slotId: slot0._id,
      appointmentDate: todayStr,
      queueNumber: 1,
      reason: 'Persistent morning headaches and fatigue',
      status: 'completed',
      checkedInAt: new Date(Date.now() - 7200000),
      consultationStartedAt: new Date(Date.now() - 5400000),
      completedAt: new Date(Date.now() - 3600000),
    });

    // Create completed medical note for John Doe
    await MedicalNote.create({
      patientId: patient1._id,
      doctorId: doctor1._id,
      appointmentId: apt1._id,
      originalNotes: 'Patient reports headache for three days, mild fever and fatigue. No vomiting. Advised rest, hydration, and paracetamol 500mg PRN. Follow up in 3 days if fever persists.',
      aiSummary: {
        chiefComplaint: 'Headache for three days accompanied by mild fever and fatigue',
        symptoms: ['Headache', 'Mild fever', 'Fatigue'],
        negativeSymptoms: ['No vomiting'],
        treatmentRecommendations: [
          'Bed rest and adequate oral hydration',
          'Paracetamol 500mg PRN for headache/fever',
          'Follow-up evaluation in 3 days if fever persists'
        ],
        missingInformation: [
          'Baseline blood pressure and heart rate measurements',
          'Exact fever peak temperature documentation',
          'Known drug allergies'
        ],
      },
      approved: true,
      approvedAt: new Date(Date.now() - 3500000),
    });

    // Slot 2: Currently In Consultation for Sarah Connor (Ready for doctor to test AI summarizer)
    const slot1 = drSarahTodaySlots[1]; // 09:30
    slot1.status = 'booked';
    slot1.patientId = patient2._id;
    await slot1.save();

    await Appointment.create({
      patientId: patient2._id,
      doctorId: doctor1._id,
      slotId: slot1._id,
      appointmentDate: todayStr,
      queueNumber: 2,
      reason: 'Heart palpitation after light workout and shortness of breath',
      status: 'in-consultation',
      checkedInAt: new Date(Date.now() - 3000000),
      consultationStartedAt: new Date(Date.now() - 900000),
    });

    // Slot 3: Waiting in lobby for David Miller
    const slot2 = drSarahTodaySlots[2]; // 10:00
    slot2.status = 'booked';
    slot2.patientId = patient3._id;
    await slot2.save();

    await Appointment.create({
      patientId: patient3._id,
      doctorId: doctor1._id,
      slotId: slot2._id,
      appointmentDate: todayStr,
      queueNumber: 3,
      reason: 'Annual cardiovascular risk screening and blood pressure review',
      status: 'waiting',
      checkedInAt: new Date(Date.now() - 1200000),
    });

    // Slot 4: Checked-In for John Doe
    const slot3 = drSarahTodaySlots[3]; // 10:30
    slot3.status = 'booked';
    slot3.patientId = patient1._id;
    await slot3.save();

    await Appointment.create({
      patientId: patient1._id,
      doctorId: doctor1._id,
      slotId: slot3._id,
      appointmentDate: todayStr,
      queueNumber: 4,
      reason: 'Follow-up prescription check',
      status: 'checked-in',
      checkedInAt: new Date(Date.now() - 300000),
    });

    // Setup an appointment for Dr. Michael Chen (Neurology)
    const drChenTodaySlots = insertedSlots.filter(
      (s) => s.doctorId.toString() === doctor2._id.toString() && s.date === todayStr
    );
    const chenSlot0 = drChenTodaySlots[0];
    chenSlot0.status = 'booked';
    chenSlot0.patientId = patient2._id;
    await chenSlot0.save();

    await Appointment.create({
      patientId: patient2._id,
      doctorId: doctor2._id,
      slotId: chenSlot0._id,
      appointmentDate: todayStr,
      queueNumber: 1,
      reason: 'Chronic migraine with aura',
      status: 'booked',
    });

    console.log('Seeding completed successfully!');
    console.log('\n--- DEMO ACCOUNTS CREATED ---');
    console.log('Receptionist: receptionist@mediqueue.com | password123');
    console.log('Doctor 1 (Cardiology): doctor.sarah@mediqueue.com | password123');
    console.log('Doctor 2 (Neurology): doctor.chen@mediqueue.com | password123');
    console.log('Doctor 3 (Pediatrics): doctor.emily@mediqueue.com | password123');
    console.log('Patient 1: patient.john@mediqueue.com | password123');
    console.log('Patient 2: patient.sarah@mediqueue.com | password123');
    console.log('Patient 3: patient.david@mediqueue.com | password123');
    console.log('-----------------------------\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error during seeding:', err);
    process.exit(1);
  }
};

seedDatabase();
