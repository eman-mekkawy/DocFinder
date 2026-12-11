const express = require('express');
const router = express.Router();
const {
  getDoctors,
  getPendingDoctors,
  getDoctorById,
  getSpecialties,
  approveDoctor,
  createNewDoctor,
  updateDoctorProfile,
  deleteDoctor,
} = require('../controllers/doctorController');
const {
  protect,
  optionalProtect,
  authorizeRoles,
  requirePermission,
} = require('../middleware/authMiddleware');

router.get('/', getDoctors);
router.get('/specialties', getSpecialties);
router.get(
  '/pending',
  protect,
  authorizeRoles('admin'),
  requirePermission('manage_doctors'),
  getPendingDoctors
);
router.get('/:id', optionalProtect, getDoctorById);
router.patch(
  '/:id/approve',
  protect,
  authorizeRoles('admin'),
  requirePermission('manage_doctors'),
  approveDoctor
);
router.patch(
  '/:id',
  protect,
  authorizeRoles('doctor', 'admin'),
  updateDoctorProfile
);

// Admin doctor directory mutations. Both are gated by `manage_doctors` so a
// sub-admin without that permission cannot create or remove profiles.
router.post(
  '/',
  protect,
  authorizeRoles('admin'),
  requirePermission('manage_doctors'),
  createNewDoctor
);
router.delete(
  '/:id',
  protect,
  authorizeRoles('admin'),
  requirePermission('manage_doctors'),
  deleteDoctor
);

module.exports = router;