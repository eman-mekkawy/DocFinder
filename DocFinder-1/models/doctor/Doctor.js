const mongoose = require('mongoose');

const doctorScheduleSchema = new mongoose.Schema(
  {
    // Three-letter day keys: Sat, Sun, Mon, Tue, Wed, Thu, Fri.
    workingDays: {
      type: [String],
      default: () => ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
    },
    // Daily working window stored as 24-hour `HH:mm`.
    startTime: { type: String, default: '09:00' },
    endTime: { type: String, default: '17:00' },
    // Length of one consultation in minutes.
    consultationDuration: { type: Number, default: 30, min: 5 },
  },
  { _id: false }
);

const doctorSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: { type: String, required: true },
    specialty: { type: String, required: true },
    title: { type: String, default: '' },
    gender: { type: String, default: '' },
    location: { type: String, required: true },
    area: { type: String, default: '' },
    clinic: { type: String, required: true },
    clinicId: { type: Number, default: null },
    consultationFee: { type: Number, required: true },
    rating: { type: Number, default: 4.8 },
    reviews: { type: Number, default: 0 },
    experienceYears: { type: Number, default: 8 },
    // Kept for backwards compatibility with older clients; it mirrors
    // schedule.consultationDuration.
    duration: { type: Number, default: 30 },
    schedule: {
      type: doctorScheduleSchema,
      default: () => ({
        workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
        startTime: '09:00',
        endTime: '17:00',
        consultationDuration: 30,
      }),
    },
    tags: { type: [String], default: [] },
    languages: { type: [String], default: [] },
    about: { type: String, default: '' },
    availableSlots: {
      type: [String],
      default: ['10:00 AM', '12:00 PM', '05:00 PM', '07:00 PM'],
    },
    avatar: { type: String, default: '/photos/default-doctor.png' },
    proof: { type: String, default: '', select: false },
    approved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Numeric `id` is the public identifier. Legacy documents from older versions
// may not have one, so the unique indexes are partial and ignore those rows.
doctorSchema.index(
  { id: 1 },
  { unique: true, partialFilterExpression: { id: { $type: 'number' } } }
);

// One profile per registered user. Seeded/legacy doctors keep `userId` null and
// are excluded by the partial filter.
doctorSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: 'objectId' } } }
);

module.exports = mongoose.model('Doctor', doctorSchema);