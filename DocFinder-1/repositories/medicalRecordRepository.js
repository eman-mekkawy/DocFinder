const MedicalRecord = require('../models/medicalRecord/MedicalRecord');

async function getAllMedicalRecords() {
  return MedicalRecord.find().sort({ id: -1 }).lean();
}

async function insertManyMedicalRecords(records) {
  return MedicalRecord.insertMany(records);
}

async function countMedicalRecords() {
  return MedicalRecord.countDocuments();
}

module.exports = {
  getAllMedicalRecords,
  insertManyMedicalRecords,
  countMedicalRecords,
};