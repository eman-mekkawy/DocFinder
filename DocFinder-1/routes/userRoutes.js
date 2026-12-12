const express = require('express');
const router = express.Router();
const User = require('../models/users/User');
const { findAppointmentsByDoctorAndPatient } = require('../repositories/appointmentRepository');
const { findApprovedDoctorByNumericId } = require('../repositories/doctorRepository');
const { findClinicById } = require('../repositories/clinicRepository');
const {
  createReview,
  deleteReviewById,
  findReviewByDoctorAndPatient,
  findReviewByClinicAndPatient,
} = require('../repositories/reviewRepository');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/me', protect, async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const userObj = user.toObject ? user.toObject() : { ...user };
    delete userObj.password;
    return res.status(200).json({
      user: userObj,
      reviews: Array.isArray(userObj.submittedReviews) ? userObj.submittedReviews : [],
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

async function submitReview(req, res) {
  try {
    const { doctorId, clinicId, doctorName, clinicName, rating, text } = req.body;
    if (
      (doctorId == null && clinicId == null) ||
      rating == null ||
      rating < 1 ||
      rating > 5 ||
      !text ||
      text.trim().length < 5
    ) {
      return res.status(400).json({
        error: 'Valid doctorId or clinicId, rating (1-5), and text (min 5 chars) are required',
      });
    }

    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    let isDoctorReview = false;
    let entityId = null;
    let entityName = '';
    let entityModelName = 'Doctor';
    let appointmentsFunc;
    let reviewRepoFunc;
    let updateEntityFunc;

    if (doctorId != null) {
      isDoctorReview = true;
      entityId = Number(doctorId);
      entityName = doctorName || '';
      const doctor = await findApprovedDoctorByNumericId(entityId);
      if (!doctor) {
        return res.status(404).json({ error: 'Doctor not found' });
      }

      appointmentsFunc = findAppointmentsByDoctorAndPatient;
      reviewRepoFunc = findReviewByDoctorAndPatient;
      updateEntityFunc = async (entityId) => {
        return Doctor.findOneAndUpdate(
          { id: entityId },
          {
            $inc: { reviews: 1 },
            $set: {
              rating:
                (await Doctor.findOne({ id: entityId })).rating *
                  (await Doctor.findOne({ id: entityId })).reviews +
                  Number(rating) /
                  ((await Doctor.findOne({ id: entityId })).reviews + 1),
            },
          },
          { new: true, runValidators: true }
        );
      };
    } else if (clinicId != null) {
      isDoctorReview = false;
      entityId = Number(clinicId);
      entityName = clinicName || '';
      const clinic = await findClinicById(entityId);
      if (!clinic) {
        return res.status(404).json({ error: 'Clinic not found' });
      }
      const appointments = await findAppointmentsByDoctorAndPatient(
        user._id,
        null
      );
      reviewRepoFunc = findReviewByClinicAndPatient;
      updateEntityFunc = async (entityId) => {
        return Clinic.findOneAndUpdate(
          { id: entityId },
          {
            $inc: { reviews: 1 },
            $set: {
              rating:
                (await Clinic.findOne({ id: entityId })).rating *
                  (await Clinic.findOne({ id: entityId })).reviews +
                  Number(rating) /
                  ((await Clinic.findOne({ id: entityId })).reviews + 1),
            },
          },
          { new: true, runValidators: true }
        );
      };
    } else {
      return res.status(400).json({ error: 'Either doctorId or clinicId is required' });
    }
    const existingReview = await reviewRepoFunc(entityId, user._id);
    if (existingReview) {
      return res.status(409).json({
        error: 'You have already submitted a review for this ' + (isDoctorReview ? 'doctor' : 'clinic'),
      });
    }
    if (isDoctorReview) {
      const appointments = await findAppointmentsByDoctorAndPatient(
        user._id,
        entityId
      );
      const hasCompleted = appointments.some(
        (apt) => apt.status === 'completed' && String(apt.doctorId) === String(entityId)
      );
      if (!hasCompleted) {
        return res.status(403).json({
          error: 'You can only review ' + (isDoctorReview ? 'doctors' : 'clinics') +
            ' after a completed appointment',
        });
      }
    } else {
      const patientAppointments = await findAppointmentsByDoctorAndPatient(user._id, null);
      const hasCompleted = patientAppointments.some(
        (apt) =>
          apt.status === 'completed' &&
          (apt.clinic === entityName || apt.clinic === String(entityId))
      );
      if (!hasCompleted) {
        return res.status(403).json({
          error: 'You can only review clinics after a completed appointment at that clinic',
        });
      }
    }

    const dateISO = new Date().toISOString();
    const reviewRecord = {
      [isDoctorReview ? 'doctorId' : 'clinicId']: entityId,
      [isDoctorReview ? 'doctorName' : 'clinicName']: entityName,
      patientId: user._id,
      patientName: user.name || 'Patient',
      patientAvatar: user.avatar || '',
      rating: Number(rating),
      text: text.trim(),
      dateISO,
    };

    let createdReview;
    try {
      createdReview = await createReview(reviewRecord);
    } catch (err) {
      if (err && err.code === 11000) {
        return res.status(409).json({
          error: 'You have already submitted a review for this ' + (isDoctorReview ? 'doctor' : 'clinic'),
        });
      }
      throw err;
    }

    const updatedEntity = await updateEntityFunc(entityId);
    const updateData = {
      $push: {
        submittedReviews: {
          [isDoctorReview ? 'doctorId' : 'clinicId']: entityId,
          [isDoctorReview ? 'doctorName' : 'clinicName']: entityName,
          rating: Number(rating),
          text: text.trim(),
          dateISO,
        },
      },
    };

    const updatedUser = await User.findByIdAndUpdate(user._id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedUser) {
      await deleteReviewById(createdReview._id);
      return res.status(404).json({ error: 'User not found after update' });
    }

    return res.status(201).json({
      message: 'Review submitted successfully',
      review: createdReview,
      submittedReviews: updatedUser.submittedReviews,
      entity: {
        rating: updatedEntity.rating,
        reviews: updatedEntity.reviews,
      },
    });
  } catch (err) {
    console.error('Review submission error:', err);
    return res.status(500).json({ error: 'Failed to submit review' });
  }
}

router.post('/', protect, authorizeRoles('patient'), submitReview);
router.post('/me', protect, authorizeRoles('patient'), submitReview);

router.post('/:patientId/favorites/doctors', protect, authorizeRoles('patient'), async (req, res) => {
  res.json({ message: 'Favorite doctor endpoint' });
});

module.exports = router;