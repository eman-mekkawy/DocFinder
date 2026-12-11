const mongoose = require('mongoose');

const medicalRecordSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    patientName: { type: String, required: true, trim: true },
    doctorName: { type: String, required: true, trim: true },
    clinic: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    diagnosis: { type: String, required: true },
    prescription: { type: String, required: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MedicalRecord', medicalRecordSchema);