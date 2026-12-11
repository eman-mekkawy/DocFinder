const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    patientEmail: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
      index: true,
    },
    doctorId: { type: Number, required: true },
    doctorName: { type: String, required: true },
    specialty: { type: String, required: true },
    clinic: { type: String, required: true },
    clinicId: { type: Number, default: null },
    patientName: { type: String, required: true, trim: true },
    patientPhone: { type: String, default: '', trim: true },
    date: { type: String, required: true },
    timeSlot: { type: String, required: true },
    // Unique key while the appointment is active. It is cleared on cancel so
    // the slot becomes bookable again.
    slotKey: { type: String, default: null },
    queueNumber: { type: Number, required: true, default: 1 },
    estimatedWaitMinutes: { type: Number, required: true, default: 0 },
    reason: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    diagnosis: { type: String, default: '', trim: true },
    medications: { type: String, default: '', trim: true },
    advice: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'checked_in',
        'in_consultation',
        'completed',
        'cancelled',
        'rescheduled',
      ],
      default: 'confirmed',
    },
  },
  { timestamps: true }
);

// Guarantees a single active booking per doctor, date and time slot even when
// two requests arrive at the same time.
appointmentSchema.index(
  { slotKey: 1 },
  { unique: true, partialFilterExpression: { slotKey: { $type: 'string' } } }
);

// Public numeric identifier. Legacy documents without one are ignored so the
// index can still be built on databases seeded by older versions.
appointmentSchema.index(
  { id: 1 },
  { unique: true, partialFilterExpression: { id: { $type: 'number' } } }
);

module.exports = mongoose.model('Appointment', appointmentSchema);
