const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['patient', 'doctor', 'clinic_manager', 'admin'],
      default: 'patient',
    },
    phone: {
      type: String,
      default: '',
    },
    avatar: {
      type: String,
      default: '/photos/default-avatar.png',
    },
    clinicName: {
      type: String,
      default: '',
    },
    preferredClinic: {
      type: String,
      default: '',
    },
    healthPreferences: {
      allergies: { type: String, default: '', trim: true },
      preferredSpecialty: { type: String, default: '', trim: true },
      bloodType: { type: String, default: '', trim: true },
      chronicConditions: { type: String, default: '', trim: true },
    },
    specialty: {
      type: String,
      default: '',
    },
    profileId: {
      type: Number,
      default: null,
    },
    isSuperAdmin: {
      type: Boolean,
      default: false,
    },
    permissions: {
      type: [String],
      default: [],
    },
    submittedReviews: {
      type: [
        {
          doctorId: Number,
          doctorName: String,
          rating: Number,
          text: { type: String, trim: true },
          dateISO: { type: String, default: Date.now },
        },
      ],
      default: [],
    },
    favorites: {
      type: [
        {
          doctorId: Number,
          doctorName: String,
        },
      ],
      default: [],
    },
    savedClinics: {
      type: [
        {
          clinicId: Number,
          clinicName: String,
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);