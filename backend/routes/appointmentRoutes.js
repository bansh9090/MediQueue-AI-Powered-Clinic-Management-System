const express = require('express');
const router = express.Router();
const {
  bookAppointment,
  getMyAppointments,
  getAppointmentById,
  updateAppointmentStatus,
  cancelAppointment,
} = require('../controllers/appointmentController');
const { protect, authorize, requireApprovedDoctor } = require('../middleware/authMiddleware');

router.post('/', protect, requireApprovedDoctor, bookAppointment);
router.get('/my', protect, requireApprovedDoctor, getMyAppointments);
router.get('/:id', protect, requireApprovedDoctor, getAppointmentById);
router.patch('/:id/status', protect, authorize('receptionist', 'doctor', 'admin'), updateAppointmentStatus);
router.delete('/:id', protect, requireApprovedDoctor, cancelAppointment);

module.exports = router;
