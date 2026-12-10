const express = require('express');
const router = express.Router();
const {
  summarizeNotes,
  createMedicalNote,
  approveMedicalNote,
  getNotesByAppointment,
} = require('../controllers/medicalNoteController');
const { protect, authorize, requireApprovedDoctor } = require('../middleware/authMiddleware');

router.post('/summarize', protect, authorize('doctor', 'admin'), summarizeNotes);
router.post('/', protect, authorize('doctor', 'admin'), createMedicalNote);
router.patch('/:id/approve', protect, authorize('doctor', 'admin'), approveMedicalNote);
router.get('/appointment/:appointmentId', protect, requireApprovedDoctor, getNotesByAppointment);

module.exports = router;
