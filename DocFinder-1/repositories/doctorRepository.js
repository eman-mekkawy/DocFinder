const Doctor = require('../models/doctor/Doctor');

async function findApprovedDoctors(filters = {}) {
  const query = { approved: true };

  if (filters.specialty) {
    query.specialty = new RegExp(`^${filters.specialty}$`, 'i');
  }
  if (filters.location) {
    query.location = new RegExp(`^${filters.location}$`, 'i');
  }
  if (filters.clinic) {
    query.clinic = new RegExp(filters.clinic, 'i');
  }

  return Doctor.find(query).sort({ id: 1 }).lean();
}

async function findPendingDoctors() {
  // Admins need the uploaded verification proof; public doctor queries do not.
  return Doctor.find({ approved: false }).select('+proof').sort({ id: 1 }).lean();
}

async function findDoctorById(doctorId) {
  return Doctor.findOne({ id: Number(doctorId) }).lean();
}

async function findDoctorsByClinic(clinicId, clinicName) {
  if (clinicId != null) {
    return Doctor.find({ clinicId: Number(clinicId) }).sort({ id: 1 }).lean();
  }
  const clean = String(clinicName || '').trim();
  if (!clean) return [];
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Doctor.find({ clinic: new RegExp(`^${escaped}$`, 'i') }).sort({ id: 1 }).lean();
}

async function updateDoctorScheduleById(doctorId, schedule) {
  return Doctor.findOneAndUpdate(
    { id: Number(doctorId) },
    {
      $set: {
        schedule,
        duration: schedule.consultationDuration,
      },
    },
    { new: true, runValidators: true }
  ).lean();
}

async function updateDoctorProfileById(doctorId, updates) {
  return Doctor.findOneAndUpdate(
    { id: Number(doctorId) },
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();
}

async function findDoctorByUserId(userId) {
  if (!userId) return null;
  return Doctor.findOne({ userId }).lean();
}

async function findDistinctApprovedSpecialties() {
  return Doctor.distinct('specialty', { approved: true });
}

async function approveDoctorById(doctorId) {
  return Doctor.findOneAndUpdate(
    { id: Number(doctorId) },
    { approved: true },
    { new: true }
  ).lean();
}

async function countApprovedDoctorsBySpecialty(specialty) {
  if (!specialty) return 0;
  const escaped = String(specialty).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Doctor.countDocuments({
    approved: true,
    specialty: new RegExp(`^${escaped}$`, 'i'),
  });
}

async function findApprovedDoctorByNumericId(doctorId) {
  return Doctor.findOne({ id: Number(doctorId), approved: true }).lean();
}

async function approveDoctorByNumericId(doctorId) {
  return approveDoctorById(doctorId);
}

async function createDoctor(doctorData) {
  const lastDoctor = await Doctor.findOne({ id: { $type: 'number' } })
    .sort({ id: -1 })
    .lean();
  const nextId = lastDoctor && typeof lastDoctor.id === 'number' ? lastDoctor.id + 1 : 1;

  const doc = await Doctor.create({
    id: nextId,
    ...doctorData,
  });

  return doc.toObject ? doc.toObject() : doc;
}

async function deleteDoctorById(doctorId) {
  return Doctor.findOneAndDelete({ id: Number(doctorId) }).lean();
}

async function insertManyDoctors(doctors) {
  return Doctor.insertMany(doctors);
}

async function countDoctors() {
  return Doctor.countDocuments();
}

module.exports = {
  findApprovedDoctors,
  findPendingDoctors,
  findDoctorById,
  findDoctorsByClinic,
  updateDoctorScheduleById,
  updateDoctorProfileById,
  findDoctorByUserId,
  findDistinctApprovedSpecialties,
  approveDoctorById,
  countApprovedDoctorsBySpecialty,
  findApprovedDoctorByNumericId,
  approveDoctorByNumericId,
  createDoctor,
  deleteDoctorById,
  insertManyDoctors,
  countDoctors,
};