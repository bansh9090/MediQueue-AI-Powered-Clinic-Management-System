const express = require('express');
const router = express.Router();
const { getSlotsByDoctor, generateSlots, deleteAvailableSlot } = require('../controllers/slotController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/:doctorId', getSlotsByDoctor);
router.post('/', protect, authorize('doctor', 'receptionist', 'admin'), generateSlots);
router.delete('/:slotId', protect, authorize('doctor', 'receptionist', 'admin'), deleteAvailableSlot);

module.exports = router;
