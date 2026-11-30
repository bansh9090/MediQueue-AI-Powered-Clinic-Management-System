const express = require('express');
const router = express.Router();
const { getAllDoctors, getDoctorById, updateDoctorProfile } = require('../controllers/doctorController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/', getAllDoctors);
router.get('/:id', getDoctorById);
router.patch('/:id', protect, authorize('doctor', 'admin'), updateDoctorProfile);

module.exports = router;
