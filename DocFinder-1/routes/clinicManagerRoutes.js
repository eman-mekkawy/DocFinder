const express = require('express');
const router = express.Router();
const {
  getMyClinic,
  updateMyClinic,
  listMyDoctors,
  updateDoctorShift,
  affiliateDoctorToClinic,
  getClinicAppointments,
  updateClinicAppointmentStatus,
  createWalkInAppointment,
  getClinicOverview,
} = require('../controllers/clinicManagerController');
const {
  protect,
  authorizeRoles,
} = require('../middleware/authMiddleware');

router.use(protect, authorizeRoles('clinic_manager'));

router.get('/clinic', getMyClinic);
router.patch('/clinic', updateMyClinic);

router.get('/overview', getClinicOverview);

router.get('/doctors', listMyDoctors);
router.patch('/doctors/:id/shift', updateDoctorShift);

router.get('/appointments', getClinicAppointments);
router.patch('/appointments/:id/status', updateClinicAppointmentStatus);

router.post('/walk-ins', createWalkInAppointment);

router.patch('/doctors/:id/affiliate', affiliateDoctorToClinic);

module.exports = router;
