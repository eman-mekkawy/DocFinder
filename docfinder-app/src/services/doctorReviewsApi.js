import { API_BASE_URL } from './apiConfig';

function cleanText(value) {
  return value == null ? '' : String(value).trim();
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeDoctorReview(raw, index = 0) {
  const source = raw || {};
  const patientName = cleanText(source.patientName) || cleanText(source.name) || 'Patient';
  const patientAvatar = cleanText(source.patientAvatar) || cleanText(source.avatar);

  return {
    id: source._id || source.id || `review-${index}`,
    doctorId: source.doctorId != null ? toNumber(source.doctorId, null) : null,
    patientName,
    name: patientName,
    patientAvatar,
    avatar: patientAvatar,
    rating: toNumber(source.rating, 0),
    text: cleanText(source.text),
    dateISO: cleanText(source.dateISO) || new Date().toISOString(),
  };
}

export async function fetchDoctorReviews(doctorId) {
  const response = await fetch(`${API_BASE_URL}/doctors/${encodeURIComponent(doctorId)}/reviews`);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  const list = Array.isArray(data?.reviews)
    ? data.reviews
    : Array.isArray(data)
      ? data
      : [];

  return list.map((review, index) => normalizeDoctorReview(review, index));
}
