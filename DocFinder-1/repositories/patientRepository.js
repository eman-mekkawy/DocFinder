const User = require('../models/users/User');
const Appointment = require('../models/appointment/Appointment');

async function findPatients() {
  return User.find({ role: 'patient' }).sort({ createdAt: -1 }).lean();
}

async function findPatientById(id) {
  if (!id) return null;
  return User.findOne({ _id: id, role: 'patient' }).lean();
}

function mostFrequentClinic(clinics) {
  const counts = new Map();
  (clinics || []).forEach((value) => {
    const name = String(value || '').trim();
    if (!name) return;
    counts.set(name, (counts.get(name) || 0) + 1);
  });

  let best = '';
  let bestCount = 0;
  counts.forEach((count, name) => {
    if (count > bestCount) {
      best = name;
      bestCount = count;
    }
  });
  return best;
}

/**
 * Builds appointment summaries keyed by patient user id and email so the
 * directory can show booking counts without one query per patient.
 */
async function getBookingSummaries() {
  const rows = await Appointment.aggregate([
    {
      $group: {
        _id: { patientId: '$patientId', patientEmail: '$patientEmail' },
        count: { $sum: 1 },
        clinics: { $push: '$clinic' },
      },
    },
  ]);

  const byId = new Map();
  const byEmail = new Map();

  rows.forEach((row) => {
    const summary = {
      count: Number(row.count) || 0,
      preferredClinic: mostFrequentClinic(row.clinics),
    };

    const patientId = row._id && row._id.patientId;
    if (patientId) byId.set(String(patientId), summary);

    const email = String((row._id && row._id.patientEmail) || '')
      .trim()
      .toLowerCase();
    if (email) byEmail.set(email, summary);
  });

  return { byId, byEmail };
}

async function deletePatientAppointments(userId, email) {
  const clauses = [];
  if (userId) clauses.push({ patientId: userId });
  if (email) clauses.push({ patientEmail: String(email).trim().toLowerCase() });
  if (!clauses.length) return { deletedCount: 0 };
  return Appointment.deleteMany({ $or: clauses });
}

module.exports = {
  findPatients,
  findPatientById,
  getBookingSummaries,
  deletePatientAppointments,
};
