const express = require('express');
const router = express.Router();
const { getSlotsByDoctor, generateSlots } = require('../controllers/slotController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/:doctorId', getSlotsByDoctor);
router.post('/', protect, authorize('doctor', 'receptionist', 'admin'), generateSlots);

module.exports = router;
