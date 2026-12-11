const Clinic = require('../models/clinic/Clinic');

function idFilter(id) {
  if (typeof id === 'number') return { id };
  const numeric = Number(id);
  if (!Number.isNaN(numeric) && String(numeric) === String(id)) return { id: numeric };
  return { _id: id };
}

async function getAllClinics() {
  return Clinic.find().sort({ id: 1 }).lean();
}

async function getApprovedClinics() {
  return Clinic.find({ approved: { $ne: false } }).sort({ id: 1 }).lean();
}

async function getAllClinicsWithProof() {
  return Clinic.find().select('+proof').sort({ id: 1 }).lean();
}

async function getPendingClinicsWithProof() {
  return Clinic.find({ approved: false }).select('+proof').sort({ id: 1 }).lean();
}

async function getClinicById(id) {
  if (typeof id === 'number') {
    return Clinic.findOne({ id }).lean();
  }
  return Clinic.findById(id).lean();
}

async function setClinicApproval(id, approved, status) {
  return Clinic.findOneAndUpdate(
    idFilter(id),
    { approved, status },
    { new: true }
  ).lean();
}

async function updateClinicById(id, updates) {
  return Clinic.findOneAndUpdate(
    idFilter(id),
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();
}

async function createClinic(clinicData) {
  const lastClinic = await Clinic.findOne({ id: { $type: 'number' } })
    .sort({ id: -1 })
    .lean();
  const nextId = lastClinic && typeof lastClinic.id === 'number' ? lastClinic.id + 1 : 1;

  const doc = await Clinic.create({
    id: nextId,
    ...clinicData,
  });

  return doc.toObject ? doc.toObject() : doc;
}

async function deleteClinicById(id) {
  if (typeof id === 'number') {
    return Clinic.findOneAndDelete({ id }).lean();
  }
  return Clinic.findByIdAndDelete(id).lean();
}

async function findClinicByUserId(userId) {
  if (!userId) return null;
  return Clinic.findOne({ userId }).lean();
}

async function findClinicByName(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Clinic.findOne({ name: new RegExp(`^${escaped}$`, 'i') }).lean();
}

async function insertManyClinics(clinics) {
  return Clinic.insertMany(clinics);
}

async function countClinics() {
  return Clinic.countDocuments();
}

module.exports = {
  getAllClinics,
  getApprovedClinics,
  getAllClinicsWithProof,
  getPendingClinicsWithProof,
  getClinicById,
  setClinicApproval,
  updateClinicById,
  createClinic,
  deleteClinicById,
  findClinicByUserId,
  findClinicByName,
  insertManyClinics,
  countClinics,
};