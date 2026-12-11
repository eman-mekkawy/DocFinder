const {
  buildSlotKey,
  getAllAppointments,
  findAppointmentsForPatient,
  findAppointmentsForDoctor,
  findAppointmentsForClinic,
  findAppointmentByNumericId,
  findActiveSlotConflict,
  countActiveAppointmentsForDay,
  findBookedSlots,
  getLastAppointmentId,
  createAppointment,
  cancelAppointmentByNumericId,
  rescheduleAppointmentByNumericId,
  updateAppointmentByNumericId,
  deleteAppointmentByNumericId,
} = require("../repositories/appointmentRepository");
const {
  findUserByEmail,
  findUserById,
} = require("../repositories/userRepository");
const {
  findApprovedDoctorByNumericId,
  findDoctorById,
} = require("../repositories/doctorRepository");
const {
  getClinicById: findClinicById,
} = require("../repositories/clinicRepository");
const {
  normalizeSchedule,
  normalizeSlotLabel,
  normalizeDay,
  dayKeyForDate,
  isWorkingDay,
  generateSlots,
  isSlotInSchedule,
  parseClinicWorkingHours,
  DEFAULT_CONSULTATION_DURATION,
} = require("../utils/schedule");
const { hasAdminPermission } = require("../utils/permissions");

function lacksAdminAppointmentsPermission(user) {
  return Boolean(
    user &&
    user.role === "admin" &&
    !hasAdminPermission(user, "manage_appointments"),
  );
}

function cleanText(value) {
  return value == null ? "" : String(value).trim();
}

function normalizeDate(value) {
  const text = cleanText(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

function scheduleForDoctor(doctor) {
  return normalizeSchedule(
    doctor && doctor.schedule,
    doctor && doctor.duration,
  );
}

function clinicWorkingDaySet(clinic) {
  if (!clinic) return null;
  const days = Array.isArray(clinic.workingDays)
    ? clinic.workingDays.map(normalizeDay).filter(Boolean)
    : [];
  return days.length ? new Set(days) : null;
}

function clinicIsClosedOn(clinic, date) {
  if (!clinic) return false;
  if (Array.isArray(clinic.closedDates) && clinic.closedDates.includes(date)) {
    return true;
  }
  const daySet = clinicWorkingDaySet(clinic);
  if (daySet) {
    const day = dayKeyForDate(date);
    return Boolean(day) && !daySet.has(day);
  }
  return false;
}

function validateRequestedSlot(doctor, date, timeSlot, clinic = null) {
  const schedule = scheduleForDoctor(doctor);
  const day = dayKeyForDate(date);

  if (!day) {
    return { ok: false, error: "A valid date (YYYY-MM-DD) is required" };
  }
  if (!isWorkingDay(schedule, date)) {
    return {
      ok: false,
      error: "The doctor is not available on the selected day",
    };
  }
  if (clinicIsClosedOn(clinic, date)) {
    return { ok: false, error: "The clinic is closed on the selected date" };
  }

  const requestedSlot = normalizeSlotLabel(timeSlot);
  if (!requestedSlot) {
    return { ok: false, error: "Please choose a valid time slot" };
  }

  const clinicHours = clinic
    ? parseClinicWorkingHours(clinic.workingHours)
    : null;
  if (!isSlotInSchedule(schedule, date, requestedSlot, clinicHours)) {
    return {
      ok: false,
      error: "The selected time is outside the doctor or clinic working hours",
    };
  }

  return { ok: true, schedule, timeSlot: requestedSlot };
}

function isDuplicateKeyError(err) {
  return Boolean(err && err.code === 11000);
}

function isSameUser(user, appointment) {
  if (!user || !appointment) return false;
  if (
    appointment.patientId &&
    String(appointment.patientId) === String(user._id)
  ) {
    return true;
  }
  return Boolean(
    appointment.patientEmail &&
    user.email &&
    appointment.patientEmail.toLowerCase() === String(user.email).toLowerCase(),
  );
}

function canManageAppointment(user, appointment) {
  if (!user || !appointment) return false;
  if (user.role === "admin") return true;

  if (user.role === "patient") {
    return isSameUser(user, appointment);
  }

  if (user.role === "doctor") {
    return (
      user.profileId != null &&
      Number(user.profileId) === Number(appointment.doctorId)
    );
  }

  if (user.role === "clinic_manager") {
    if (
      user.profileId != null &&
      appointment.clinicId != null &&
      Number(user.profileId) === Number(appointment.clinicId)
    ) {
      return true;
    }
    return Boolean(
      user.clinicName &&
      appointment.clinic &&
      String(user.clinicName).trim().toLowerCase() ===
        String(appointment.clinic).trim().toLowerCase(),
    );
  }

  return false;
}

async function getAppointments(req, res) {
  try {
    const user = req.user;
    if (lacksAdminAppointmentsPermission(user)) {
      return res.status(403).json({
        error: "Access denied: manage_appointments permission required",
      });
    }

    let appointments = [];

    if (user.role === "admin") {
      appointments = await getAllAppointments();
    } else if (user.role === "doctor") {
      appointments = await findAppointmentsForDoctor(user.profileId);
    } else if (user.role === "clinic_manager") {
      appointments = await findAppointmentsForClinic(
        user.profileId,
        user.clinicName,
      );
    } else {
      appointments = await findAppointmentsForPatient(user._id, user.email);
    }

    return res.status(200).json({
      count: appointments.length,
      appointments,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch appointments" });
  }
}

async function getAppointmentById(req, res) {
  try {
    if (lacksAdminAppointmentsPermission(req.user)) {
      return res.status(403).json({
        error: "Access denied: manage_appointments permission required",
      });
    }

    const appointmentId = Number(req.params.id);
    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: "Invalid appointment id" });
    }

    const appointment = await findAppointmentByNumericId(appointmentId);
    if (!appointment) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    if (!canManageAppointment(req.user, appointment)) {
      return res
        .status(403)
        .json({ error: "You cannot access this appointment" });
    }

    return res.status(200).json({ appointment });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load appointment" });
  }
}

async function getAvailability(req, res) {
  try {
    const doctorId = Number(req.query.doctorId);
    const date = normalizeDate(req.query.date);

    if (Number.isNaN(doctorId) || !date) {
      return res
        .status(400)
        .json({ error: "doctorId and a YYYY-MM-DD date are required" });
    }

    const [bookedSlots, doctor] = await Promise.all([
      findBookedSlots(doctorId, date),
      findApprovedDoctorByNumericId(doctorId),
    ]);

    if (!doctor) {
      return res.status(404).json({ error: "Approved doctor not found" });
    }

    const schedule = scheduleForDoctor(doctor);
    const clinicId = doctor.clinicId;
    let clinic = null;
    let clinicWorkingHours = null;

    if (clinicId != null) {
      clinic = await findClinicById(clinicId);
      if (clinic) {
        const { opensAtMin, closesAtMin } = parseClinicWorkingHours(
          clinic.workingHours,
        );
        clinicWorkingHours = { opensAtMin, closesAtMin };
      }
    }

    const closedDate = clinicIsClosedOn(clinic, date);
    const scheduleSlots = closedDate
      ? []
      : generateSlots(schedule, date, clinicWorkingHours);
    const bookedSet = new Set(
      bookedSlots.map(normalizeSlotLabel).filter(Boolean),
    );
    const availableSlots = scheduleSlots.filter((slot) => !bookedSet.has(slot));
    const bookedCount = bookedSlots.length;
    const duration =
      schedule.consultationDuration || DEFAULT_CONSULTATION_DURATION;

    return res.status(200).json({
      doctorId,
      date,
      day: dayKeyForDate(date),
      isWorkingDay: !closedDate && isWorkingDay(schedule, date),
      closedDate,
      closedDates:
        clinic && Array.isArray(clinic.closedDates) ? clinic.closedDates : [],
      schedule,
      scheduleSlots,
      slots: availableSlots,
      availableSlots,
      bookedSlots,
      bookedCount,
      nextQueueNumber: bookedCount + 1,
      estimatedWaitMinutes: bookedCount * duration,
      consultationMinutes: duration,
      clinicWorkingHours,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load availability" });
  }
}

async function createNewAppointment(req, res) {
  try {
    const userRole = (req.user.role || "").toLowerCase();

    if (userRole !== "patient" && userRole !== "doctor") {
      return res
        .status(403)
        .json({
          error: "Only patient or doctor accounts can book appointments",
        });
    }

    const doctorId = Number(req.body.doctorId);
    const date = normalizeDate(req.body.date);
    const timeSlot = cleanText(req.body.timeSlot);
    const reason = cleanText(req.body.reason);

    if (Number.isNaN(doctorId) || !date || !timeSlot) {
      return res.status(400).json({
        error: "doctorId, date (YYYY-MM-DD), and timeSlot are required",
      });
    }

    const doctor = await findApprovedDoctorByNumericId(doctorId);
    if (!doctor) {
      return res.status(404).json({ error: "Approved doctor not found" });
    }

    if (
      userRole === "doctor" &&
      req.user.profileId != null &&
      Number(req.user.profileId) === Number(doctor.id)
    ) {
      return res
        .status(400)
        .json({ error: "Doctors cannot book appointments with themselves" });
    }

    let clinicId = doctor.clinicId;
    let clinicName = doctor.clinic;
    if (!clinicId && doctor.clinic) {
      const foundClinic = await findClinicByName(doctor.clinic);
      if (foundClinic) {
        clinicId = foundClinic.id;
        clinicName = foundClinic.name;
      }
    }
    const clinic = clinicId != null ? await findClinicById(clinicId) : null;
    const requested = validateRequestedSlot(doctor, date, timeSlot, clinic);
    if (!requested.ok) {
      return res.status(400).json({ error: requested.error });
    }
    const scheduledTimeSlot = requested.timeSlot;

    const isConflict = await findActiveSlotConflict(
      doctor.id,
      date,
      scheduledTimeSlot,
    );
    if (isConflict) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }

    const sameDayCount = await countActiveAppointmentsForDay(doctor.id, date);
    const duration =
      requested.schedule.consultationDuration || DEFAULT_CONSULTATION_DURATION;
    const queueNumber = sameDayCount + 1;
    const lastId = await getLastAppointmentId();

    const patientName = req.user.name || "";
    const patientEmail = req.user.email || "";
    const patientPhone = req.user.phone || "";

    const appointment = await createAppointment({
      id: lastId + 1,
      patientId: req.user._id,
      patientEmail: patientEmail.toLowerCase(),
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      clinic: clinicName,
      clinicId: clinicId,
      patientName,
      date,
      timeSlot: scheduledTimeSlot,
      slotKey: buildSlotKey(doctor.id, date, scheduledTimeSlot),
      queueNumber,
      estimatedWaitMinutes: (queueNumber - 1) * duration,
      reason,
      status: "confirmed",
    });

    return res.status(201).json({
      message: "Appointment booked successfully",
      appointment,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }
    return res.status(500).json({ error: "Failed to create appointment" });
  }
}

async function cancelAppointment(req, res) {
  try {
    if (lacksAdminAppointmentsPermission(req.user)) {
      return res.status(403).json({
        error: "Access denied: manage_appointments permission required",
      });
    }

    const appointmentId = Number(req.params.id);
    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: "Invalid appointment id" });
    }

    const existing = await findAppointmentByNumericId(appointmentId);
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }
    if (!canManageAppointment(req.user, existing)) {
      return res
        .status(403)
        .json({ error: "You cannot cancel this appointment" });
    }
    if (existing.status === "cancelled") {
      return res
        .status(400)
        .json({ error: "Appointment is already cancelled" });
    }

    const appointment = await cancelAppointmentByNumericId(appointmentId);
    if (!appointment) {
      return res
        .status(409)
        .json({ error: "Appointment could not be cancelled" });
    }

    return res.status(200).json({
      message: "Appointment cancelled successfully",
      appointment,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to cancel appointment" });
  }
}

async function rescheduleAppointment(req, res) {
  try {
    if (lacksAdminAppointmentsPermission(req.user)) {
      return res.status(403).json({
        error: "Access denied: manage_appointments permission required",
      });
    }

    const appointmentId = Number(req.params.id);
    const date = normalizeDate(req.body.date);
    const timeSlot = cleanText(req.body.timeSlot);

    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: "Invalid appointment id" });
    }
    if (!date || !timeSlot) {
      return res
        .status(400)
        .json({ error: "A new date (YYYY-MM-DD) and timeSlot are required" });
    }

    const existing = await findAppointmentByNumericId(appointmentId);
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }
    if (!canManageAppointment(req.user, existing)) {
      return res
        .status(403)
        .json({ error: "You cannot reschedule this appointment" });
    }
    if (existing.status === "cancelled") {
      return res
        .status(400)
        .json({ error: "Cancelled appointments cannot be rescheduled" });
    }
    const doctor = await findApprovedDoctorByNumericId(existing.doctorId);
    if (!doctor) {
      return res.status(404).json({ error: "Approved doctor not found" });
    }
    let updateClinicId = doctor.clinicId;
    let updateClinicName = doctor.clinic;
    if (!updateClinicId && doctor.clinic) {
      const foundClinic = await findClinicByName(doctor.clinic);
      if (foundClinic) {
        updateClinicId = foundClinic.id;
        updateClinicName = foundClinic.name;
      }
    }
    const clinic =
      updateClinicId != null ? await findClinicById(updateClinicId) : null;

    const requested = validateRequestedSlot(doctor, date, timeSlot, clinic);
    if (!requested.ok) {
      return res.status(400).json({ error: requested.error });
    }
    const scheduledTimeSlot = requested.timeSlot;

    if (existing.date === date && existing.timeSlot === scheduledTimeSlot) {
      return res
        .status(400)
        .json({ error: "The new slot is the same as the current slot" });
    }

    const isConflict = await findActiveSlotConflict(
      existing.doctorId,
      date,
      scheduledTimeSlot,
      appointmentId,
    );
    if (isConflict) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }

    const sameDayCount = await countActiveAppointmentsForDay(
      existing.doctorId,
      date,
      appointmentId,
    );
    const duration =
      requested.schedule.consultationDuration || DEFAULT_CONSULTATION_DURATION;
    const queueNumber = sameDayCount + 1;

    const appointment = await rescheduleAppointmentByNumericId(appointmentId, {
      date,
      timeSlot: scheduledTimeSlot,
      slotKey: buildSlotKey(existing.doctorId, date, scheduledTimeSlot),
      queueNumber,
      estimatedWaitMinutes: (queueNumber - 1) * duration,
      status: "rescheduled",
    });

    if (!appointment) {
      return res
        .status(409)
        .json({ error: "Appointment could not be rescheduled" });
    }

    return res.status(200).json({
      message: "Appointment rescheduled successfully",
      appointment,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }
    return res.status(500).json({ error: "Failed to reschedule appointment" });
  }
}

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

function normalizeTargetStatus(value) {
  const status = cleanText(value).toLowerCase();
  return status === "confirmed" || status === "cancelled" ? status : "";
}

async function resolvePatientForAdmin(body) {
  const patientId = cleanText(body.patientId);

  if (patientId) {
    if (!OBJECT_ID_RE.test(patientId)) {
      return { error: "Invalid patient id", status: 400 };
    }
    const user = await findUserById(patientId);
    if (!user || user.role !== "patient") {
      return { error: "Patient not found", status: 404 };
    }
    return { patient: user };
  }

  const email = cleanText(body.patientEmail).toLowerCase();
  if (email) {
    const user = await findUserByEmail(email);
    if (!user || user.role !== "patient") {
      return { error: "Patient not found", status: 404 };
    }
    return { patient: user };
  }

  return { error: "Select a registered patient", status: 400 };
}

async function createAdminAppointment(req, res) {
  try {
    const doctorId = Number(req.body.doctorId);
    const date = normalizeDate(req.body.date);
    const timeSlot = cleanText(req.body.timeSlot);
    const reason = cleanText(req.body.reason);

    if (Number.isNaN(doctorId) || !date || !timeSlot) {
      return res.status(400).json({
        error: "doctorId, date (YYYY-MM-DD), and timeSlot are required",
      });
    }

    const patientResult = await resolvePatientForAdmin(req.body);
    if (patientResult.error) {
      return res
        .status(patientResult.status || 400)
        .json({ error: patientResult.error });
    }
    const patient = patientResult.patient;

    const doctor = await findApprovedDoctorByNumericId(doctorId);
    if (!doctor) {
      return res.status(404).json({ error: "Approved doctor not found" });
    }
    let adminClinicId = doctor.clinicId;
    let adminClinicName = doctor.clinic;
    if (!adminClinicId && doctor.clinic) {
      const foundClinic = await findClinicByName(doctor.clinic);
      if (foundClinic) {
        adminClinicId = foundClinic.id;
        adminClinicName = foundClinic.name;
      }
    }
    const clinic =
      adminClinicId != null ? await findClinicById(adminClinicId) : null;

    const requested = validateRequestedSlot(doctor, date, timeSlot, clinic);
    if (!requested.ok) {
      return res.status(400).json({ error: requested.error });
    }
    const scheduledTimeSlot = requested.timeSlot;

    const isConflict = await findActiveSlotConflict(
      doctor.id,
      date,
      scheduledTimeSlot,
    );
    if (isConflict) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }

    const sameDayCount = await countActiveAppointmentsForDay(doctor.id, date);
    const duration =
      requested.schedule.consultationDuration || DEFAULT_CONSULTATION_DURATION;
    const queueNumber = sameDayCount + 1;
    const lastId = await getLastAppointmentId();

    const appointment = await createAppointment({
      id: lastId + 1,
      patientId: patient._id,
      patientEmail: cleanText(patient.email).toLowerCase(),
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      clinic: adminClinicName,
      clinicId: adminClinicId,
      patientName: cleanText(patient.name) || "Patient",
      date,
      timeSlot: scheduledTimeSlot,
      slotKey: buildSlotKey(doctor.id, date, scheduledTimeSlot),
      queueNumber,
      estimatedWaitMinutes: (queueNumber - 1) * duration,
      reason,
      status: "confirmed",
    });

    return res.status(201).json({
      message: "Appointment created successfully",
      appointment,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }
    return res.status(500).json({ error: "Failed to create appointment" });
  }
}

async function updateAppointmentStatus(req, res) {
  try {
    const appointmentId = Number(req.params.id);
    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: "Invalid appointment id" });
    }

    const targetStatus = normalizeTargetStatus(req.body.status);
    if (!targetStatus) {
      return res.status(400).json({
        error: "Status must be either confirmed or cancelled",
      });
    }

    const existing = await findAppointmentByNumericId(appointmentId);
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    if (targetStatus === "cancelled") {
      if (existing.status === "cancelled") {
        return res.status(200).json({
          message: "Appointment is already cancelled",
          appointment: existing,
        });
      }

      const appointment = await cancelAppointmentByNumericId(appointmentId);
      if (!appointment) {
        return res
          .status(409)
          .json({ error: "Appointment could not be cancelled" });
      }

      return res.status(200).json({
        message: "Appointment cancelled successfully",
        appointment,
      });
    }

    if (existing.status === "confirmed") {
      return res.status(200).json({
        message: "Appointment is already confirmed",
        appointment: existing,
      });
    }

    if (existing.status !== "cancelled") {
      const appointment = await updateAppointmentByNumericId(appointmentId, {
        status: "confirmed",
      });
      return res.status(200).json({
        message: "Appointment confirmed successfully",
        appointment,
      });
    }

    const doctor = await findApprovedDoctorByNumericId(existing.doctorId);
    if (!doctor) {
      return res.status(404).json({ error: "Approved doctor not found" });
    }
    let updateClinicId = doctor.clinicId;
    let updateClinicName = doctor.clinic;
    if (!updateClinicId && doctor.clinic) {
      const foundClinic = await findClinicByName(doctor.clinic);
      if (foundClinic) {
        updateClinicId = foundClinic.id;
        updateClinicName = foundClinic.name;
      }
    }
    const clinic =
      updateClinicId != null ? await findClinicById(updateClinicId) : null;

    const requested = validateRequestedSlot(
      doctor,
      existing.date,
      existing.timeSlot,
      clinic,
    );
    if (!requested.ok) {
      return res.status(400).json({ error: requested.error });
    }
    const scheduledTimeSlot = requested.timeSlot;

    const isConflict = await findActiveSlotConflict(
      existing.doctorId,
      existing.date,
      scheduledTimeSlot,
      appointmentId,
    );
    if (isConflict) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }

    const sameDayCount = await countActiveAppointmentsForDay(
      existing.doctorId,
      existing.date,
      appointmentId,
    );
    const duration =
      requested.schedule.consultationDuration || DEFAULT_CONSULTATION_DURATION;
    const queueNumber = sameDayCount + 1;

    const appointment = await updateAppointmentByNumericId(appointmentId, {
      status: "confirmed",
      timeSlot: scheduledTimeSlot,
      slotKey: buildSlotKey(
        existing.doctorId,
        existing.date,
        scheduledTimeSlot,
      ),
      queueNumber,
      estimatedWaitMinutes: (queueNumber - 1) * duration,
    });

    if (!appointment) {
      return res
        .status(409)
        .json({ error: "Appointment could not be confirmed" });
    }

    return res.status(200).json({
      message: "Appointment confirmed successfully",
      appointment,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }
    return res
      .status(500)
      .json({ error: "Failed to update appointment status" });
  }
}

const APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
  "checked_in",
  "in_consultation",
  "completed",
  "cancelled",
  "rescheduled",
];

async function updateDoctorAppointmentStatus(req, res) {
  try {
    if (lacksAdminAppointmentsPermission(req.user)) {
      return res.status(403).json({
        error: "Access denied: manage_appointments permission required",
      });
    }

    const appointmentId = Number(req.params.id);
    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: "Invalid appointment id" });
    }

    const role = (req.user && req.user.role) || "";
    if (role !== "admin" && role !== "doctor" && role !== "clinic_manager") {
      return res.status(403).json({
        error:
          "Only doctors, clinic managers and admins can update appointment status",
      });
    }

    const targetStatus = cleanText(req.body.status).toLowerCase();
    if (!APPOINTMENT_STATUSES.includes(targetStatus)) {
      return res.status(400).json({ error: "Invalid appointment status" });
    }

    const existing = await findAppointmentByNumericId(appointmentId);
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }
    if (!canManageAppointment(req.user, existing)) {
      return res
        .status(403)
        .json({ error: "You cannot update this appointment" });
    }
    if (existing.status === targetStatus) {
      return res.status(200).json({
        message: "Appointment status is already up to date",
        appointment: existing,
      });
    }

    if (targetStatus === "cancelled") {
      const appointment = await cancelAppointmentByNumericId(appointmentId);
      if (!appointment) {
        return res
          .status(409)
          .json({ error: "Appointment could not be cancelled" });
      }
      return res.status(200).json({
        message: "Appointment cancelled successfully",
        appointment,
      });
    }

    if (targetStatus === "completed") {
      const appointment = await updateAppointmentByNumericId(appointmentId, {
        status: "completed",
      });
      if (!appointment) {
        return res
          .status(409)
          .json({ error: "Appointment could not be completed" });
      }
      return res.status(200).json({
        message: "Appointment marked as completed successfully",
        appointment,
      });
    }

    if (existing.status === "cancelled") {
      const doctor = await findApprovedDoctorByNumericId(existing.doctorId);
      if (!doctor) {
        return res.status(404).json({ error: "Approved doctor not found" });
      }
      let cancelClinicId = doctor.clinicId;
      let cancelClinicName = doctor.clinic;
      if (!cancelClinicId && doctor.clinic) {
        const foundClinic = await findClinicByName(doctor.clinic);
        if (foundClinic) {
          cancelClinicId = foundClinic.id;
          cancelClinicName = foundClinic.name;
        }
      }
      const clinic =
        cancelClinicId != null ? await findClinicById(cancelClinicId) : null;
      const requested = validateRequestedSlot(
        doctor,
        existing.date,
        existing.timeSlot,
        clinic,
      );
      if (!requested.ok) {
        return res.status(400).json({ error: requested.error });
      }
      const conflict = await findActiveSlotConflict(
        existing.doctorId,
        existing.date,
        requested.timeSlot,
        appointmentId,
      );
      if (conflict) {
        return res.status(409).json({
          error: "This time slot is already booked for this doctor",
        });
      }
      const sameDayCount = await countActiveAppointmentsForDay(
        existing.doctorId,
        existing.date,
        appointmentId,
      );
      const duration =
        requested.schedule.consultationDuration ||
        DEFAULT_CONSULTATION_DURATION;
      const queueNumber = sameDayCount + 1;
      const appointment = await updateAppointmentByNumericId(appointmentId, {
        status: targetStatus,
        timeSlot: requested.timeSlot,
        slotKey: buildSlotKey(
          existing.doctorId,
          existing.date,
          requested.timeSlot,
        ),
        queueNumber,
        estimatedWaitMinutes: (queueNumber - 1) * duration,
      });
      if (!appointment) {
        return res
          .status(409)
          .json({ error: "Appointment could not be updated" });
      }
      return res.status(200).json({
        message: "Appointment status updated successfully",
        appointment,
      });
    }

    const appointment = await updateAppointmentByNumericId(appointmentId, {
      status: targetStatus,
    });
    if (!appointment) {
      return res
        .status(409)
        .json({ error: "Appointment could not be updated" });
    }
    return res.status(200).json({
      message: "Appointment status updated successfully",
      appointment,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor",
      });
    }
    return res
      .status(500)
      .json({ error: "Failed to update appointment status" });
  }
}

async function updateAppointmentNotes(req, res) {
  try {
    if (lacksAdminAppointmentsPermission(req.user)) {
      return res.status(403).json({
        error: "Access denied: manage_appointments permission required",
      });
    }

    const appointmentId = Number(req.params.id);
    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: "Invalid appointment id" });
    }

    const role = (req.user && req.user.role) || "";
    if (role !== "admin" && role !== "doctor" && role !== "clinic_manager") {
      return res.status(403).json({
        error:
          "Only doctors, clinic managers and admins can save consultation notes",
      });
    }

    const notes = cleanText(req.body.notes);
    const diagnosis = cleanText(req.body.diagnosis);
    const treatment = cleanText(req.body.treatment);
    if (!notes) {
      return res.status(400).json({ error: "Consultation notes are required" });
    }

    const existing = await findAppointmentByNumericId(appointmentId);
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }
    if (!canManageAppointment(req.user, existing)) {
      return res
        .status(403)
        .json({ error: "You cannot update this appointment" });
    }

    const updateData = { notes };
    if (notes && existing.status !== "completed") {
      updateData.status = "completed";
    }
    if (diagnosis) updateData.diagnosis = diagnosis;
    if (treatment) updateData.treatment = treatment;

    const appointment = await updateAppointmentByNumericId(
      appointmentId,
      updateData,
    );
    if (!appointment) {
      return res
        .status(409)
        .json({ error: "Appointment could not be updated" });
    }

    return res.status(200).json({
      message: "Consultation notes saved successfully",
      appointment,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to save consultation notes" });
  }
}

async function deleteAppointment(req, res) {
  try {
    const appointmentId = Number(req.params.id);
    if (Number.isNaN(appointmentId)) {
      return res.status(400).json({ error: "Invalid appointment id" });
    }

    const existing = await findAppointmentByNumericId(appointmentId);
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    await deleteAppointmentByNumericId(appointmentId);

    return res.status(200).json({
      message: "Appointment deleted successfully",
      id: appointmentId,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete appointment" });
  }
}

module.exports = {
  getAppointments,
  getAppointmentById,
  getAvailability,
  createNewAppointment,
  createAdminAppointment,
  updateAppointmentStatus,
  updateDoctorAppointmentStatus,
  updateAppointmentNotes,
  deleteAppointment,
  cancelAppointment,
  rescheduleAppointment,
};
