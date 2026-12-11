const {
  findApprovedDoctors,
  findPendingDoctors,
  findDoctorById,
  findDistinctApprovedSpecialties,
  approveDoctorById,
  countApprovedDoctorsBySpecialty,
  createDoctor,
  deleteDoctorById,
  updateDoctorProfileById,
} = require('../repositories/doctorRepository');
const { findClinicByName } = require('../repositories/clinicRepository');
const {
  deleteAppointmentsForDoctor,
} = require('../repositories/appointmentRepository');
const {
  parseClinicWorkingHours,
  normalizeDay,
  normalizeSchedule,
  timeToMinutes,
} = require('../utils/schedule');

const MAIN_SPECIALTIES = [
  'Cardiology',
  'Pediatrics',
  'Dermatology',
  'Orthopedics',
  'Ophthalmology',
];

function cleanText(value) {
  return value == null ? '' : String(value).trim();
}

function toNumberOr(value, fallback) {
  if (value === '' || value == null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function canViewUnapprovedDoctor(user, doctor) {
  if (!user || !doctor) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'doctor') return false;

  if (user.profileId != null && Number(user.profileId) === Number(doctor.id)) {
    return true;
  }
  return Boolean(doctor.userId && String(doctor.userId) === String(user._id));
}

async function getDoctors(req, res) {
  try {
    const { specialty, location, clinic } = req.query;
    const filters = {};

    if (specialty && specialty !== 'All') {
      filters.specialty = specialty;
    }
    if (location && location !== 'All') {
      filters.location = location;
    }
    if (clinic && clinic !== 'All') {
      filters.clinic = clinic;
    }

    const doctors = await findApprovedDoctors(filters);
    return res.status(200).json({ doctors });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load doctors' });
  }
}

async function getPendingDoctors(req, res) {
  try {
    const doctors = await findPendingDoctors();
    return res.status(200).json({ doctors });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load pending doctors' });
  }
}

async function getDoctorById(req, res) {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid doctor id' });
    }

    const doctor = await findDoctorById(id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    if (doctor.approved !== true && !canViewUnapprovedDoctor(req.user, doctor)) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    return res.status(200).json({ doctor });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load doctor details' });
  }
}

async function getSpecialties(req, res) {
  try {
    const distinct = await findDistinctApprovedSpecialties();
    const seen = new Set(MAIN_SPECIALTIES.map((s) => s.toLowerCase()));
    const names = [...MAIN_SPECIALTIES];

    for (const item of distinct) {
      const clean = String(item || '').trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        names.push(clean);
      }
    }

    const specialties = [];
    for (const name of names) {
      const count = await countApprovedDoctorsBySpecialty(name);
      specialties.push({ name, count });
    }
    return res.status(200).json({ specialties });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load specialties' });
  }
}

async function approveDoctor(req, res) {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid doctor id' });
    }

    const updatedDoctor = await approveDoctorById(id);
    if (!updatedDoctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    return res.status(200).json({
      message: 'Doctor approved successfully',
      doctor: updatedDoctor,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to approve doctor' });
  }
}

/**
 * Admin-created doctor profile. The admin form only supplies a name, specialty,
 * clinic and status; everything else is derived from the clinic record or
 * sensible defaults so the profile is immediately usable.
 */
async function createNewDoctor(req, res) {
  try {
    const name = cleanText(req.body.name);
    const specialty = cleanText(req.body.specialty) || 'General';
    const clinicName = cleanText(req.body.clinic) || cleanText(req.body.clinicName);

    if (!name) {
      return res.status(400).json({ error: 'Doctor name is required' });
    }

    const clinic = await findClinicByName(clinicName);
    const status = cleanText(req.body.status).toLowerCase();
    const approved =
      typeof req.body.approved === 'boolean'
        ? req.body.approved
        : status !== 'pending';

    // Validate that the doctor's schedule stays within the clinic's operating
    // days and hours. If the clinic or schedule data is incomplete, allow the
    // creation with a warning so the admin can review later.
    let scheduleValidationError = null;

    if (clinic) {
      const { opensAtMin, closesAtMin } = parseClinicWorkingHours(clinic.workingHours);
      const doctorWorkingDays = Array.isArray(req.body.workingDays)
        ? req.body.workingDays
        : undefined;
      const doctorStartTime = cleanText(req.body.startTime) || '09:00';
      const doctorEndTime = cleanText(req.body.endTime) || '17:00';

      // Check working days overlap: at least one day must be in both lists.
      const requestedDays = new Set(
        doctorWorkingDays?.map((d) => normalizeDay(d)).filter(Boolean) || []
      );
      const clinicDaysSet = new Set(clinic.workingDays?.map(normalizeDay) || []);
      const dayOverlap = [...requestedDays].some((d) => clinicDaysSet.has(d));

      // Check time overlap: doctor's window must be within clinic's window.
      const doctorStartMin = timeToMinutes(doctorStartTime);
      const doctorEndMin = timeToMinutes(doctorEndTime);
      const clinicOpen = opensAtMin;
      const clinicClose = closesAtMin;
      const timeOverlap =
        doctorStartMin != null &&
        doctorEndMin != null &&
        clinicOpen != null &&
        clinicClose != null &&
        doctorStartMin >= clinicOpen &&
        doctorEndMin <= clinicClose;

      if (!dayOverlap || !timeOverlap) {
        scheduleValidationError =
          'Doctor schedule must overlap with the clinic\'s operating days and hours. ' +
          'Please adjust the doctor\'s working days or shift times.';
      }
    }

    const doctor = await createDoctor({
      name,
      specialty,
      title: cleanText(req.body.title),
      gender: cleanText(req.body.gender),
      location:
        (clinic && cleanText(clinic.location)) ||
        cleanText(req.body.location) ||
        'Cairo',
      area: (clinic && cleanText(clinic.area)) || cleanText(req.body.area),
      clinic:
        (clinic && cleanText(clinic.name)) || clinicName || 'Independent Clinic',
      clinicId: clinic ? clinic.id : null,
      consultationFee: toNumberOr(
        req.body.consultationFee ?? req.body.price,
        300
      ),
      experienceYears: toNumberOr(
        req.body.experienceYears ?? req.body.experience,
        8
      ),
      approved,
      // Store the requested workingDays and shift times so the frontend can
      // validate and the availability endpoint can intersect with clinic hours.
      workingDays: doctorWorkingDays,
      startTime: doctorStartTime,
      endTime: doctorEndTime,
    });

    return res.status(201).json({
      message: scheduleValidationError
        ? 'Doctor created with schedule warnings: ' + scheduleValidationError
        : 'Doctor created successfully',
      doctor,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res
        .status(409)
        .json({ error: 'A doctor with this identifier already exists' });
    }
    return res.status(500).json({ error: 'Failed to create doctor' });
  }
}

function canEditDoctorProfile(user, doctor) {
  if (!user || !doctor) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'doctor') return false;

  if (user.profileId != null && Number(user.profileId) === Number(doctor.id)) {
    return true;
  }
  return Boolean(doctor.userId && String(doctor.userId) === String(user._id));
}

function scheduleFromRequestBody(body) {
  const source = body && typeof body === 'object' ? body : {};
  const rawDays = Array.isArray(source.workingDays)
    ? source.workingDays
    : typeof source.workingDays === 'string'
      ? source.workingDays.split(',')
      : null;
  const providedDays = rawDays
    ? rawDays.map((day) => cleanText(day)).filter(Boolean)
    : [];
  const validDays = providedDays.map(normalizeDay).filter(Boolean);

  if (providedDays.length && !validDays.length) {
    return { error: 'Pick at least one valid working day' };
  }

  let startTime = cleanText(source.startTime);
  let endTime = cleanText(source.endTime);
  const hoursText = cleanText(source.workingHours);

  if ((!startTime || !endTime) && hoursText) {
    const parsed = parseClinicWorkingHours(hoursText);
    if (!startTime) startTime = parsed.opensAt;
    if (!endTime) endTime = parsed.closesAt;
  }

  if (hoursText && (!startTime || !endTime)) {
    return { error: 'Working hours must include a valid start and end time' };
  }

  const schedule = normalizeSchedule(
    {
      workingDays: validDays.length ? validDays : undefined,
      startTime,
      endTime,
      consultationDuration: source.consultationDuration,
    },
    source.consultationDuration
  );

  return { schedule };
}

async function updateDoctorProfile(req, res) {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid doctor id' });
    }

    const doctor = await findDoctorById(id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }
    if (!canEditDoctorProfile(req.user, doctor)) {
      return res.status(403).json({ error: 'You cannot edit this doctor profile' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const updates = {};

    for (const field of ['name', 'title', 'specialty', 'about']) {
      if (body[field] === undefined) continue;
      const value = cleanText(body[field]);
      if ((field === 'name' || field === 'specialty') && !value) {
        return res.status(400).json({
          error: field === 'name' ? 'Doctor name cannot be empty' : 'Specialty cannot be empty',
        });
      }
      updates[field] = value;
    }

    if (body.experience != null || body.experienceYears != null) {
      const experience = toNumberOr(body.experience ?? body.experienceYears, NaN);
      if (!Number.isFinite(experience) || experience < 0) {
        return res.status(400).json({ error: 'Experience must be zero or more years' });
      }
      updates.experienceYears = experience;
    }

    for (const field of ['languages', 'tags']) {
      if (body[field] === undefined) continue;
      const value = body[field];
      updates[field] = (Array.isArray(value) ? value : cleanText(value).split(','))
        .map((item) => cleanText(item))
        .filter(Boolean);
    }

    if (body.image !== undefined || body.avatar !== undefined) {
      updates.avatar = cleanText(body.image ?? body.avatar) || '/photos/default-doctor.png';
    }

    if (body.consultationFee != null || body.price != null) {
      const fee = toNumberOr(body.consultationFee ?? body.price, NaN);
      if (!Number.isFinite(fee) || fee < 0) {
        return res.status(400).json({ error: 'Consultation fee must be zero or more' });
      }
      updates.consultationFee = fee;
    }

    const hasScheduleInput = [
      'workingDays',
      'workingHours',
      'startTime',
      'endTime',
      'consultationDuration',
    ].some((key) => body[key] != null && body[key] !== '');

    if (hasScheduleInput) {
      const { schedule, error } = scheduleFromRequestBody(body);
      if (error) {
        return res.status(400).json({ error });
      }
      if (schedule.consultationDuration < 15 || schedule.consultationDuration > 120) {
        return res
          .status(400)
          .json({ error: 'Consultation duration must be between 15 and 120 minutes' });
      }
      updates.schedule = schedule;
      updates.duration = schedule.consultationDuration;
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ error: 'No profile changes were provided' });
    }

    const updatedDoctor = await updateDoctorProfileById(id, updates);
    if (!updatedDoctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    return res.status(200).json({
      message: 'Doctor profile updated successfully',
      doctor: updatedDoctor,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update doctor profile' });
  }
}

async function deleteDoctor(req, res) {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid doctor id' });
    }

    const doctor = await findDoctorById(id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    // Remove the doctor's appointments first so the queue, revenue and
    // dashboard stay consistent after the profile is gone.
    await deleteAppointmentsForDoctor(id);
    await deleteDoctorById(id);

    return res.status(200).json({
      message: 'Doctor deleted successfully',
      id,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete doctor' });
  }
}

module.exports = {
  getDoctors,
  getPendingDoctors,
  getDoctorById,
  getSpecialties,
  approveDoctor,
  createNewDoctor,
  updateDoctorProfile,
  deleteDoctor,
};