const express = require('express');
const router = express.Router();
const { getDoctorReviews } = require('../controllers/doctorReviewController');

router.get('/:id/reviews', getDoctorReviews);

module.exports = router;
