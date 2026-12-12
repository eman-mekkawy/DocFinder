const express = require('express');
const router = express.Router();
const {
  getAppointments,
  getAppointmentById,
  getAvailability,
  createNewAppointment,
  cancelAppointment,
  rescheduleAppointment,
  updateDoctorAppointmentStatus,
  updateAppointmentNotes,
} = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');
router.get('/availability', getAvailability);

router.use(protect);

router.get('/', getAppointments);
router.get('/:id', getAppointmentById);
router.post('/', createNewAppointment);
router.patch('/:id/cancel', cancelAppointment);
router.patch('/:id/reschedule', rescheduleAppointment);
router.patch('/:id/status', updateDoctorAppointmentStatus);
router.patch('/:id/notes', updateAppointmentNotes);

module.exports = router;
