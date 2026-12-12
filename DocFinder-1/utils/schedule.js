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

function daysInRange(fromDay, toDay) {
  const from = normalizeDay(fromDay);
  const to = normalizeDay(toDay);
  if (!from || !to) return [];

  const start = DAY_KEYS.indexOf(from);
  const end = DAY_KEYS.indexOf(to);
  if (start === -1 || end === -1) return [];

  const days = [];
  for (let step = 0; step < DAY_KEYS.length; step += 1) {
    const current = DAY_KEYS[(start + step) % DAY_KEYS.length];
    days.push(current);
    if (current === to) break;
  }
  return days;
}
function parseClinicWorkingDayRange(workingHoursText) {
  const text = cleanText(workingHoursText);
  if (!text) return [];
  const match = /^\s*([A-Za-z]{3,9})\s*-\s*([A-Za-z]{3,9})\s*:/.exec(text);
  if (!match) return [];
  return daysInRange(match[1], match[2]);
}

function resolveClinicWorkingDays(clinic) {
  if (!clinic) return [...DAY_KEYS];

  const ranged = daysInRange(clinic.fromDay, clinic.toDay);
  if (ranged.length) return ranged;

  const explicit = [
    ...new Set(
      (Array.isArray(clinic.workingDays) ? clinic.workingDays : [])
        .map(normalizeDay)
        .filter(Boolean)
    ),
  ];
  const textDays = parseClinicWorkingDayRange(clinic.workingHours);

  if (explicit.length) {
    if (textDays.length && explicit.length === DAY_KEYS.length) return textDays;
    return explicit;
  }

  if (textDays.length) return textDays;
  return [...DAY_KEYS];
}

function parseClinicWorkingHours(workingHoursText) {
  const empty = {
    opensAtMin: null,
    closesAtMin: null,
    opensAt: '',
    closesAt: '',
    fromDay: null,
    toDay: null,
  };

  const text = cleanText(workingHoursText);
  if (!text) return empty;

  const matches = [...text.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)?/gi)];
  if (matches.length < 2) return empty;

  const opensMin = timeToMinutes(matches[0][0]);
  const closesMin = timeToMinutes(matches[1][0]);
  if (opensMin == null || closesMin == null || closesMin <= opensMin) {
    return empty;
  }

  return {
    opensAtMin: opensMin,
    closesAtMin: closesMin,
    opensAt: minutesToTime(opensMin),
    closesAt: minutesToTime(closesMin),
    fromDay: null,
    toDay: null,
  };
}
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
function generateSlots(schedule, dateISO, clinicWorkingHours) {
  const normalized = normalizeSchedule(schedule);
  if (!isWorkingDay(normalized, dateISO)) return [];

  const start = timeToMinutes(normalized.startTime);
  const end = timeToMinutes(normalized.endTime);
  const step = normalized.consultationDuration;
  if (start == null || end == null || end <= start || step < 5) return [];

  const clinicOpen = clinicWorkingHours?.opensAtMin;
  const clinicClose = clinicWorkingHours?.closesAtMin;

  const effectiveStart = clinicOpen != null ? Math.max(start, clinicOpen) : start;
  const effectiveEnd = clinicClose != null ? Math.min(end, clinicClose) : end;
  if (effectiveStart == null || effectiveEnd == null || effectiveEnd <= effectiveStart) return [];

  const slots = [];
  for (let minutes = effectiveStart; minutes + step <= effectiveEnd; minutes += step) {
    slots.push(minutesToSlotLabel(minutes));
  }
  return slots;
}

function isSlotInSchedule(schedule, dateISO, timeSlot, clinicWorkingHours) {
  const requested = normalizeSlotLabel(timeSlot);
  if (!requested) return false;
  return generateSlots(schedule, dateISO, clinicWorkingHours).includes(requested);
}
function dayRangeForDate(dateISO, clinicWorkingDays) {
  if (!clinicWorkingDays || clinicWorkingDays.length === 0) return { fromDay: null, toDay: null };

  const day = dayKeyForDate(dateISO);
  if (!day) return { fromDay: null, toDay: null };

  const idx = clinicWorkingDays.indexOf(day);
  if (idx === -1) return { fromDay: null, toDay: null };
  return { fromDay: day, toDay: day };
}

module.exports = {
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
  daysInRange,
  parseClinicWorkingDayRange,
  resolveClinicWorkingDays,
  normalizeSchedule,
  isWorkingDay,
  generateSlots,
  isSlotInSchedule,
  parseClinicWorkingHours,
  dayRangeForDate,
};
