const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    doctorId: {
      type: Number,
      required: false,
      index: true,
    },
    clinicId: {
      type: Number,
      required: false,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    patientName: {
      type: String,
      default: 'Patient',
      trim: true,
    },
    patientAvatar: {
      type: String,
      default: '',
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    dateISO: {
      type: String,
      default: () => new Date().toISOString(),
    },
  },
  { timestamps: true }
);

// Ensure either doctorId or clinicId is present, but not both
reviewSchema.pre('save', function (next) {
  const hasDoctor = this.doctorId != null;
  const hasClinic = this.clinicId != null;
  if (!hasDoctor && !hasClinic) {
    return next(new Error('Either doctorId or clinicId must be provided'));
  }
  if (hasDoctor && hasClinic) {
    return next(new Error('Only one of doctorId or clinicId should be provided'));
  }
  next();
});

reviewSchema.index({ doctorId: 1, patientId: 1 }, { partialFilterExpression: { doctorId: { $type: 'number' } } });
reviewSchema.index({ clinicId: 1, patientId: 1 }, { partialFilterExpression: { clinicId: { $type: 'number' } } });

module.exports = mongoose.model('Review', reviewSchema);
