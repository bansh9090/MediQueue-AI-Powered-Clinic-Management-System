const mongoose = require('mongoose');

/**
 * Ensure the Appointment slotId index is a partial unique index (non-cancelled only)
 * so cancelled appointments do not block re-booking of released slots.
 */
const ensureAppointmentPartialIndex = async () => {
  try {
    const Appointment = require('../models/Appointment');
    const collections = await mongoose.connection.db
      .listCollections({ name: Appointment.collection.name })
      .toArray();

    if (collections.length === 0) return;

    const indexes = await Appointment.collection.indexes();
    const oldSlotIndex = indexes.find(
      (idx) => idx.name === 'slotId_1' && !idx.partialFilterExpression
    );

    if (oldSlotIndex) {
      await Appointment.collection.dropIndex('slotId_1');
      console.log('[MongoDB] Dropped legacy non-partial slotId_1 index.');
    }

    await Appointment.syncIndexes();
  } catch (err) {
    console.warn('[MongoDB] Index sync warning:', err.message);
  }
};

const connectDB = async () => {
  try {
    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Connection lost. Waiting to reconnect...');
    });
    mongoose.connection.on('error', (err) => {
      console.error(`[MongoDB] Runtime connection error: ${err.message}`);
    });

    const conn = await mongoose.connect(
      process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mediqueue',
      {
        autoIndex: true,
      }
    );
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
    await ensureAppointmentPartialIndex();
    const { ensureDemoAccounts } = require('../utils/ensureDemoAccounts');
    await ensureDemoAccounts();
  } catch (error) {
    console.error(`[MongoDB] Connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
