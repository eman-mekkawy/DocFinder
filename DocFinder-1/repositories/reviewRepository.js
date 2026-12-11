const Review = require('../models/review/Review');

async function findReviewsForDoctor(doctorId) {
  if (doctorId == null) return [];
  return Review.find({ doctorId: Number(doctorId) })
    .sort({ dateISO: -1, _id: -1 })
    .lean();
}

async function findReviewByDoctorAndPatient(doctorId, patientId) {
  if (doctorId == null || patientId == null) return null;
  return Review.findOne({
    doctorId: Number(doctorId),
    patientId,
  }).lean();
}

async function findReviewByClinicAndPatient(clinicId, patientId) {
  if (clinicId == null || patientId == null) return null;
  return Review.findOne({
    clinicId: Number(clinicId),
    patientId,
  }).lean();
}

async function createReview(data) {
  const review = await Review.create(data);
  return review.toObject ? review.toObject() : review;
}

async function deleteReviewById(reviewId) {
  return Review.findByIdAndDelete(reviewId).lean();
}

module.exports = {
  findReviewsForDoctor,
  findReviewByDoctorAndPatient,
  findReviewByClinicAndPatient,
  createReview,
  deleteReviewById,
};
