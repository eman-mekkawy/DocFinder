const { findDoctorById } = require('../repositories/doctorRepository');
const { findReviewsForDoctor } = require('../repositories/reviewRepository');

async function getDoctorReviews(req, res) {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid doctor id' });
    }

    const doctor = await findDoctorById(id);
    if (!doctor || doctor.approved !== true) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    const reviews = await findReviewsForDoctor(id);
    return res.status(200).json({
      doctorId: id,
      count: reviews.length,
      reviews,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load doctor reviews' });
  }
}

module.exports = { getDoctorReviews };
