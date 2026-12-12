const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getTeam,
  createAdmin,
  updateAdmin,
  deleteAdmin,
  getPatients,
  getPatientById,
  createPatient,
  deletePatient,
} = require('../controllers/adminController');
const {
  getAppointments,
  createAdminAppointment,
  updateAppointmentStatus,
  deleteAppointment,
} = require('../controllers/appointmentController');
const {
  getAdminClinics,
  getPendingClinics,
  approveClinic,
  rejectClinic,
} = require('../controllers/clinicController');
const {
  protect,
  authorizeRoles,
  requirePermission,
} = require('../middleware/authMiddleware');
router.use(protect, authorizeRoles('admin'));
router.get('/dashboard-stats', getDashboardStats);
router.get('/team', requirePermission('manage_admins'), getTeam);
router.post('/team', requirePermission('manage_admins'), createAdmin);
router.patch('/team/:id', requirePermission('manage_admins'), updateAdmin);
router.delete('/team/:id', requirePermission('manage_admins'), deleteAdmin);
router.get('/clinics', requirePermission('manage_clinics'), getAdminClinics);
router.get('/clinics/pending', requirePermission('manage_clinics'), getPendingClinics);
router.patch('/clinics/:id/approve', requirePermission('manage_clinics'), approveClinic);
router.patch('/clinics/:id/reject', requirePermission('manage_clinics'), rejectClinic);

router.get('/patients', getPatients);
router.post('/patients', createPatient);
router.get('/patients/:id', getPatientById);
router.delete('/patients/:id', deletePatient);
router.get('/appointments', requirePermission('manage_appointments'), getAppointments);
router.post('/appointments', requirePermission('manage_appointments'), createAdminAppointment);
router.patch(
  '/appointments/:id/status',
  requirePermission('manage_appointments'),
  updateAppointmentStatus
);
router.delete(
  '/appointments/:id',
  requirePermission('manage_appointments'),
  deleteAppointment
);

module.exports = router;
