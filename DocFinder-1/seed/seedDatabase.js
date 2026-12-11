require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const Clinic = require('../models/clinic/Clinic');
const Doctor = require('../models/doctor/Doctor');
const Appointment = require('../models/appointment/Appointment');
const MedicalRecord = require('../models/medicalRecord/MedicalRecord');
const User = require('../models/users/User');
const { findUserByEmail, updateUserById } = require('../repositories/userRepository');
const { isWorkingDay } = require('../utils/schedule');
const { ADMIN_PERMISSIONS } = require('../utils/permissions');

// Demo accounts printed at the end of a seed run. The seed keeps these in sync
// so the published credentials always work, even on databases seeded before.
const demoUsers = [
  {
    name: 'System Admin',
    email: 'admin@docfinder.com',
    password: 'AdminPassword123',
    role: 'admin',
    phone: '01000000001',
    // The seeded account is the platform owner: it always bypasses granular
    // permissions, but the full set is stored so the team UI is populated.
    isSuperAdmin: true,
    permissions: ADMIN_PERMISSIONS,
  },
  {
    name: 'Al Noor Clinic Manager',
    email: 'manager@docfinder.com',
    password: 'ManagerPassword123',
    role: 'clinic_manager',
    phone: '01000000002',
    clinicName: 'Al Noor Medical Clinic',
  },
  {
    name: 'Dr. Kareem Adel',
    email: 'doctor@docfinder.com',
    password: 'DoctorPassword123',
    role: 'doctor',
    phone: '01000000004',
    clinicName: 'Dr. Kareem Private Clinic',
    specialty: 'Cardiology',
  },
  {
    name: 'Sara Mohamed',
    email: 'patient@docfinder.com',
    password: 'PatientPassword123',
    role: 'patient',
    phone: '01000000003',
  },
];

function isoDaysFromNow(offsetDays) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function slotKey(doctorId, date, timeSlot) {
  return `${Number(doctorId)}|${date}|${timeSlot}`;
}

const clinics = [
  {
    id: 1,
    name: 'Al Noor Medical Clinic',
    location: 'Cairo',
    area: 'Nasr City',
    address: 'Abbas El Akkad St., Nasr City, Cairo',
    phone: '01001234561',
    workingHours: 'Sat - Thu: 09:00 AM - 10:00 PM',
    rating: 4.9,
    reviews: 214,
    color: 'blue',
    image: '/photos/Clinic 1.jpeg',
    mapUrl: 'https://maps.google.com/?q=Al+Noor+Medical+Clinic+Nasr+City+Cairo',
  },
  {
    id: 2,
    name: 'Al Shifa Specialist Clinic',
    location: 'Giza',
    area: 'Dokki',
    address: 'Tahrir St., Dokki, Giza',
    phone: '01001234562',
    workingHours: 'Sat - Thu: 10:00 AM - 09:00 PM',
    rating: 4.8,
    reviews: 176,
    color: 'green',
    image: '/photos/Clinic 2.jpg',
    mapUrl: 'https://maps.google.com/?q=Al+Shifa+Specialist+Clinic+Dokki+Giza',
  },
  {
    id: 3,
    name: 'Al Hayat Medical Center',
    location: 'Cairo',
    area: 'Maadi',
    address: 'Road 9, Maadi, Cairo',
    phone: '01001234563',
    workingHours: 'Daily: 09:00 AM - 11:00 PM',
    rating: 4.7,
    reviews: 153,
    color: 'purple',
    image: '/photos/Clinic 3.jpeg',
    mapUrl: 'https://maps.google.com/?q=Al+Hayat+Medical+Center+Maadi+Cairo',
  },
  {
    id: 4,
    name: 'LifeCare Medical Center',
    location: 'Cairo',
    area: 'New Cairo',
    address: '90th St., Fifth Settlement, New Cairo',
    phone: '01001234564',
    workingHours: 'Sat - Thu: 08:00 AM - 10:00 PM',
    rating: 4.8,
    reviews: 132,
    color: 'red',
    image: '/photos/LifeCare Medical Center.png',
    mapUrl: 'https://maps.google.com/?q=LifeCare+Medical+Center+New+Cairo',
  },
];

// A different weekly schedule for each demo doctor so slot generation is
// visibly driven by the stored schedule instead of a hard-coded slot list.
const doctorSchedulePresets = [
  { workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'], startTime: '09:00', endTime: '17:00' },
  { workingDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'], startTime: '10:00', endTime: '20:00' },
  { workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed'], startTime: '08:00', endTime: '14:00' },
  { workingDays: ['Mon', 'Wed', 'Fri'], startTime: '12:00', endTime: '20:00' },
  { workingDays: ['Sat', 'Mon', 'Tue', 'Thu'], startTime: '09:00', endTime: '15:00' },
  { workingDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'], startTime: '11:00', endTime: '19:00' },
  { workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed'], startTime: '09:00', endTime: '13:00' },
  { workingDays: ['Sun', 'Mon', 'Wed', 'Thu'], startTime: '10:00', endTime: '18:00' },
  { workingDays: ['Sat', 'Sun', 'Tue', 'Wed'], startTime: '08:30', endTime: '14:30' },
  { workingDays: ['Mon', 'Tue', 'Thu', 'Fri'], startTime: '13:00', endTime: '21:00' },
  { workingDays: ['Sat', 'Sun', 'Mon', 'Tue'], startTime: '09:00', endTime: '15:00' },
  { workingDays: ['Sun', 'Wed', 'Fri'], startTime: '11:00', endTime: '17:00' },
];

const doctors = [
  {
    id: 1,
    name: 'Dr. Ahmed Hassan',
    specialty: 'Cardiology',
    title: 'Cardiologist',
    gender: 'male',
    location: 'Cairo',
    area: 'Nasr City',
    clinic: 'Al Noor Medical Clinic',
    clinicId: 1,
    consultationFee: 400,
    rating: 4.9,
    reviews: 214,
    experienceYears: 14,
    duration: 30,
    tags: ['Heart Checkup', 'Hypertension', 'ECG'],
    languages: ['Arabic', 'English'],
    about:
      'Consultant cardiologist with 14 years of experience in preventive cardiology, hypertension and heart rhythm assessment.',
    availableSlots: ['10:00 AM', '11:30 AM', '05:00 PM', '06:30 PM'],
    approved: true,
  },
  {
    id: 2,
    name: 'Dr. Mona Samir',
    specialty: 'Dermatology',
    title: 'Dermatologist',
    gender: 'female',
    location: 'Giza',
    area: 'Dokki',
    clinic: 'Al Shifa Specialist Clinic',
    clinicId: 2,
    consultationFee: 350,
    rating: 4.8,
    reviews: 168,
    experienceYears: 10,
    duration: 30,
    tags: ['Acne', 'Eczema', 'Skin Allergy'],
    languages: ['Arabic', 'English'],
    about:
      'Dermatologist focused on acne, eczema and cosmetic skin care with a gentle, evidence-based treatment approach.',
    availableSlots: ['12:00 PM', '02:00 PM', '06:00 PM', '08:00 PM'],
    approved: true,
  },
  {
    id: 3,
    name: 'Dr. Karim Adel',
    specialty: 'Pediatrics',
    title: 'Pediatrician',
    gender: 'male',
    location: 'Cairo',
    area: 'Maadi',
    clinic: 'Al Hayat Medical Center',
    clinicId: 3,
    consultationFee: 300,
    rating: 4.7,
    reviews: 142,
    experienceYears: 9,
    duration: 30,
    tags: ['Child Checkup', 'Vaccinations', 'Growth Tracking'],
    languages: ['Arabic', 'English'],
    about:
      'Pediatrician helping families with newborn care, vaccinations and routine child development checkups.',
    availableSlots: ['11:00 AM', '01:00 PM', '04:00 PM'],
    approved: true,
  },
  {
    id: 4,
    name: 'Dr. Salma Nabil',
    specialty: 'Orthopedics',
    title: 'Orthopedic Surgeon',
    gender: 'female',
    location: 'Cairo',
    area: 'Nasr City',
    clinic: 'Al Noor Medical Clinic',
    clinicId: 1,
    consultationFee: 450,
    rating: 4.9,
    reviews: 201,
    experienceYears: 12,
    duration: 30,
    tags: ['Knee Pain', 'Sports Injury', 'Back Pain'],
    languages: ['Arabic', 'English'],
    about:
      'Orthopedic surgeon treating joint pain, sports injuries and posture-related back problems for adults.',
    availableSlots: ['01:00 PM', '03:00 PM', '07:00 PM'],
    approved: true,
  },
  {
    id: 5,
    name: 'Dr. Tarek Mahmoud',
    specialty: 'Dentistry',
    title: 'Dentist',
    gender: 'male',
    location: 'Giza',
    area: 'Dokki',
    clinic: 'Al Shifa Specialist Clinic',
    clinicId: 2,
    consultationFee: 250,
    rating: 4.6,
    reviews: 96,
    experienceYears: 7,
    duration: 30,
    tags: ['Cleaning', 'Fillings', 'Whitening'],
    languages: ['Arabic', 'English'],
    about:
      'Dentist providing preventive dental care, fillings, cleaning and teeth whitening in a calm clinic setting.',
    availableSlots: ['10:30 AM', '12:30 PM', '05:30 PM'],
    approved: true,
  },
  {
    id: 6,
    name: 'Dr. Nourhan Youssef',
    specialty: 'Internal Medicine',
    title: 'Internal Medicine Specialist',
    gender: 'female',
    location: 'Cairo',
    area: 'Maadi',
    clinic: 'Al Hayat Medical Center',
    clinicId: 3,
    consultationFee: 320,
    rating: 4.8,
    reviews: 133,
    experienceYears: 11,
    duration: 30,
    tags: ['Diabetes', 'Fatigue', 'General Checkup'],
    languages: ['Arabic', 'English'],
    about:
      'Internal medicine specialist supporting patients with diabetes, fatigue and annual health screenings.',
    availableSlots: ['02:00 PM', '04:30 PM', '07:30 PM'],
    approved: true,
  },
  {
    id: 7,
    name: 'Dr. Youssef El-Sayed',
    specialty: 'Ophthalmology',
    title: 'Ophthalmologist',
    gender: 'male',
    location: 'Cairo',
    area: 'New Cairo',
    clinic: 'LifeCare Medical Center',
    clinicId: 4,
    consultationFee: 380,
    rating: 4.8,
    reviews: 121,
    experienceYears: 13,
    duration: 25,
    tags: ['Eye Exam', 'Dry Eyes', 'Vision Care'],
    languages: ['Arabic', 'English'],
    about:
      'Ophthalmologist offering comprehensive eye exams, dry eye treatment and long-term vision care.',
    availableSlots: ['09:30 AM', '11:30 AM', '03:30 PM'],
    approved: true,
  },
  {
    id: 8,
    name: 'Dr. Heba Mostafa',
    specialty: 'Gynecology',
    title: 'Gynecologist',
    gender: 'female',
    location: 'Cairo',
    area: 'Nasr City',
    clinic: 'Al Noor Medical Clinic',
    clinicId: 1,
    consultationFee: 420,
    rating: 4.9,
    reviews: 189,
    experienceYears: 15,
    duration: 30,
    tags: ['Pregnancy Care', 'Women Health', 'Ultrasound'],
    languages: ['Arabic', 'English'],
    about:
      'Gynecologist with a special interest in pregnancy care, women health screening and ultrasound follow-up.',
    availableSlots: ['10:00 AM', '12:00 PM', '05:00 PM'],
    approved: true,
  },
  {
    id: 9,
    name: 'Dr. Omar Fathy',
    specialty: 'ENT',
    title: 'ENT Specialist',
    gender: 'male',
    location: 'Giza',
    area: 'Dokki',
    clinic: 'Al Shifa Specialist Clinic',
    clinicId: 2,
    consultationFee: 300,
    rating: 4.7,
    reviews: 112,
    experienceYears: 8,
    duration: 25,
    tags: ['Sinusitis', 'Ear Pain', 'Tonsils'],
    languages: ['Arabic', 'English'],
    about:
      'ENT specialist treating sinusitis, ear infections and throat problems for children and adults.',
    availableSlots: ['11:00 AM', '02:00 PM', '06:00 PM'],
    approved: true,
  },
  {
    id: 10,
    name: 'Dr. Laila Ibrahim',
    specialty: 'Psychiatry',
    title: 'Psychiatrist',
    gender: 'female',
    location: 'Cairo',
    area: 'New Cairo',
    clinic: 'LifeCare Medical Center',
    clinicId: 4,
    consultationFee: 500,
    rating: 4.8,
    reviews: 87,
    experienceYears: 12,
    duration: 45,
    tags: ['Anxiety', 'Stress', 'Sleep Problems'],
    languages: ['Arabic', 'English'],
    about:
      'Psychiatrist offering a confidential space for anxiety, stress and sleep-related concerns.',
    availableSlots: ['01:00 PM', '04:00 PM', '07:00 PM'],
    approved: true,
  },
  {
    id: 11,
    name: 'Dr. Ahmed Kamal',
    specialty: 'Cardiology',
    title: 'Cardiologist',
    gender: 'male',
    location: 'Cairo',
    area: 'Maadi',
    clinic: 'Al Hayat Medical Center',
    clinicId: 3,
    consultationFee: 430,
    rating: 4.6,
    reviews: 74,
    experienceYears: 6,
    duration: 30,
    tags: ['Heart Checkup', 'Chest Pain'],
    languages: ['Arabic', 'English'],
    about:
      'Cardiologist with a focus on chest pain assessment and preventive heart health for young adults.',
    availableSlots: ['10:00 AM', '12:30 PM', '05:30 PM'],
    proof: 'seed-pending-license-11',
    approved: false,
  },
  {
    id: 12,
    name: 'Dr. Nada Sherif',
    specialty: 'Dermatology',
    title: 'Dermatologist',
    gender: 'female',
    location: 'Cairo',
    area: 'New Cairo',
    clinic: 'LifeCare Medical Center',
    clinicId: 4,
    consultationFee: 360,
    rating: 4.5,
    reviews: 58,
    experienceYears: 5,
    duration: 30,
    tags: ['Acne', 'Hair Loss', 'Skin Care'],
    languages: ['Arabic', 'English'],
    about:
      'Dermatologist helping patients with acne, hair loss and personalized skin care routines.',
    availableSlots: ['11:30 AM', '03:00 PM', '06:30 PM'],
    proof: 'seed-pending-license-12',
    approved: false,
  },
].map((doctor, index) => {
  const preset = doctorSchedulePresets[index % doctorSchedulePresets.length];
  const consultationDuration =
    Number(doctor.duration) >= 5 ? Number(doctor.duration) : 30;

  return {
    ...doctor,
    schedule: {
      ...preset,
      consultationDuration,
    },
  };
});

function workingDateForDoctor(doctorId, startOffset, direction = 1) {
  const doctor = doctors.find((entry) => entry.id === doctorId);
  if (!doctor || !doctor.schedule) return isoDaysFromNow(startOffset);

  for (let step = 0; step < 14; step += 1) {
    const candidate = isoDaysFromNow(startOffset + step * direction);
    if (isWorkingDay(doctor.schedule, candidate)) {
      return candidate;
    }
  }
  return isoDaysFromNow(startOffset);
}

const appointmentSeed = [
  {
    id: 1,
    doctorId: 1,
    date: workingDateForDoctor(1, 2, 1),
    timeSlot: '10:00 AM',
    queueNumber: 1,
    estimatedWaitMinutes: 0,
    status: 'confirmed',
    reason: 'Routine heart checkup',
  },
  {
    id: 2,
    doctorId: 1,
    date: workingDateForDoctor(1, 2, 1),
    timeSlot: '11:30 AM',
    queueNumber: 2,
    estimatedWaitMinutes: 30,
    status: 'confirmed',
    patientName: 'Omar Khaled',
    patientEmail: 'omar.khaled@example.com',
    reason: 'Blood pressure follow-up',
  },
  {
    id: 3,
    doctorId: 3,
    date: workingDateForDoctor(3, 5, 1),
    timeSlot: '01:00 PM',
    queueNumber: 1,
    estimatedWaitMinutes: 0,
    status: 'confirmed',
    reason: 'Child vaccination follow-up',
  },
  {
    id: 4,
    doctorId: 2,
    date: workingDateForDoctor(2, -6, -1),
    timeSlot: '12:00 PM',
    queueNumber: 1,
    estimatedWaitMinutes: 0,
    status: 'confirmed',
    reason: 'Skin allergy consultation',
  },
  {
    id: 5,
    doctorId: 4,
    date: workingDateForDoctor(4, 4, 1),
    timeSlot: '02:00 PM',
    queueNumber: 1,
    estimatedWaitMinutes: 0,
    status: 'cancelled',
    reason: 'Knee pain assessment',
  },
  {
    id: 6,
    doctorId: 3,
    date: workingDateForDoctor(3, 5, 1),
    timeSlot: '01:30 PM',
    queueNumber: 2,
    estimatedWaitMinutes: 30,
    status: 'confirmed',
    patientName: 'Sara Mohamed',
    patientEmail: 'sara.mohamed@example.com',
    reason: 'General pediatric checkup',
  },
];

const medicalRecords = [
  {
    id: 1,
    patientName: 'Sara Mohamed',
    doctorName: 'Dr. Ahmed Hassan',
    clinic: 'Al Noor Medical Clinic',
    date: isoDaysFromNow(-28),
    diagnosis: 'Mild Hypertension Checkup',
    prescription: 'Low-sodium diet + Daily blood pressure monitoring',
    notes: 'Follow-up visit after 4 weeks.',
  },
  {
    id: 2,
    patientName: 'Omar Khaled',
    doctorName: 'Dr. Mona Samir',
    clinic: 'Al Shifa Specialist Clinic',
    date: isoDaysFromNow(-20),
    diagnosis: 'Seasonal Skin Allergy',
    prescription: 'Moisturizing cream twice daily + Antihistamine tablets',
    notes: 'Avoid direct sun exposure between 12 PM and 3 PM.',
  },
];

async function upsertDemoUser(user) {
  const existing = await User.findOne({ email: user.email }).select('+password');

  if (!existing) {
    return User.create(user);
  }

  existing.name = user.name;
  existing.role = user.role;
  existing.phone = user.phone;
  if (user.clinicName != null) existing.clinicName = user.clinicName;
  if (user.specialty != null) existing.specialty = user.specialty;
  if (user.role === 'admin') {
    existing.isSuperAdmin = Boolean(user.isSuperAdmin);
    existing.permissions = Array.isArray(user.permissions)
      ? [...user.permissions]
      : [];
  }

  // Keep the documented demo password valid without re-hashing on every run.
  const passwordMatches =
    existing.password && (await bcrypt.compare(user.password, existing.password));
  if (!passwordMatches) {
    existing.password = user.password;
  }

  return existing.save();
}

async function upsertDemoUsers() {
  for (const user of demoUsers) {
    await upsertDemoUser(user);
  }
}

async function upsertClinic(clinic) {
  return Clinic.findOneAndUpdate(
    { id: clinic.id },
    { $set: { ...clinic, approved: true, status: 'approved' } },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();
}

async function upsertDoctor(doctor) {
  return Doctor.findOneAndUpdate(
    { id: doctor.id },
    { $set: doctor },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();
}

async function upsertMedicalRecord(record) {
  return MedicalRecord.findOneAndUpdate(
    { id: record.id },
    { $set: record },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();
}

async function linkDemoProfiles() {
  const doctorUser = await findUserByEmail('doctor@docfinder.com');
  if (doctorUser) {
    await updateUserById(doctorUser._id, {
      profileId: 3,
      specialty: 'Pediatrics',
      clinicName: 'Al Hayat Medical Center',
    });
  }

  const managerUser = await findUserByEmail('manager@docfinder.com');
  if (managerUser) {
    await updateUserById(managerUser._id, {
      profileId: 1,
      clinicName: 'Al Noor Medical Clinic',
    });
  }
}

async function repairProfileIndexes() {
  // Older builds created `doctors.userId_1` as globally unique, which prevents
  // seeding multiple demo doctors that all have a null userId. Rebuilding the
  // schema indexes applies the partial unique indexes defined on the models.
  try {
    await Doctor.syncIndexes();
    await Clinic.syncIndexes();
  } catch (err) {
    console.warn('Could not rebuild doctor/clinic indexes:', err.message);
  }
}

async function cleanupLegacyAppointments() {
  // Older builds stored appointments with ObjectId references and no numeric
  // `id`. They cannot be reached or managed by the current API, so drop them
  // before the current seed runs.
  const result = await Appointment.deleteMany({
    $or: [
      { id: { $exists: false } },
      { id: null },
      { id: { $not: { $type: 'number' } } },
    ],
  });
  if (result.deletedCount) {
    console.log(`Removed ${result.deletedCount} legacy appointment(s).`);
  }
}

async function repairAndSeedAppointments(patientUser) {
  await cleanupLegacyAppointments();

  await Appointment.updateMany(
    { status: 'cancelled' },
    { $set: { slotKey: null } }
  );

  // Remove stale active duplicates that would block the unique slot index.
  const duplicateSlots = await Appointment.aggregate([
    { $match: { status: { $ne: 'cancelled' }, slotKey: { $type: 'string' } } },
    { $group: { _id: '$slotKey', ids: { $push: '$id' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const group of duplicateSlots) {
    const keepId = [...group.ids].sort((a, b) => Number(a) - Number(b))[0];
    await Appointment.deleteMany({ slotKey: group._id, id: { $ne: keepId } });
  }

  try {
    await Appointment.syncIndexes();
  } catch (err) {
    console.warn('Could not rebuild appointment indexes:', err.message);
  }

  for (const item of appointmentSeed) {
    const doctor = doctors.find((entry) => entry.id === item.doctorId);
    const isCancelled = item.status === 'cancelled';
    const patientName = item.patientName || (patientUser && patientUser.name) || 'Demo Patient';
    const patientEmail = item.patientEmail || (patientUser && patientUser.email) || '';
    const ownsSample = !item.patientEmail;

    await Appointment.deleteMany({
      doctorId: item.doctorId,
      date: item.date,
      timeSlot: item.timeSlot,
      id: { $ne: item.id },
    });

    await Appointment.findOneAndUpdate(
      { id: item.id },
      {
        $set: {
          id: item.id,
          patientId: ownsSample && patientUser ? patientUser._id : null,
          patientEmail: String(patientEmail).toLowerCase(),
          doctorId: item.doctorId,
          doctorName: doctor ? doctor.name : `Doctor #${item.doctorId}`,
          specialty: doctor ? doctor.specialty : 'General',
          clinic: doctor ? doctor.clinic : 'DocFinder Clinic',
          clinicId: doctor ? doctor.clinicId : null,
          patientName,
          date: item.date,
          timeSlot: item.timeSlot,
          slotKey: isCancelled
            ? null
            : slotKey(item.doctorId, item.date, item.timeSlot),
          queueNumber: item.queueNumber,
          estimatedWaitMinutes: item.estimatedWaitMinutes,
          reason: item.reason || '',
          status: item.status,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    );
  }
}

async function seedDatabase() {
  await upsertDemoUsers();

  await repairProfileIndexes();

  for (const clinic of clinics) {
    await upsertClinic(clinic);
  }

  for (const doctor of doctors) {
    await upsertDoctor(doctor);
  }

  await linkDemoProfiles();

  const patientUser = await findUserByEmail('patient@docfinder.com');
  await repairAndSeedAppointments(patientUser);

  for (const record of medicalRecords) {
    await upsertMedicalRecord(record);
  }

  console.log('Seed completed (idempotent).');
  console.log('Demo logins:');
  console.log('  patient@docfinder.com / PatientPassword123');
  console.log('  doctor@docfinder.com / DoctorPassword123');
  console.log('  manager@docfinder.com / ManagerPassword123');
  console.log('  admin@docfinder.com / AdminPassword123');
}

async function run() {
  try {
    await connectDB();
    await seedDatabase();
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  run();
}

module.exports = { seedDatabase };
