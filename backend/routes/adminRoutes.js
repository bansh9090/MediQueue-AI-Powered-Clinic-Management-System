const express = require('express');
const router = express.Router();
const {
  getAdminOverview,
  getDoctorApplications,
  approveDoctorApplication,
  rejectDoctorApplication,
  getReceptionists,
  createReceptionist,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect, authorize('admin'));

router.get('/overview', getAdminOverview);
router.get('/doctor-applications', getDoctorApplications);
router.patch('/doctor-applications/:id/approve', approveDoctorApplication);
router.patch('/doctor-applications/:id/reject', rejectDoctorApplication);
router.get('/receptionists', getReceptionists);
router.post('/receptionists', createReceptionist);

module.exports = router;
