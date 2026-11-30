require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const { app, server } = require('../server');
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const User = require('../models/User');

const TEST_PORT = 5001;

const runRequest = (path, method, body, token) => {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
    };
    if (body) {
      headers['Content-Length'] = Buffer.byteLength(postData);
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path,
        method,
        headers,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve({ statusCode: res.statusCode, data: parsed });
          } catch (e) {
            resolve({ statusCode: res.statusCode, raw: data });
          }
        });
      }
    );

    req.on('error', reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
};

const runConcurrencyTest = async () => {
  console.log('====================================================');
  console.log('--- STARTING MEDIQUEUE CONCURRENCY RACE CONDITION TEST ---');
  console.log('====================================================\n');

  const testServer = app.listen(TEST_PORT, async () => {
    try {
      // 1. Authenticate Patient 1
      console.log('1. Authenticating Patient 1 (John Doe)...');
      const login1 = await runRequest('/api/auth/login', 'POST', {
        email: 'patient.john@mediqueue.com',
        password: 'password123',
      });
      const token1 = login1.data.token;
      const patient1Id = login1.data.user._id;
      console.log('   ✓ Patient 1 token obtained.');

      // 2. Authenticate Patient 2
      console.log('2. Authenticating Patient 2 (Sarah Connor)...');
      const login2 = await runRequest('/api/auth/login', 'POST', {
        email: 'patient.sarah@mediqueue.com',
        password: 'password123',
      });
      const token2 = login2.data.token;
      const patient2Id = login2.data.user._id;
      console.log('   ✓ Patient 2 token obtained.');

      // 3. Find an available slot
      console.log('3. Finding an available slot in database...');
      const targetSlot = await Slot.findOne({ status: 'available' });
      if (!targetSlot) {
        throw new Error('No available slot found to test.');
      }
      console.log(`   ✓ Found target slot: [ID: ${targetSlot._id}] on ${targetSlot.date} at ${targetSlot.startTime}`);

      // 4. Fire 5 SIMULTANEOUS concurrent booking requests for the EXACT same slot
      console.log('\n4. Firing 5 simultaneous concurrent booking requests for the same slot...');
      const requests = [
        runRequest('/api/appointments', 'POST', { slotId: targetSlot._id, reason: 'Patient 1 concurrent attempt' }, token1),
        runRequest('/api/appointments', 'POST', { slotId: targetSlot._id, reason: 'Patient 2 concurrent attempt' }, token2),
        runRequest('/api/appointments', 'POST', { slotId: targetSlot._id, reason: 'Patient 1 duplicate parallel' }, token1),
        runRequest('/api/appointments', 'POST', { slotId: targetSlot._id, reason: 'Patient 2 duplicate parallel' }, token2),
        runRequest('/api/appointments', 'POST', { slotId: targetSlot._id, reason: 'Patient 1 rapid re-try' }, token1),
      ];

      const results = await Promise.all(requests);

      console.log('\n--- CONCURRENT RESPONSES RECEIVED ---');
      let successCount = 0;
      let conflictCount = 0;
      let winningBooking = null;

      results.forEach((res, index) => {
        console.log(`   Request #${index + 1}: Status ${res.statusCode} | Message: ${res.data.message || ''}`);
        if (res.statusCode === 201) {
          successCount++;
          winningBooking = res.data.data;
        } else if (res.statusCode === 409) {
          conflictCount++;
        }
      });

      console.log('\n--- VERIFICATION OF CONCURRENCY SAFETY ---');
      console.log(`Successful Bookings (201 Created): ${successCount} (Expected: 1)`);
      console.log(`Blocked Conflicts  (409 Conflict): ${conflictCount} (Expected: 4)`);

      if (successCount === 1 && conflictCount === 4) {
        console.log('\n✅ PASS: Atomic MongoDB findOneAndUpdate lock successfully prevented double booking!');
      } else {
        console.error('\n❌ FAIL: Concurrency violation detected!');
        process.exit(1);
      }

      // 5. Verify database integrity
      const slotAfter = await Slot.findById(targetSlot._id);
      const appointmentsForSlot = await Appointment.find({ slotId: targetSlot._id });

      console.log('\n--- DATABASE INTEGRITY CHECK ---');
      console.log(`Slot Status: ${slotAfter.status} (Expected: 'booked')`);
      console.log(`Appointments Count for Slot: ${appointmentsForSlot.length} (Expected: 1)`);

      if (slotAfter.status === 'booked' && appointmentsForSlot.length === 1) {
        console.log('✅ PASS: Exactly 1 appointment was recorded in MongoDB.');
      } else {
        console.error('❌ FAIL: Database state is corrupted.');
        process.exit(1);
      }

      // 6. Test cancellation and safe slot release
      console.log('\n6. Testing cancellation and safe slot release...');
      const winningPatientId = winningBooking.patientId._id || winningBooking.patientId;
      const winningToken = winningPatientId.toString() === patient1Id.toString() ? token1 : token2;
      const bookedAppointmentId = appointmentsForSlot[0]._id;

      const cancelRes = await runRequest(`/api/appointments/${bookedAppointmentId}`, 'DELETE', null, winningToken);

      console.log(`   Cancellation response status: ${cancelRes.statusCode} | ${cancelRes.data.message}`);
      const slotAfterCancel = await Slot.findById(targetSlot._id);
      console.log(`   Slot Status after cancellation: ${slotAfterCancel.status} (Expected: 'available')`);

      if (slotAfterCancel.status === 'available' && slotAfterCancel.patientId === null) {
        console.log('✅ PASS: Slot was safely released back to available.');
      } else {
        console.error('❌ FAIL: Slot was not released cleanly.');
        process.exit(1);
      }

      console.log('\n====================================================');
      console.log('🎉 ALL CONCURRENCY AND BOOKING TESTS PASSED PERFECTLY!');
      console.log('====================================================\n');

      testServer.close(() => {
        mongoose.disconnect();
        process.exit(0);
      });
    } catch (err) {
      console.error('Test execution error:', err);
      testServer.close(() => {
        mongoose.disconnect();
        process.exit(1);
      });
    }
  });
};

runConcurrencyTest();
