const express = require('express');
const router = express.Router();
const {
  register,
  applyDoctor,
  getMyApplicationStatus,
  login,
  getMe,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/apply-doctor', applyDoctor);
router.get('/application-status', protect, getMyApplicationStatus);
router.post('/login', login);
router.get('/me', protect, getMe);

module.exports = router;
