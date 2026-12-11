import { API_BASE_URL } from './apiConfig';
import { getAuthToken } from '../utils/patientAuth';
import { TITLES } from '../pages/data/docfinderData';
import { fetchDoctors, resolveImageSrc } from './catalogApi';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

let doctorsByIdPromise = null;

function doctorsById() {
  if (!doctorsByIdPromise) {
    doctorsByIdPromise = fetchDoctors()
      .then((doctors) => {
        const index = new Map();
        doctors.forEach((doctor) => index.set(String(doctor.id), doctor));
        return index;
      })
      .catch(() => {
        doctorsByIdPromise = null;
        return new Map();
      });
  }
  return doctorsByIdPromise;
}

async function attachDoctorProfiles(appointments) {
  if (!appointments.length) return appointments;

  const index = await doctorsById();
  if (index.size === 0) return appointments;

  return appointments.map((appointment) => {
    const doctor = index.get(String(appointment.doctorId));
    if (!doctor) return appointment;
    return {
      ...appointment,
      doctorImage: appointment.doctorImage || doctor.image || '',
      doctorGender: appointment.doctorGender || doctor.gender || '',
    };
  });
}

function cleanText(value) {
  return value == null ? '' : String(value).trim();
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseDateParts(dateISO) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanText(dateISO));
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseTimeSlot(timeSlot) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(cleanText(timeSlot));
  if (!match) return null;
  let hours = Number(match[1]) % 12;
  if (/pm/i.test(match[3])) hours += 12;
  return { hours, minutes: Number(match[2]) };
}

function appointmentMoment(dateISO, timeSlot) {
  const date = parseDateParts(dateISO);
  if (!date) return null;
  const time = parseTimeSlot(timeSlot);
  if (!time) {
    date.setHours(23, 59, 59, 999);
    return date;
  }
  date.setHours(time.hours, time.minutes, 0, 0);
  return date;
}

export function normalizeAppointment(raw) {
  const source = raw || {};
  const dateISO = cleanText(source.dateISO) || cleanText(source.date);
  const dateParts = parseDateParts(dateISO);
  const timeSlot = cleanText(source.timeSlot) || cleanText(source.time);
  const status = cleanText(source.status).toLowerCase();
  const cancelled = status === 'cancelled';
  const completed = status === 'completed';
  const rescheduled = status === 'rescheduled';
  const moment = appointmentMoment(dateISO, timeSlot);
  const past = !cancelled && !completed && moment ? moment.getTime() < Date.now() : false;
  const specialty = cleanText(source.specialty) || 'Consultation';

  const groupFromSource = cleanText(source.statusGroup);
  const statusGroup = cancelled
    ? 'cancelled'
    : completed
      ? 'past'
      : groupFromSource || (past ? 'past' : 'upcoming');

  const labelFromSource = cleanText(source.statusLabel);
  let statusLabel = labelFromSource || 'Confirmed';
  if (rescheduled) statusLabel = 'Rescheduled';
  if (completed || past) statusLabel = 'Completed';
  if (status === 'pending') statusLabel = 'Pending';
  if (status === 'checked_in') statusLabel = 'Checked In';
  if (status === 'in_consultation') statusLabel = 'In Consultation';
  if (cancelled) statusLabel = 'Cancelled';

  return {
    ...source,
    backend: true,
    id: source.id != null ? source.id : source._id,
    doctorId: source.doctorId != null ? Number(source.doctorId) : null,
    patientId: source.patientId || null,
    patientName: cleanText(source.patientName),
    doctorName: cleanText(source.doctorName) || `Doctor #${source.doctorId || 1}`,
    specialty,
    title: cleanText(source.title) || TITLES[specialty] || specialty,
    clinic: cleanText(source.clinic) || 'DocFinder Clinic',
    clinicId: source.clinicId != null ? Number(source.clinicId) : null,
    dateISO,
    date: dateISO,
    time: timeSlot,
    timeSlot,
    dayName: dateParts ? DAYS[dateParts.getDay()] : cleanText(source.dayName) || 'SAT',
    dayNumber: dateParts
      ? String(dateParts.getDate()).padStart(2, '0')
      : cleanText(source.dayNumber) || '01',
    month: dateParts ? MONTHS[dateParts.getMonth()] : cleanText(source.month) || 'Jan',
    dayLabel: dateParts
      ? `${DAYS[dateParts.getDay()]}, ${dateParts.getDate()} ${MONTHS[dateParts.getMonth()]} ${dateParts.getFullYear()}`
      : cleanText(source.dayLabel),
    status,
    statusGroup,
    statusLabel,
    queueNumber: source.queueNumber != null ? toNumber(source.queueNumber, null) : null,
    estimatedWaitMinutes: toNumber(source.estimatedWaitMinutes, 0),
    reason: cleanText(source.reason),
    price: source.price != null ? toNumber(source.price, 0) : null,
    doctorImage: resolveImageSrc(source.doctorImage || source.avatar || source.image, ''),
    doctorGender: cleanText(source.doctorGender || source.gender).toLowerCase(),
    diagnosis: cleanText(source.diagnosis),
    medications: cleanText(source.medications),
    advice: cleanText(source.advice),
  };
}

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    const networkError = new Error('Could not reach the DocFinder server.');
    networkError.isNetworkError = true;
    throw networkError;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function listFrom(data, key) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data[key])) return data[key];
  return [];
}

export function isBackendAppointmentId(id) {
  return /^\d+$/.test(String(id == null ? '' : id));
}

export async function fetchMyAppointments() {
  const data = await request('/appointments');
  const list = listFrom(data, 'appointments').map(normalizeAppointment);
  return attachDoctorProfiles(list);
}

export async function fetchAppointmentById(id) {
  const data = await request(`/appointments/${id}`);
  const raw = data && (data.appointment || data);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Appointment not found');
  }
  const [appointment] = await attachDoctorProfiles([normalizeAppointment(raw)]);
  return appointment;
}

export async function createAppointment(payload) {
  const data = await request('/appointments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return normalizeAppointment(data.appointment || data);
}

export async function cancelAppointmentApi(id) {
  const data = await request(`/appointments/${id}/cancel`, { method: 'PATCH' });
  return normalizeAppointment(data.appointment || data);
}

export async function rescheduleAppointmentApi(id, payload) {
  const data = await request(`/appointments/${id}/reschedule`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return normalizeAppointment(data.appointment || data);
}

export async function fetchDoctorAvailability(doctorId, date) {
  const data = await request(
    `/appointments/availability?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`
  );
  const slots = Array.isArray(data.slots)
    ? data.slots
    : Array.isArray(data.availableSlots)
      ? data.availableSlots
      : [];

  const clinicWorkingHours = data.clinicWorkingHours || null;

  return {
    slots,
    availableSlots: slots,
    scheduleSlots: Array.isArray(data.scheduleSlots) ? data.scheduleSlots : [],
    bookedSlots: Array.isArray(data.bookedSlots) ? data.bookedSlots : [],
    isWorkingDay: data.isWorkingDay !== false,
    schedule: data.schedule || null,
    clinicWorkingHours,
    bookedCount: toNumber(data.bookedCount, 0),
    nextQueueNumber: toNumber(data.nextQueueNumber, 1),
    estimatedWaitMinutes: toNumber(data.estimatedWaitMinutes, 0),
    consultationMinutes: toNumber(data.consultationMinutes, 30),
  };
}
