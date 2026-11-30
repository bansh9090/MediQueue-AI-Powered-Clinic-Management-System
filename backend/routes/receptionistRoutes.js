const express = require('express');
const router = express.Router();
const { getLiveQueue, getAllStaffAppointments } = require('../controllers/receptionistController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/queue', protect, authorize('receptionist', 'doctor', 'admin'), getLiveQueue);
router.get('/appointments', protect, authorize('receptionist', 'admin'), getAllStaffAppointments);

module.exports = router;
