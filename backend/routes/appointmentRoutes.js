const express = require('express');
const router = express.Router();
const {
  bookAppointment,
  getMyAppointments,
  getAppointmentById,
  updateAppointmentStatus,
  cancelAppointment,
} = require('../controllers/appointmentController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.post('/', protect, bookAppointment);
router.get('/my', protect, getMyAppointments);
router.get('/:id', protect, getAppointmentById);
router.patch('/:id/status', protect, authorize('receptionist', 'doctor', 'admin'), updateAppointmentStatus);
router.delete('/:id', protect, cancelAppointment);

module.exports = router;
