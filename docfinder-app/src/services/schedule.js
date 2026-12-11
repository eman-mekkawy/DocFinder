// Shared helpers for doctor schedules. Times are stored in the database as
// 24-hour `HH:mm` strings, while appointment slots keep the existing
// `hh:mm AM/PM` display format used across the app.

const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DEFAULT_WORKING_DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const DEFAULT_START_TIME = '09:00';
const DEFAULT_END_TIME = '17:00';
const DEFAULT_CONSULTATION_DURATION = 30;

const DAY_ALIASES = {
  sun: 'Sun',
  sunday: 'Sun',
  mon: 'Mon',
  monday: 'Mon',
  tue: 'Tue',
  tues: 'Tue',
  tuesday: 'Tue',
  wed: 'Wed',
  wednesday: 'Wed',
  thu: 'Thu',
  thur: 'Thu',
  thurs: 'Thu',
  thursday: 'Thu',
  fri: 'Fri',
  friday: 'Fri',
  sat: 'Sat',
  saturday: 'Sat',
};

function cleanText(value) {
  return value == null ? '' : String(value).trim();
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function normalizeDay(value) {
  const key = cleanText(value).toLowerCase();
  return DAY_ALIASES[key] || null;
}

/**
 * Converts either `HH:mm` or `hh:mm AM/PM` into minutes after midnight.
 */
function timeToMinutes(value) {
  const text = cleanText(value);
  if (!text) return null;

  const twelveHour = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(text);
  if (twelveHour) {
    let hours = Number(twelveHour[1]) % 12;
    if (/pm/i.test(twelveHour[3])) hours += 12;
    const minutes = Number(twelveHour[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  const twentyFourHour = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (twentyFourHour) {
    const hours = Number(twentyFourHour[1]);
    const minutes = Number(twentyFourHour[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  return null;
}

function minutesToTime(minutes) {
  const total = ((Number(minutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

/**
 * Formats minutes after midnight as `hh:mm AM/PM`, which is the format used
 * by stored appointments, seed data and the booking UI.
 */
function minutesToSlotLabel(minutes) {
  const total = ((Number(minutes) % 1440) + 1440) % 1440;
  let hours = Math.floor(total / 60);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${pad2(hours)}:${pad2(total % 60)} ${suffix}`;
}

function normalizeSlotLabel(value) {
  const minutes = timeToMinutes(value);
  return minutes == null ? '' : minutesToSlotLabel(minutes);
}

function dayKeyForDate(dateISO) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanText(dateISO));
  if (!match) return null;

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
    0,
    0,
    0
  );
  if (Number.isNaN(date.getTime())) return null;
  return DAY_KEYS[date.getDay()];
}

/**
 * Parses a clinic workingHours string like "09:00 AM - 09:00 PM"
 * and returns { opensAtMin, closesAtMin }.
 */
function parseClinicWorkingHours(workingHoursText) {
  if (!workingHoursText) {
    return { opensAtMin: null, closesAtMin: null };
  }

  const match = workingHoursText.match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i
  );
  if (!match) {
    return { opensAtMin: null, closesAtMin: null };
  }

  const [, h1, m1, ampm1, h2, m2, ampm2] = match;

  function convertToMinutes(h, m, ampm) {
    let hours = Number(h) % 12;
    if (/pm/i.test(ampm)) hours += 12;
    if (hours < 0 || hours > 23) return null;
    return hours * 60 + Number(m);
  }

  const opensMin = convertToMinutes(h1, m1, ampm1);
  const closesMin = convertToMinutes(h2, m2, ampm2);

  return { opensAtMin: opensMin, closesAtMin: closesMin };
}

/**
 * Intersects a slot time string with clinic working hours.
 * Returns true if the slot falls within the clinic's open/close window.
 */
function slotFitsClinic(slotTime, clinicWorkingHours) {
  if (!clinicWorkingHours) return true;
  const slotMin = timeToMinutes(slotTime);
  if (slotMin == null) return false;
  const { opensAtMin, closesAtMin } = clinicWorkingHours;
  if (opensAtMin == null || closesAtMin == null) return true;
  return slotMin >= opensAtMin && slotMin + 30 <= closesAtMin;
}

/**
 * Filters an array of slot time strings so only those within the clinic's
 * operating window remain.
 */
function intersectSlotsWithClinic(slots, clinicWorkingHours) {
  if (!clinicWorkingHours) return slots;
  return slots.filter((slot) => slotFitsClinic(slot, clinicWorkingHours));
}

/**
 * Coerces a stored schedule (or a request body) into a complete schedule.
 * Missing or malformed values receive sensible defaults so legacy doctors and
 * newly registered accounts always have a usable schedule.
 */
function normalizeSchedule(rawSchedule, fallbackDuration) {
  const source = rawSchedule && typeof rawSchedule === 'object' ? rawSchedule : {};

  let workingDays = Array.isArray(source.workingDays)
    ? source.workingDays.map(normalizeDay).filter(Boolean)
    : [];
  workingDays = [...new Set(workingDays)];
  if (!workingDays.length) workingDays = [...DEFAULT_WORKING_DAYS];

  const startMinutes = timeToMinutes(source.startTime);
  const endMinutes = timeToMinutes(source.endTime);
  const startTime = startMinutes == null ? DEFAULT_START_TIME : minutesToTime(startMinutes);
  const endTime =
    endMinutes == null || (startMinutes != null && endMinutes <= startMinutes)
      ? DEFAULT_END_TIME
      : minutesToTime(endMinutes);

  const requestedDuration = Number(source.consultationDuration);
  const fallback = Number(fallbackDuration);
  const consultationDuration =
    Number.isFinite(requestedDuration) && requestedDuration >= 5
      ? requestedDuration
      : Number.isFinite(fallback) && fallback >= 5
        ? fallback
        : DEFAULT_CONSULTATION_DURATION;

  return {
    workingDays,
    startTime,
    endTime,
    consultationDuration,
  };
}

function isWorkingDay(schedule, dateISO) {
  const normalized = normalizeSchedule(schedule);
  const day = dayKeyForDate(dateISO);
  return Boolean(day && normalized.workingDays.includes(day));
}

/**
 * Builds every slot a doctor offers on a date. Returns an empty array when the
 * doctor does not work that day or the date is invalid.
 */
function generateSlots(schedule, dateISO) {
  const normalized = normalizeSchedule(schedule);
  if (!isWorkingDay(normalized, dateISO)) return [];

  const start = timeToMinutes(normalized.startTime);
  const end = timeToMinutes(normalized.endTime);
  const step = normalized.consultationDuration;
  if (start == null || end == null || end <= start || step < 5) return [];

  const slots = [];
  for (let minutes = start; minutes + step <= end; minutes += step) {
    slots.push(minutesToSlotLabel(minutes));
  }
  return slots;
}

function isSlotInSchedule(schedule, dateISO, timeSlot) {
  const requested = normalizeSlotLabel(timeSlot);
  if (!requested) return false;
  return generateSlots(schedule, dateISO).includes(requested);
}

export {
  DAY_KEYS,
  DEFAULT_WORKING_DAYS,
  DEFAULT_START_TIME,
  DEFAULT_END_TIME,
  DEFAULT_CONSULTATION_DURATION,
  normalizeDay,
  timeToMinutes,
  minutesToTime,
  minutesToSlotLabel,
  normalizeSlotLabel,
  dayKeyForDate,
  normalizeSchedule,
  isWorkingDay,
  generateSlots,
  isSlotInSchedule,
  parseClinicWorkingHours,
  slotFitsClinic,
  intersectSlotsWithClinic,
};