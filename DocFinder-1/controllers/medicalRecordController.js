const {
  findAllMedicalRecords,
  createMedicalRecord,
} = require('../repositories/medicalRecordRepository');

async function getMedicalRecords(req, res) {
  try {
    const records = await findAllMedicalRecords();
    return res.status(200).json({ records });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load medical records' });
  }
}

async function addMedicalRecord(req, res) {
  try {
    const {
      patientName,
      doctorName,
      specialty,
      clinic,
      date,
      diagnosis,
      prescription,
      notes,
    } = req.body;

    if (!patientName || !doctorName || !diagnosis) {
      return res.status(400).json({
        error: 'patientName, doctorName, and diagnosis are required',
      });
    }

    const record = await createMedicalRecord({
      patientName: String(patientName).trim(),
      doctorName: String(doctorName).trim(),
      specialty: specialty || 'General',
      clinic: clinic || '',
      date: date || new Date().toISOString().slice(0, 10),
      diagnosis: String(diagnosis).trim(),
      prescription: prescription || '',
      notes: notes || '',
    });

    return res.status(201).json({
      message: 'Medical record created successfully',
      record,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create medical record' });
  }
}

module.exports = {
  getMedicalRecords,
  fetchMedicalRecords: getMedicalRecords,
  addMedicalRecord,
};