import { SPECIALTIES, TITLES, getDocFinderData } from '../pages/data/docfinderData';
import { API_BASE_URL } from './apiConfig';
import { getAuthToken } from '../utils/patientAuth';

const CLINIC_IMAGE_FALLBACK = '/photos/clinic.jpeg';
const CLINIC_COLORS = ['blue', 'green', 'purple', 'red'];
const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function cleanText(value) {
  return value == null ? '' : String(value).trim();
}

function isPlaceholderImage(value, kind) {
  const src = cleanText(value);
  if (!src) return true;
  return new RegExp(`default-${kind}`, 'i').test(src) || /default-avatar/i.test(src);
}

export function resolveImageSrc(value, fallback = '') {
  if (isPlaceholderImage(value, 'doctor') || isPlaceholderImage(value, 'clinic')) {
    return fallback;
  }

  const src = cleanText(value);
  if (!src) return fallback;
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  return `/${src.replace(/^\/+/, '')}`;
}

function firstAddressPart(address) {
  const text = cleanText(address);
  if (!text) return '';
  return text.split(',')[0].trim();
}

function matchesSpecialty(name) {
  const target = cleanText(name).toLowerCase();
  return SPECIALTIES.find((item) => item.name.toLowerCase() === target) || null;
}

export function normalizeSpecialty(raw) {
  const name = cleanText(raw && (raw.name || raw.specialty || raw));
  const local = matchesSpecialty(name);

  return {
    name: name || 'General',
    count: toNumber(raw && raw.count, 0),
    icon: (raw && raw.icon) || (local && local.icon) || 'stethoscope',
    desc: (raw && raw.desc) || (local && local.desc) || `Find trusted ${name || 'medical'} specialists.`,
  };
}

function extractClinicReviewsList(source) {
  if (Array.isArray(source.reviewsList)) return source.reviewsList;
  if (Array.isArray(source.clinicReviews)) return source.clinicReviews;
  if (Array.isArray(source.reviews)) return source.reviews;
  return [];
}

export function normalizeClinic(raw, index = 0) {
  const source = raw || {};
  const city = cleanText(source.location) || cleanText(source.city) || 'Cairo';
  const address = cleanText(source.address);
  const reviewsList = extractClinicReviewsList(source);
  const reviewsCount = toNumber(
    source.reviewsCount != null
      ? source.reviewsCount
      : Array.isArray(source.reviews)
        ? source.reviews.length
        : source.reviews,
    reviewsList.length
  );

  return {
    id: source.id != null ? source.id : source._id != null ? source._id : `clinic-${index}`,
    name: cleanText(source.name) || 'Unnamed Clinic',
    city,
    location: city,
    area: cleanText(source.area) || firstAddressPart(address),
    address,
    phone: cleanText(source.phone),
    hours:
      cleanText(source.workingHours) ||
      cleanText(source.hours) ||
      'Hours not provided',
    workingHours: cleanText(source.workingHours) || cleanText(source.hours),
    workingDays: Array.isArray(source.workingDays) ? source.workingDays : [],
    approved: source.approved !== false,
    status:
      cleanText(source.status) ||
      (source.approved === false ? 'pending' : 'approved'),
    rating: toNumber(source.averageRating != null ? source.averageRating : source.rating, 0),
    reviews: reviewsCount,
    reviewsList,
    color: cleanText(source.color) || CLINIC_COLORS[index % CLINIC_COLORS.length],
    mapUrl: cleanText(source.mapUrl),
    image: resolveImageSrc(source.image || source.avatar, CLINIC_IMAGE_FALLBACK),
  };
}

function deriveScheduleAvailability(schedule, availableSlots) {
  const workingDays = Array.isArray(schedule?.workingDays) ? schedule.workingDays : [];
  if (workingDays.length > 0) {
    const allowed = new Set(workingDays.map((day) => String(day).trim().toLowerCase()));
    const now = new Date();
    const todayKey = DAY_KEYS[now.getDay()].toLowerCase();
    const result = [];

    if (allowed.has(todayKey)) {
      result.push('today');
    }

    const daysUntilWeekEnd = 6 - now.getDay();
    let worksThisWeek = false;
    for (let offset = 0; offset <= daysUntilWeekEnd; offset += 1) {
      const check = new Date(now);
      check.setDate(now.getDate() + offset);
      if (allowed.has(DAY_KEYS[check.getDay()].toLowerCase())) {
        worksThisWeek = true;
        break;
      }
    }
    if (worksThisWeek) {
      result.push('week');
    }

    result.push('next');
    return result;
  }

  return availableSlots.length ? ['today', 'week', 'next'] : [];
}

export function normalizeDoctor(raw) {
  const source = raw || {};
  const specialty = cleanText(source.specialty) || 'General';
  const clinic = cleanText(source.clinic) || cleanText(source.clinicName);
  const availableSlots = Array.isArray(source.availableSlots) ? source.availableSlots : [];
  const schedule =
    source.schedule && typeof source.schedule === 'object'
      ? {
          workingDays: Array.isArray(source.schedule.workingDays)
            ? source.schedule.workingDays
            : [],
          startTime: cleanText(source.schedule.startTime),
          endTime: cleanText(source.schedule.endTime),
          consultationDuration: toNumber(
            source.schedule.consultationDuration,
            toNumber(source.duration, 30)
          ),
        }
      : null;
  const slots = Array.isArray(source.slots)
    ? source.slots
    : deriveScheduleAvailability(schedule, availableSlots);

  return {
    id: source.id != null ? source.id : source._id,
    name: cleanText(source.name) || 'Doctor',
    specialty,
    title: cleanText(source.title) || TITLES[specialty] || specialty,
    gender: cleanText(source.gender).toLowerCase(),
    clinic,
    clinicId: source.clinicId != null && source.clinicId !== '' ? source.clinicId : null,
    city: cleanText(source.city) || cleanText(source.location) || 'Cairo',
    area: cleanText(source.area) || cleanText(source.location) || cleanText(source.city) || '',
    location: cleanText(source.location) || cleanText(source.city) || 'Cairo',
    rating: toNumber(source.rating, 0),
    reviews: toNumber(source.reviews != null ? source.reviews : source.reviewsCount, 0),
    experience: toNumber(source.experienceYears != null ? source.experienceYears : source.experience, 0),
    price: toNumber(source.consultationFee != null ? source.consultationFee : source.price, 0),
    duration: toNumber(source.duration, 30),
    tags: toList(source.tags),
    languages: toList(source.languages),
    about: cleanText(source.about),
    schedule,
    slots,
    availableSlots,
    image: resolveImageSrc(
      !isPlaceholderImage(source.avatar, 'doctor')
        ? source.avatar
        : source.image || source.avatar,
      ''
    ),
    approved: source.approved !== false,
  };
}

async function request(endpoint, { includeAuth = false } = {}) {
  const token = includeAuth ? getAuthToken() : '';
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) {
    const error = new Error(`Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return response.json().catch(() => ({}));
}

function listFrom(data, key) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data[key])) return data[key];
  return [];
}

export async function fetchClinics() {
  const data = await request('/clinics');
  return listFrom(data, 'clinics').map((clinic, index) => normalizeClinic(clinic, index));
}

export async function fetchClinicById(id) {
  const data = await request(`/clinics/${id}`, { includeAuth: true });
  const raw = data && (data.clinic || data);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Clinic not found');
  }
  return normalizeClinic(raw);
}

export async function fetchDoctors() {
  const data = await request('/doctors');
  return listFrom(data, 'doctors')
    .map(normalizeDoctor)
    .filter((doctor) => doctor.approved !== false);
}

export async function fetchDoctorById(id) {
  const data = await request(`/doctors/${id}`, { includeAuth: true });
  const raw = data && (data.doctor || data);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Doctor not found');
  }
  return normalizeDoctor(raw);
}

export async function fetchSpecialties() {
  const data = await request('/doctors/specialties');
  return listFrom(data, 'specialties').map(normalizeSpecialty);
}

export function getLocalCatalogFallback() {
  const data = getDocFinderData();
  return {
    clinics: data.clinics.map((clinic, index) => normalizeClinic(clinic, index)),
    doctors: data.doctors.map(normalizeDoctor).filter((doctor) => doctor.approved !== false),
    specialties: data.specialties.map(normalizeSpecialty),
  };
}

export async function loadCatalog() {
  const fallback = getLocalCatalogFallback();

  const [clinicsResult, doctorsResult, specialtiesResult] = await Promise.allSettled([
    fetchClinics(),
    fetchDoctors(),
    fetchSpecialties(),
  ]);

  const clinics =
    clinicsResult.status === 'fulfilled' ? clinicsResult.value : fallback.clinics;

  const doctors =
    doctorsResult.status === 'fulfilled'
      ? doctorsResult.value.filter((doctor) => doctor.approved !== false)
      : fallback.doctors.filter((doctor) => doctor.approved !== false);

  const specialties =
    specialtiesResult.status === 'fulfilled'
      ? specialtiesResult.value
      : fallback.specialties;

  return { clinics, doctors, specialties };
}