const BOOKING_NOTICE_KEY = 'docfinder_booking_notice';

export const BOOKINGS_ROUTE = '/patient-profile?booked=1#bookings';

export function rememberBookingConfirmation(booking) {
  if (!booking || typeof booking !== 'object') return;

  try {
    sessionStorage.setItem(
      BOOKING_NOTICE_KEY,
      JSON.stringify({
        id: booking.id != null ? String(booking.id) : '',
        doctorName: booking.doctorName || '',
        dateISO: booking.dateISO || booking.date || '',
        dayLabel: booking.dayLabel || '',
        time: booking.time || booking.timeSlot || '',
      })
    );
  } catch {
    return;
  }
}

export function readBookingConfirmation() {
  try {
    const raw = sessionStorage.getItem(BOOKING_NOTICE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearBookingConfirmation() {
  try {
    sessionStorage.removeItem(BOOKING_NOTICE_KEY);
  } catch {
    return;
  }
}

export function bookingConfirmationText(booking) {
  if (!booking) return 'Your appointment is confirmed.';

  const doctor = booking.doctorName ? ` with ${booking.doctorName}` : '';
  const when = [booking.dayLabel || booking.dateISO, booking.time]
    .filter(Boolean)
    .join(' at ');

  return when
    ? `Appointment${doctor} is confirmed for ${when}.`
    : `Appointment${doctor} is confirmed.`;
}

function bookingKeys(booking) {
  if (!booking || typeof booking !== 'object') return [];

  const rawId = booking.id != null ? String(booking.id).trim() : '';
  const doctorId = booking.doctorId != null ? String(booking.doctorId).trim() : '';
  const date = booking.dateISO || booking.date || '';
  const time = booking.time || booking.timeSlot || '';

  const keys = [];
  if (rawId) keys.push(`id:${rawId}`);
  if (doctorId && date && time) keys.push(`slot:${doctorId}|${date}|${time}`);
  return keys;
}

function statusRank(booking) {
  const status = String(booking.status || '').toLowerCase();
  if (status === 'cancelled') return 3;
  if (status === 'completed' || status === 'past') return 2;
  return 1;
}

export function mergeBookings(remoteBookings, localBookings, pinId) {
  const merged = new Map();
  const seen = new Set();

  const add = (booking) => {
    if (!booking || typeof booking !== 'object') return;
    const keys = bookingKeys(booking);
    if (!keys.length) return;
    if (keys.some((key) => seen.has(key))) return;
    keys.forEach((key) => seen.add(key));
    merged.set(keys[0], booking);
  };

  (Array.isArray(remoteBookings) ? remoteBookings : []).forEach(add);
  (Array.isArray(localBookings) ? localBookings : []).forEach(add);

  const pin = pinId != null ? String(pinId) : '';
  const list = Array.from(merged.values());

  list.sort((a, b) => {
    const aPinned = pin !== '' && String(a.id) === pin;
    const bPinned = pin !== '' && String(b.id) === pin;
    if (aPinned !== bPinned) return aPinned ? -1 : 1;

    const rankDiff = statusRank(a) - statusRank(b);
    if (rankDiff !== 0) return rankDiff;

    const aWhen = `${a.dateISO || a.date || ''}${a.time || a.timeSlot || ''}`;
    const bWhen = `${b.dateISO || b.date || ''}${b.time || b.timeSlot || ''}`;
    return aWhen.localeCompare(bWhen);
  });

  return list;
}
