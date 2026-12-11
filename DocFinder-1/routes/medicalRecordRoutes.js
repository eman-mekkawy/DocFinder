const express = require('express');
const router = express.Router();
const {
  fetchMedicalRecords,
} = require('../controllers/medicalRecordController');

router.get('/', fetchMedicalRecords);

module.exports = router;