const express = require('express');
const router = express.Router();
const { getClinics, getClinicById, createClinic, deleteClinic } = require('../controllers/clinicController');
const { protect, optionalProtect, authorizeRoles } = require('../middleware/authMiddleware');
const Review = require('../models/review/Review');

router.get('/', getClinics);

router.get('/:id', optionalProtect, getClinicById);

router.get('/:clinicId/reviews', optionalProtect, async (req, res) => {
  try {
    const clinicId = Number(req.params.clinicId);
    if (Number.isNaN(clinicId)) {
      return res.status(400).json({ error: 'Invalid clinic id' });
    }

    const allReviews = await Review.find({ clinicId })
      .sort({ dateISO: -1 })
      .lean();

    const rating = allReviews.length > 0
      ? allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length
      : 0;

    return res.status(200).json({
      reviews: allReviews,
      reviewsCount: allReviews.length,
      averageRating: rating,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load clinic reviews' });
  }
});

router.post('/', protect, authorizeRoles('admin', 'clinic_manager'), createClinic);
router.delete('/:id', protect, authorizeRoles('admin', 'clinic_manager'), deleteClinic);

module.exports = router;