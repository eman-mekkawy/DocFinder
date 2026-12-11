const {
  getClinicById,
  findClinicByUserId,
  findClinicByName,
  updateClinicById,
} = require('../repositories/clinicRepository');
const {
  findDoctorsByClinic,
  findDoctorById,
  updateDoctorScheduleById,
} = require('../repositories/doctorRepository');
const {
  buildSlotKey,
  findAppointmentsForClinic,
  findAppointmentByNumericId,
  findActiveSlotConflict,
  countActiveAppointmentsForDay,
  findActiveAppointmentsForDoctorDate,
  updateQueueFields,
  getLastAppointmentId,
  createAppointment,
  updateAppointmentByNumericId,
} = require('../repositories/appointmentRepository');
const {
  DAY_KEYS,
  DEFAULT_CONSULTATION_DURATION,
  normalizeSchedule,
  normalizeDay,
  timeToMinutes,
  minutesToTime,
  minutesToSlotLabel,
  dayKeyForDate,
  isWorkingDay,
  isSlotInSchedule,
  normalizeSlotLabel,
  parseClinicWorkingHours,
  daysInRange,
  resolveClinicWorkingDays,
} = require('../utils/schedule');

const APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'checked_in',
  'in_consultation',
  'completed',
  'cancelled',
  'rescheduled',
];

const QUEUE_ACTIVE_STATUSES = [
  'pending',
  'confirmed',
  'checked_in',
  'in_consultation',
  'rescheduled',
];

const ALLOWED_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['checked_in', 'cancelled'],
  checked_in: ['in_consultation', 'cancelled'],
  in_consultation: ['completed', 'cancelled'],
  completed: ['cancelled'],
  cancelled: ['pending', 'confirmed'],
  rescheduled: ['confirmed', 'checked_in', 'cancelled'],
};

function cleanText(value) {
  return value == null ? '' : String(value).trim();
}

function normalizeDate(value) {
  const text = cleanText(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

function toNumberOr(value, fallback) {
  if (value === '' || value == null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function uniqueDays(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map(normalizeDay).filter(Boolean))];
}

function daysInWorkingRange(fromDay, toDay) {
  return daysInRange(fromDay, toDay);
}

function resolveClinicDays(clinic) {
  return resolveClinicWorkingDays(clinic);
}

function resolveClinicWindow(clinic) {
  if (!clinic) return { opensAtMin: null, closesAtMin: null };

  const parsed = parseClinicWorkingHours(clinic.workingHours);
  const opensAtMin = timeToMinutes(clinic.opensAt);
  const closesAtMin = timeToMinutes(clinic.closesAt);

  return {
    opensAtMin: opensAtMin != null ? opensAtMin : parsed.opensAtMin,
    closesAtMin: closesAtMin != null ? closesAtMin : parsed.closesAtMin,
  };
}

function clinicIsClosedOn(clinic, date) {
  if (!clinic) return false;
  if (Array.isArray(clinic.closedDates) && clinic.closedDates.includes(date)) {
    return true;
  }
  const days = resolveClinicDays(clinic);
  const day = dayKeyForDate(date);
  return Boolean(day && days.length > 0 && !days.includes(day));
}

function clinicScheduleContext(clinic) {
  const days = resolveClinicDays(clinic);
  const window = resolveClinicWindow(clinic);
  return {
    days,
    fromDay: days.length ? days[0] : '',
    toDay: days.length ? days[days.length - 1] : '',
    opensAtMin: window.opensAtMin,
    closesAtMin: window.closesAtMin,
    opensAt:
      window.opensAtMin != null ? minutesToTime(window.opensAtMin) : '',
    closesAt:
      window.closesAtMin != null ? minutesToTime(window.closesAtMin) : '',
    closedDates: Array.isArray(clinic.closedDates) ? clinic.closedDates : [],
  };
}

function buildWorkingHoursText(fromDay, toDay, opensAt, closesAt) {
  const openMinutes = timeToMinutes(opensAt);
  const closeMinutes = timeToMinutes(closesAt);
  if (openMinutes == null || closeMinutes == null || closeMinutes <= openMinutes) {
    return '';
  }

  const range = fromDay && toDay ? `${fromDay} - ${toDay}: ` : '';
  return `${range}${minutesToSlotLabel(openMinutes)} - ${minutesToSlotLabel(closeMinutes)}`;
}

function doctorScheduleFor(doctor) {
  return normalizeSchedule(doctor && doctor.schedule, doctor && doctor.duration);
}

function canManageClinic(user, clinic) {
  if (!user || !clinic) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'clinic_manager') return false;

  if (clinic.userId && String(clinic.userId) === String(user._id)) return true;
  if (
    user.profileId != null &&
    Number(user.profileId) === Number(clinic.id)
  ) {
    return true;
  }
  return Boolean(
    user.clinicName &&
      clinic.name &&
      String(user.clinicName).trim().toLowerCase() ===
        String(clinic.name).trim().toLowerCase()
  );
}

async function resolveManagerClinic(user) {
  if (!user) return null;

  const owned = await findClinicByUserId(user._id);
  if (owned) return owned;

  if (user.profileId != null) {
    const numeric = Number(user.profileId);
    if (!Number.isNaN(numeric)) {
      const byProfile = await getClinicById(numeric);
      if (byProfile) return byProfile;
    }
  }

  if (user.clinicName) {
    return findClinicByName(user.clinicName);
  }

  return null;
}

async function requireManagerClinic(req, res) {
  const clinic = await resolveManagerClinic(req.user);
  if (!clinic) {
    res.status(404).json({
      error: 'No clinic profile is linked to this account yet',
    });
    return null;
  }
  if (!canManageClinic(req.user, clinic) && req.user.role !== 'admin') {
    res.status(403).json({ error: 'You cannot manage this clinic' });
    return null;
  }
  return clinic;
}

function belongsToClinic(appointment, clinic) {
  if (!appointment || !clinic) return false;
  if (
    appointment.clinicId != null &&
    clinic.id != null &&
    Number(appointment.clinicId) === Number(clinic.id)
  ) {
    return true;
  }
  return Boolean(
    appointment.clinic &&
      clinic.name &&
      String(appointment.clinic).trim().toLowerCase() ===
        String(clinic.name).trim().toLowerCase()
  );
}

function doctorBelongsToClinic(doctor, clinic) {
  if (!doctor || !clinic) return false;
  if (
    doctor.clinicId != null &&
    clinic.id != null &&
    Number(doctor.clinicId) === Number(clinic.id)
  ) {
    return true;
  }
  return Boolean(
    doctor.clinic &&
      clinic.name &&
      String(doctor.clinic).trim().toLowerCase() ===
        String(clinic.name).trim().toLowerCase()
  );
}

function slotMinutes(slot) {
  return timeToMinutes(slot) ?? 0;
}

function sortBySlot(rows) {
  return [...rows].sort((a, b) => {
    const diff = slotMinutes(a.timeSlot) - slotMinutes(b.timeSlot);
    if (diff !== 0) return diff;
    return Number(a.id) - Number(b.id);
  });
}

function consultationMinutes(doctor) {
  const schedule = doctorScheduleFor(doctor);
  return schedule.consultationDuration || DEFAULT_CONSULTATION_DURATION;
}

async function recalculateDoctorQueue(doctor, date, overrideDuration) {
  if (!doctor || !date) return { total: 0, appointmentIds: [], driftMinutes: 0 };

  const active = await findActiveAppointmentsForDoctorDate(doctor.id, date);
  const ordered = sortBySlot(active);
  const duration = overrideDuration != null ? overrideDuration : consultationMinutes(doctor);

  let driftMinutes = 0;

  // Calculate drift based on actual vs expected duration from completed/in-progress appointments.
  const completedOrInConsultation = ordered.filter(
    (row) => row.status !== 'cancelled' && row.status !== 'rescheduled'
  );
  if (completedOrInConsultation.length > 0) {
    const last = completedOrInConsultation[completedOrInConsultation.length - 1];
    const position = completedOrInConsultation.indexOf(last) + 1;
    const expectedWait = position * duration;
    const actualWait = last.estimatedWaitMinutes != null
      ? Number(last.estimatedWaitMinutes)
      : null;
    if (actualWait != null) {
      driftMinutes = actualWait - expectedWait;
    }
  }

  for (let index = 0; index < ordered.length; index += 1) {
    const appointment = ordered[index];
    const queueNumber = index + 1;
    const estimatedWaitMinutes = index * duration + driftMinutes;
    if (
      Number(appointment.queueNumber) !== queueNumber ||
      Number(appointment.estimatedWaitMinutes) !== estimatedWaitMinutes
    ) {
      await updateQueueFields(appointment.id, {
        queueNumber,
        estimatedWaitMinutes,
      });
    }
  }

  return {
    total: ordered.length,
    appointmentIds: ordered.map((appointment) => appointment.id),
    driftMinutes,
  };
}

function normalizeClosedDates(value) {
  if (!Array.isArray(value)) return [];
  const unique = [
    ...new Set(value.map(normalizeDate).filter(Boolean)),
  ];
  return unique.sort();
}

function presentClinic(clinic) {
  if (!clinic) return null;
  const context = clinicScheduleContext(clinic);
  return {
    ...clinic,
    workingDays: context.days,
    fromDay: context.fromDay,
    toDay: context.toDay,
    opensAt: context.opensAt,
    closesAt: context.closesAt,
    closedDates: context.closedDates,
    isApproved: clinic.approved !== false,
  };
}

function presentDoctor(doctor, clinic) {
  const schedule = doctorScheduleFor(doctor);
  return {
    ...doctor,
    schedule,
    workingDays: schedule.workingDays,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    consultationDuration: schedule.consultationDuration,
    withinClinicDays: schedule.workingDays.every((day) =>
      resolveClinicDays(clinic).includes(day)
    ),
  };
}

async function getMyClinic(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;
    return res.status(200).json({ clinic: presentClinic(clinic) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load the clinic profile' });
  }
}

async function updateMyClinic(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    const updates = {};
    const body = req.body || {};

    if (body.name != null) {
      const name = cleanText(body.name);
      if (!name) {
        return res.status(400).json({ error: 'Clinic name is required' });
      }
      updates.name = name;
    }

    ['location', 'area', 'address', 'phone', 'image', 'mapUrl'].forEach((key) => {
      if (body[key] != null) updates[key] = cleanText(body[key]);
    });

    if (body.closedDates != null) {
      updates.closedDates = normalizeClosedDates(body.closedDates);
    }

    let days = resolveClinicDays(clinic);
    if (body.workingDays != null) {
      days = uniqueDays(body.workingDays);
      if (!days.length) {
        return res
          .status(400)
          .json({ error: 'Select at least one clinic working day' });
      }
    } else if (body.fromDay != null || body.toDay != null) {
      days = daysInRange(
        body.fromDay != null ? body.fromDay : clinic.fromDay,
        body.toDay != null ? body.toDay : clinic.toDay
      );
      if (!days.length) {
        return res
          .status(400)
          .json({ error: 'Choose a valid working-day range' });
      }
    }

    let opensAt = cleanText(clinic.opensAt);
    let closesAt = cleanText(clinic.closesAt);
    if (body.opensAt != null) opensAt = cleanText(body.opensAt);
    if (body.closesAt != null) closesAt = cleanText(body.closesAt);

    if (body.opensAt != null || body.closesAt != null) {
      const openMinutes = timeToMinutes(opensAt);
      const closeMinutes = timeToMinutes(closesAt);
      if (openMinutes == null || closeMinutes == null) {
        return res
          .status(400)
          .json({ error: 'Operating hours must be valid times' });
      }
      if (closeMinutes <= openMinutes) {
        return res
          .status(400)
          .json({ error: 'Closing time must be later than opening time' });
      }
    }

    if (body.workingDays != null || body.fromDay != null || body.toDay != null) {
      updates.workingDays = days;
      updates.fromDay = days[0];
      updates.toDay = days[days.length - 1];
    }

    if (body.opensAt != null || body.closesAt != null) {
      updates.opensAt = opensAt;
      updates.closesAt = closesAt;
    }

    if (
      body.workingDays != null ||
      body.fromDay != null ||
      body.toDay != null ||
      body.opensAt != null ||
      body.closesAt != null ||
      body.workingHours != null
    ) {
      const hoursText =
        body.workingHours != null
          ? cleanText(body.workingHours)
          : buildWorkingHoursText(
              updates.fromDay || clinic.fromDay || days[0],
              updates.toDay || clinic.toDay || days[days.length - 1],
              updates.opensAt || opensAt || '09:00',
              updates.closesAt || closesAt || '17:00'
            );
      if (hoursText) updates.workingHours = hoursText;
    }

    if (req.user.role === 'clinic_manager' && body.workingDays != null) {
      const doctors = await findDoctorsByClinic(clinic.id, clinic.name);
      const daySet = new Set(days);
      const outside = doctors.filter((doctor) =>
        doctorScheduleFor(doctor).workingDays.some((day) => !daySet.has(day))
      );
      if (outside.length) {
        return res.status(400).json({
          error:
            'Update the doctors working outside these clinic days before narrowing the clinic schedule',
          doctors: outside.map((doctor) => doctor.name),
        });
      }
    }

    if (!Object.keys(updates).length) {
      return res.status(200).json({ clinic: presentClinic(clinic) });
    }

    // Validate schedule change impact before saving
    const validation = await validateScheduleChange(
      clinic,
      updates.closedDates,
      updates.workingDays,
      updates.opensAt,
      updates.closesAt
    );
    if (!validation.ok) {
      return res.status(400).json({
        error: 'Schedule change conflicts with existing appointments',
        warnings: validation.warnings,
      });
    }

    const saved = await updateClinicById(clinic.id, updates);
    if (!saved) {
      return res.status(404).json({ error: 'Clinic not found' });
    }

    return res.status(200).json({
      message: 'Clinic profile updated',
      clinic: presentClinic(saved),
    });
  } catch (err) {
    if (err && err.name === 'ValidationError') {
      return res.status(400).json({ error: 'Invalid clinic profile values' });
    }
    return res.status(500).json({ error: 'Failed to update the clinic profile' });
  }
}

async function listMyDoctors(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    const doctors = await findDoctorsByClinic(clinic.id, clinic.name);
    return res.status(200).json({
      count: doctors.length,
      doctors: doctors.map((doctor) => presentDoctor(doctor, clinic)),
      clinic: presentClinic(clinic),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load the clinic doctors' });
  }
}

async function updateDoctorShift(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    const doctorId = Number(req.params.id);
    if (Number.isNaN(doctorId)) {
      return res.status(400).json({ error: 'Invalid doctor id' });
    }

    const doctor = await findDoctorById(doctorId);
    if (!doctor || !doctorBelongsToClinic(doctor, clinic)) {
      return res.status(404).json({ error: 'Doctor not found in this clinic' });
    }

    const body = req.body || {};
    const clinicDays = resolveClinicDays(clinic);
    const clinicWindow = resolveClinicWindow(clinic);

    const current = doctorScheduleFor(doctor);
    const workingDays =
      body.workingDays != null
        ? uniqueDays(body.workingDays)
        : current.workingDays;
    if (!workingDays.length) {
      return res
        .status(400)
        .json({ error: 'Select at least one working day for the doctor' });
    }

    const outsideDays = workingDays.filter((day) => !clinicDays.includes(day));
    if (outsideDays.length) {
      return res.status(400).json({
        error: `The clinic is closed on ${outsideDays.join(', ')}. Pick days inside the clinic schedule.`,
      });
    }

    const startTime = cleanText(body.startTime) || current.startTime;
    const endTime = cleanText(body.endTime) || current.endTime;
    const startMinutes = timeToMinutes(startTime);
    const endMinutes = timeToMinutes(endTime);
    if (startMinutes == null || endMinutes == null || endMinutes <= startMinutes) {
      return res.status(400).json({
        error: 'Shift start and end times must form a valid time window',
      });
    }
    if (
      clinicWindow.opensAtMin != null &&
      startMinutes < clinicWindow.opensAtMin
    ) {
      return res
        .status(400)
        .json({ error: 'The shift starts before the clinic opens' });
    }
    if (
      clinicWindow.closesAtMin != null &&
      endMinutes > clinicWindow.closesAtMin
    ) {
      return res
        .status(400)
        .json({ error: 'The shift ends after the clinic closes' });
    }

    const duration = toNumberOr(
      body.consultationDuration,
      current.consultationDuration
    );
    if (duration < 5 || duration > 240) {
      return res
        .status(400)
        .json({ error: 'Consultation length must be between 5 and 240 minutes' });
    }

    // Validate shift change impact on existing appointments
    const validation = await validateScheduleChange(
      clinic,
      clinic.closedDates,
      workingDays,
      startTime,
      endTime
    );
    if (!validation.ok) {
      return res.status(400).json({
        error: 'Doctor shift change conflicts with existing appointments',
        warnings: validation.warnings,
      });
    }

    const saved = await updateDoctorScheduleById(doctor.id, {
      workingDays,
      startTime: minutesToTime(startMinutes),
      endTime: minutesToTime(endMinutes),
      consultationDuration: Math.round(duration),
    });

    if (!saved) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    return res.status(200).json({
      message: 'Doctor shift updated',
      doctor: presentDoctor(saved, clinic),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update the doctor shift' });
  }
}

async function getClinicAppointments(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    const date = normalizeDate(req.query.date);
    const doctorId =
      req.query.doctorId != null && req.query.doctorId !== ''
        ? Number(req.query.doctorId)
        : null;
    const status = cleanText(req.query.status).toLowerCase();

    let appointments = await findAppointmentsForClinic(clinic.id, clinic.name);

    if (date) appointments = appointments.filter((row) => row.date === date);
    if (doctorId != null && !Number.isNaN(doctorId)) {
      appointments = appointments.filter(
        (row) => Number(row.doctorId) === doctorId
      );
    }
    if (status) {
      appointments = appointments.filter((row) => row.status === status);
    }

    appointments = sortBySlot(appointments);

    return res.status(200).json({
      count: appointments.length,
      appointments,
      clinic: presentClinic(clinic),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load the clinic appointments' });
  }
}

async function updateClinicAppointmentStatus(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    const appointmentId = Number(req.params.id);
    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: 'Invalid appointment id' });
    }

    const targetStatus = cleanText(req.body.status).toLowerCase();
    if (!APPOINTMENT_STATUSES.includes(targetStatus)) {
      return res.status(400).json({ error: 'Unknown appointment status' });
    }

    const existing = await findAppointmentByNumericId(appointmentId);
    if (!existing || !belongsToClinic(existing, clinic)) {
      return res.status(404).json({ error: 'Appointment not found in this clinic' });
    }

    if (existing.status === targetStatus) {
      return res.status(200).json({
        message: 'Appointment already has this status',
        appointment: existing,
      });
    }

    const allowed = ALLOWED_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(targetStatus)) {
      return res.status(400).json({
        error: `Cannot move an appointment from ${existing.status} to ${targetStatus}`,
      });
    }

    const doctor = await findDoctorById(existing.doctorId);

    if (targetStatus === 'cancelled') {
      const cancelled = await updateAppointmentByNumericId(appointmentId, {
        status: 'cancelled',
        slotKey: null,
      });
      const queue = await recalculateDoctorQueue(doctor, existing.date);
      return res.status(200).json({
        message: 'Appointment cancelled',
        appointment: cancelled,
        queue,
      });
    }

    if (existing.status === 'cancelled') {
      if (!doctor) {
        return res.status(404).json({ error: 'Doctor not found' });
      }
      if (clinicIsClosedOn(clinic, existing.date)) {
        return res
          .status(400)
          .json({ error: 'The clinic is closed on the appointment date' });
      }
      const requested = normalizeSlotLabel(existing.timeSlot);
      const schedule = doctorScheduleFor(doctor);
      const window = resolveClinicWindow(clinic);
      if (
        !isWorkingDay(schedule, existing.date) ||
        !isSlotInSchedule(schedule, existing.date, requested, window)
      ) {
        return res.status(400).json({
          error: 'The appointment slot is no longer inside the doctor shift',
        });
      }
      const conflict = await findActiveSlotConflict(
        existing.doctorId,
        existing.date,
        requested,
        appointmentId
      );
      if (conflict) {
        return res.status(409).json({
          error: 'This time slot is already booked for this doctor',
        });
      }
    }

    const updated = await updateAppointmentByNumericId(appointmentId, {
      status: targetStatus,
      slotKey:
        targetStatus === 'cancelled'
          ? null
          : buildSlotKey(existing.doctorId, existing.date, existing.timeSlot),
    });

    const queue = await recalculateDoctorQueue(doctor, existing.date);

    return res.status(200).json({
      message: 'Appointment status updated',
      appointment: updated,
      queue,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update the appointment status' });
  }
}

async function affiliateDoctorToClinic(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    const doctorId = Number(req.params.id);
    if (Number.isNaN(doctorId)) {
      return res.status(400).json({ error: 'Invalid doctor id' });
    }

    const doctor = await findDoctorById(doctorId);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    if (!doctorBelongsToClinic(doctor, clinic)) {
      return res.status(403).json({ error: 'This doctor does not belong to this clinic' });
    }

    const updated = await Doctor.findOneAndUpdate(
      { id: doctorId },
      {
        clinicId: clinic.id,
        clinic: clinic.name,
      },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    return res.status(200).json({
      message: 'Doctor affiliated with clinic',
      doctor: {
        id: updated.id,
        name: updated.name,
        clinic: updated.clinic,
        clinicId: updated.clinicId,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to affiliate doctor to clinic' });
  }
}

async function createWalkInAppointment(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    if (clinic.approved === false) {
      return res.status(403).json({
        error: 'Walk-in booking is disabled until an admin approves the clinic',
      });
    }

    const patientName = cleanText(req.body.patientName);
    const patientPhone = cleanText(req.body.patientPhone);
    const doctorId = Number(req.body.doctorId);
    const date = normalizeDate(req.body.date);
    const timeSlot = cleanText(req.body.timeSlot);

    if (!patientName) {
      return res.status(400).json({ error: 'Patient name is required' });
    }
    if (!patientPhone) {
      return res.status(400).json({ error: 'Patient phone is required' });
    }
    if (Number.isNaN(doctorId) || !date || !timeSlot) {
      return res.status(400).json({
        error: 'doctorId, date (YYYY-MM-DD) and timeSlot are required',
      });
    }

    const doctor = await findDoctorById(doctorId);
    if (!doctor || !doctorBelongsToClinic(doctor, clinic)) {
      return res.status(404).json({ error: 'Doctor not found in this clinic' });
    }

    if (clinicIsClosedOn(clinic, date)) {
      return res
        .status(400)
        .json({ error: 'The clinic is closed on the selected date' });
    }

    const schedule = doctorScheduleFor(doctor);
    const window = resolveClinicWindow(clinic);
    const requested = normalizeSlotLabel(timeSlot);
    if (
      !isWorkingDay(schedule, date) ||
      !isSlotInSchedule(schedule, date, requested, window)
    ) {
      return res.status(400).json({
        error: 'The selected time is outside the doctor or clinic working hours',
      });
    }

    const conflict = await findActiveSlotConflict(doctor.id, date, requested);
    if (conflict) {
      return res.status(409).json({
        error: 'This time slot is already booked for this doctor',
      });
    }

    const sameDayCount = await countActiveAppointmentsForDay(doctor.id, date);
    const duration = consultationMinutes(doctor);
    const queueNumber = sameDayCount + 1;
    const lastId = await getLastAppointmentId();

    const appointment = await createAppointment({
      id: lastId + 1,
      patientId: null,
      patientEmail: '',
      patientName,
      patientPhone,
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      clinic: doctor.clinic || clinic.name,
      clinicId: doctor.clinicId != null ? doctor.clinicId : clinic.id,
      date,
      timeSlot: requested,
      slotKey: buildSlotKey(doctor.id, date, requested),
      queueNumber,
      estimatedWaitMinutes: (queueNumber - 1) * duration,
      reason: cleanText(req.body.reason) || 'Walk-in reception booking',
      status: 'confirmed',
    });

    const queue = await recalculateDoctorQueue(doctor, date);

    return res.status(201).json({
      message: 'Walk-in appointment booked',
      appointment,
      queue,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        error: 'This time slot is already booked for this doctor',
      });
    }
    return res.status(500).json({ error: 'Failed to book the walk-in appointment' });
  }
}

async function validateScheduleChange(clinic, newClosedDates, newWorkingDays, newOpensAt, newClosesAt) {
  if (!clinic) return { ok: true, warnings: [] };

  const days = resolveClinicDays(clinic);
  const window = resolveClinicWindow(clinic);

  const proposedDays = newWorkingDays != null ? newWorkingDays : days;
  const proposedWindow = newOpensAt != null || newClosesAt != null
    ? resolveClinicWindow(Object.assign({}, clinic, { opensAt: newOpensAt, closesAt: newClosesAt }))
    : window;

  const allAppointments = await findAppointmentsForClinic(clinic.id, clinic.name);

  const warnings = [];

  // Check closed dates conflicts
  if (newClosedDates && Array.isArray(newClosedDates)) {
    for (const closedDate of newClosedDates) {
      const conflicts = allAppointments.filter(
        (appt) => appt.date === closedDate
      );
      if (conflicts.length > 0) {
        warnings.push({
          type: 'closedDateConflict',
          closedDate,
          message: `${conflicts.length} appointment${conflicts.length > 1 ? 's' : ''} fall on ${closedDate}. These appointments should be rescheduled or cancelled.`,
          affectedAppointments: conflicts.map(a => ({ id: a.id, patient: a.patientName, time: a.timeSlot, doctor: a.doctorName })),
        });
      }
    }
  }

  if (newOpensAt != null || newClosesAt != null) {
    const proposedOpensMin = timeToMinutes(newOpensAt);
    const proposedClosesMin = timeToMinutes(newClosesAt);

    if (proposedOpensMin != null && proposedClosesMin != null && proposedClosesMin > proposedOpensMin) {
      for (const appt of allAppointments) {
        const slotMin = timeToMinutes(appt.timeSlot);
        if (slotMin != null) {
          if (slotMin < proposedOpensMin || slotMin + 30 > proposedClosesMin) {
            if (appt.status !== 'cancelled' && appt.status !== 'completed') {
              warnings.push({
                type: 'hoursChangeConflict',
                appointmentId: appt.id,
                message: `Appointment ${appt.date} at ${appt.timeSlot} falls outside the new hours (${newOpensAt} - ${newClosesAt}).`,
              });
            }
          }
        }
      }
    }
  }

  if (newWorkingDays != null) {
    const newDaySet = new Set(newWorkingDays.map(d => String(d).trim()));
    for (const appt of allAppointments) {
      const apptDay = dayKeyForDate(appt.date);
      if (apptDay && !newDaySet.has(apptDay) && appt.status !== 'cancelled' && appt.status !== 'completed') {
        warnings.push({
          type: 'workingDaysChangeConflict',
          message: `Appointment ${appt.date} with ${appt.doctorName} falls on ${apptDay}, which is removed from the new clinic working days.`,
        });
      }
    }
  }

  return { ok: warnings.length === 0, warnings };
}

async function getClinicOverview(req, res) {
  try {
    const clinic = await requireManagerClinic(req, res);
    if (!clinic) return undefined;

    const today = normalizeDate(req.query.date) || new Date().toISOString().slice(0, 10);
    const [doctors, allAppointments] = await Promise.all([
      findDoctorsByClinic(clinic.id, clinic.name),
      findAppointmentsForClinic(clinic.id, clinic.name),
    ]);

    const todayAppointments = sortBySlot(
      allAppointments.filter((row) => row.date === today)
    );
    const counts = APPOINTMENT_STATUSES.reduce((acc, status) => {
      acc[status] = todayAppointments.filter((row) => row.status === status).length;
      return acc;
    }, {});

    // Compute operational analytics
    const slotUtilization = doctors.map((doctor) => {
      const doctorAppointments = allAppointments.filter(
        (row) => Number(row.doctorId) === doctor.id
      );
      const totalSlots = doctorAppointments.length;
      const completed = doctorAppointments.filter(
        (row) => row.status === 'completed'
      ).length;
      const cancelled = doctorAppointments.filter(
        (row) => row.status === 'cancelled'
      ).length;
      const rescheduled = doctorAppointments.filter(
        (row) => row.status === 'rescheduled'
      ).length;
      const checkedIn = doctorAppointments.filter(
        (row) => row.status === 'checked_in'
      ).length;
      const inConsultation = doctorAppointments.filter(
        (row) => row.status === 'in_consultation'
      ).length;

      const dayCounts = {};
      doctorAppointments.forEach((row) => {
        dayCounts[row.date] = (dayCounts[row.date] || 0) + 1;
      });
      const peakDay = Object.keys(dayCounts).length > 0
        ? Object.entries(dayCounts).sort((a, b) => b[1] - a[1])[0][0]
        : null;

      return {
        doctorId: doctor.id,
        doctorName: doctor.name,
        totalSlots: totalSlots,
        completed,
        cancelled,
        rescheduled,
        checkedIn,
        inConsultation,
        peakDay,
      };
    });

    const hourCounts = {};
    allAppointments.forEach((row) => {
      if (row.timeSlot) {
        const slotMin = timeToMinutes(row.timeSlot);
        if (slotMin != null) {
          const hour = Math.floor(slotMin / 60);
          hourCounts[hour] = (hourCounts[hour] || 0) + 1;
        }
      }
    });
    let peakHour = null;
    let peakCount = 0;
    for (const [hour, count] of Object.entries(hourCounts)) {
      if (count > peakCount) {
        peakCount = count;
        peakHour = hour;
      }
    }

    return res.status(200).json({
      clinic: presentClinic(clinic),
      date: today,
      doctorCount: doctors.length,
      todayTotal: todayAppointments.length,
      counts,
      slotUtilization,
      peakHour,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load the clinic overview' });
  }
}

module.exports = {
  getMyClinic,
  updateMyClinic,
  listMyDoctors,
  updateDoctorShift,
  affiliateDoctorToClinic,
  getClinicAppointments,
  updateClinicAppointmentStatus,
  createWalkInAppointment,
  getClinicOverview,
};
