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

// Any admin can load the overview; revenue is filtered by permission in the
// controller. Team management is restricted to `manage_admins`.
router.get('/dashboard-stats', getDashboardStats);

router.get('/team', requirePermission('manage_admins'), getTeam);
router.post('/team', requirePermission('manage_admins'), createAdmin);
router.patch('/team/:id', requirePermission('manage_admins'), updateAdmin);
router.delete('/team/:id', requirePermission('manage_admins'), deleteAdmin);

// Clinic approvals. Super admins (and sub-admins with manage_clinics) review
// submitted clinic profiles before they become visible to patients and doctors.
router.get('/clinics', requirePermission('manage_clinics'), getAdminClinics);
router.get('/clinics/pending', requirePermission('manage_clinics'), getPendingClinics);
router.patch('/clinics/:id/approve', requirePermission('manage_clinics'), approveClinic);
router.patch('/clinics/:id/reject', requirePermission('manage_clinics'), rejectClinic);

// Patients directory. All admins can view and manage patient records.
router.get('/patients', getPatients);
router.post('/patients', createPatient);
router.get('/patients/:id', getPatientById);
router.delete('/patients/:id', deletePatient);

// Appointment administration is tied to the existing manage_appointments
// permission so sub-admins without it cannot read or mutate the queue.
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
