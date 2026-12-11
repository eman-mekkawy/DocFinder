const mongoose = require('mongoose');

const clinicSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: { type: String, required: true },
    location: { type: String, required: true },
    area: { type: String, default: '' },
    address: { type: String, required: true },
    phone: { type: String, required: true },
    workingHours: { type: String, required: true },
    workingDays: {
      type: [String],
      enum: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      default: () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    },
    opensAt: { type: String, default: '' },
    closesAt: { type: String, default: '' },
    fromDay: { type: String, default: '' },
    toDay: { type: String, default: '' },
    approved: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    closedDates: { type: [String], default: [] },
    rating: { type: Number, default: 0 },
    reviews: { type: Number, default: 0 },
    color: { type: String, default: 'blue' },
    mapUrl: { type: String, default: '' },
    image: { type: String, default: '/photos/default-clinic.png' },
    proof: { type: String, default: '', select: false },
  },
  { timestamps: true }
);

// Numeric `id` is the public identifier. Legacy documents from older versions
// may not have one, so the unique indexes are partial and ignore those rows.
clinicSchema.index(
  { id: 1 },
  { unique: true, partialFilterExpression: { id: { $type: 'number' } } }
);

// One profile per registered user. Seeded/legacy clinics keep `userId` null and
// are excluded by the partial filter.
clinicSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: 'objectId' } } }
);

module.exports = mongoose.model('Clinic', clinicSchema);
