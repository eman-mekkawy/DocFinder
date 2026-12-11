const Appointment = require('../models/appointment/Appointment');

function buildSlotKey(doctorId, date, timeSlot) {
  return `${Number(doctorId)}|${date}|${String(timeSlot).trim()}`;
}

function patientScope(userId, email) {
  const clauses = [];
  if (userId) clauses.push({ patientId: userId });
  if (email) clauses.push({ patientEmail: String(email).toLowerCase() });
  return clauses.length ? { $or: clauses } : null;
}

async function getAllAppointments() {
  return Appointment.find().sort({ date: 1, timeSlot: 1, id: 1 }).lean();
}

async function findAppointmentsForPatient(userId, email) {
  const scope = patientScope(userId, email);
  if (!scope) return [];
  return Appointment.find(scope).sort({ date: 1, timeSlot: 1, id: 1 }).lean();
}

/**
 * Find appointments for a specific patient and doctor.
 */
async function findAppointmentsByDoctorAndPatient(userId, doctorId) {
  if (userId == null || doctorId == null) return [];
  return Appointment.find({
    patientId: userId,
    doctorId: Number(doctorId),
    status: 'completed',
  }).sort({ date: 1, timeSlot: 1, id: 1 }).lean();
}

async function findAppointmentsForDoctor(doctorId) {
  if (doctorId == null) return [];
  return Appointment.find({ doctorId: Number(doctorId) })
    .sort({ date: 1, timeSlot: 1, id: 1 })
    .lean();
}

async function findAppointmentsForClinic(clinicId, clinicName) {
  if (clinicId != null) {
    return Appointment.find({ clinicId: Number(clinicId) })
      .sort({ date: 1, timeSlot: 1, id: 1 })
      .lean();
  }
  if (clinicName) {
    const clean = String(clinicName).trim();
    if (!clean) return [];
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return Appointment.find({ clinic: new RegExp(`^${escaped}$`, 'i') })
      .sort({ date: 1, timeSlot: 1, id: 1 })
      .lean();
  }
  return [];
}

async function findAppointmentByNumericId(appointmentId) {
  return Appointment.findOne({ id: Number(appointmentId) }).lean();
}

async function findActiveSlotConflict(doctorId, date, timeSlot, excludeId = null) {
  const query = {
    doctorId: Number(doctorId),
    date,
    timeSlot,
    status: { $ne: 'cancelled' },
  };
  if (excludeId != null) {
    query.id = { $ne: Number(excludeId) };
  }
  return Appointment.findOne(query).lean();
}

async function countActiveAppointmentsForDay(doctorId, date, excludeId = null) {
  const query = {
    doctorId: Number(doctorId),
    date,
    status: { $ne: 'cancelled' },
  };
  if (excludeId != null) {
    query.id = { $ne: Number(excludeId) };
  }
  return Appointment.countDocuments(query);
}

const QUEUE_ACTIVE_STATUSES = [
  'pending',
  'confirmed',
  'checked_in',
  'in_consultation',
  'rescheduled',
];

async function findActiveAppointmentsForDoctorDate(doctorId, date) {
  return Appointment.find({
    doctorId: Number(doctorId),
    date,
    status: { $in: QUEUE_ACTIVE_STATUSES },
  }).lean();
}

async function updateQueueFields(appointmentId, fields) {
  return Appointment.updateOne(
    { id: Number(appointmentId) },
    { $set: fields }
  );
}

async function findBookedSlots(doctorId, date) {
  const rows = await Appointment.find({
    doctorId: Number(doctorId),
    date,
    status: { $ne: 'cancelled' },
  })
    .select('timeSlot')
    .lean();
  return rows.map((row) => row.timeSlot);
}

async function getLastAppointmentId() {
  const last = await Appointment.findOne({ id: { $type: 'number' } })
    .sort({ id: -1 })
    .lean();
  return last ? last.id : 0;
}

async function createAppointment(data) {
  try {
    return await Appointment.create(data);
  } catch (err) {
    // A different request may have taken the same numeric id in the meantime.
    if (err && err.code === 11000 && err.keyPattern && err.keyPattern.id) {
      const lastId = await getLastAppointmentId();
      return Appointment.create({ ...data, id: lastId + 1 });
    }
    throw err;
  }
}

async function cancelAppointmentByNumericId(appointmentId) {
  return Appointment.findOneAndUpdate(
    { id: Number(appointmentId), status: { $ne: 'cancelled' } },
    { status: 'cancelled', slotKey: null },
    { new: true }
  ).lean();
}

async function rescheduleAppointmentByNumericId(appointmentId, updates) {
  return Appointment.findOneAndUpdate(
    { id: Number(appointmentId), status: { $ne: 'cancelled' } },
    updates,
    { new: true, runValidators: true }
  ).lean();
}

/**
 * Updates an appointment regardless of its current status. Used by the admin
 * queue to re-confirm cancelled bookings and to toggle status explicitly.
 */
async function updateAppointmentByNumericId(appointmentId, updates) {
  return Appointment.findOneAndUpdate(
    { id: Number(appointmentId) },
    updates,
    { new: true, runValidators: true }
  ).lean();
}

async function deleteAppointmentByNumericId(appointmentId) {
  return Appointment.findOneAndDelete({ id: Number(appointmentId) }).lean();
}

async function deleteAppointmentsForDoctor(doctorId) {
  if (doctorId == null) return { deletedCount: 0 };
  return Appointment.deleteMany({ doctorId: Number(doctorId) });
}

async function insertManyAppointments(appointments) {
  return Appointment.insertMany(appointments);
}

async function countAppointments() {
  return Appointment.countDocuments();
}

module.exports = {
  buildSlotKey,
  getAllAppointments,
  findAppointmentsForPatient,
  findAppointmentsForDoctor,
  findAppointmentsForClinic,
  findAppointmentByNumericId,
  findActiveSlotConflict,
  countActiveAppointmentsForDay,
  findActiveAppointmentsForDoctorDate,
  updateQueueFields,
  findBookedSlots,
  getLastAppointmentId,
  createAppointment,
  cancelAppointmentByNumericId,
  rescheduleAppointmentByNumericId,
  updateAppointmentByNumericId,
  deleteAppointmentByNumericId,
  deleteAppointmentsForDoctor,
  insertManyAppointments,
  countAppointments,
  findAppointmentsByDoctorAndPatient,
};
