const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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

export function cleanText(value) {
  return value == null ? '' : String(value).trim();
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

export function normalizeDay(value) {
  return DAY_ALIASES[cleanText(value).toLowerCase()] || '';
}

export function timeToMinutes(value) {
  const text = cleanText(value);
  if (!text) return null;

  const twelveHour = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(text);
  if (twelveHour) {
    let hours = Number(twelveHour[1]) % 12;
    if (/pm/i.test(twelveHour[3])) hours += 12;
    return hours * 60 + Number(twelveHour[2]);
  }

  const twentyFourHour = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (twentyFourHour) {
    return Number(twentyFourHour[1]) * 60 + Number(twentyFourHour[2]);
  }

  return null;
}

export function minutesToTime(minutes) {
  const total = ((Number(minutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

export function minutesToSlotLabel(minutes) {
  const total = ((Number(minutes) % 1440) + 1440) % 1440;
  let hours = Math.floor(total / 60);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${pad2(hours)}:${pad2(total % 60)} ${suffix}`;
}

export function normalizeSlotLabel(value) {
  const minutes = timeToMinutes(value);
  return minutes == null ? cleanText(value) : minutesToSlotLabel(minutes);
}

export function dayKeyForDate(dateISO) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanText(dateISO));
  if (!match) return '';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return '';
  return DAY_KEYS[date.getDay()];
}

export function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function formatDayLabel(dateISO) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanText(dateISO));
  if (!match) return '';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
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

export function clinicDays(clinic) {
  if (!clinic) return [...DAY_KEYS];
  const explicit = Array.isArray(clinic.workingDays)
    ? [...new Set(clinic.workingDays.map(normalizeDay).filter(Boolean))]
    : [];
  if (explicit.length) return explicit;

  const ranged = daysInRange(clinic.fromDay, clinic.toDay);
  if (ranged.length) return ranged;

  return [...DAY_KEYS];
}

export function clinicWindow(clinic) {
  if (!clinic) return { opensAtMin: null, closesAtMin: null };

  const opensAtMin = timeToMinutes(clinic.opensAt);
  const closesAtMin = timeToMinutes(clinic.closesAt);
  if (opensAtMin != null || closesAtMin != null) {
    return { opensAtMin, closesAtMin };
  }

  const text = cleanText(clinic.workingHours);
  const matches = [...text.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)?/gi)];
  if (matches.length < 2) return { opensAtMin: null, closesAtMin: null };

  return {
    opensAtMin: timeToMinutes(matches[0][0]),
    closesAtMin: timeToMinutes(matches[1][0]),
  };
}

export function clinicIsClosedOn(clinic, dateISO) {
  if (!clinic) return false;
  if (Array.isArray(clinic.closedDates) && clinic.closedDates.includes(dateISO)) {
    return true;
  }
  const day = dayKeyForDate(dateISO);
  return Boolean(day) && !clinicDays(clinic).includes(day);
}

export function doctorSchedule(doctor) {
  const source = doctor && doctor.schedule ? doctor.schedule : doctor || {};
  const workingDays = Array.isArray(source.workingDays)
    ? [...new Set(source.workingDays.map(normalizeDay).filter(Boolean))]
    : clinicDays(null);
  return {
    workingDays,
    startTime: cleanText(source.startTime) || '09:00',
    endTime: cleanText(source.endTime) || '17:00',
    consultationDuration: Number(source.consultationDuration) || 30,
  };
}

export function buildDoctorSlots(doctor, clinic, dateISO) {
  if (!doctor || !dateISO) return [];
  if (clinicIsClosedOn(clinic, dateISO)) return [];

  const schedule = doctorSchedule(doctor);
  const day = dayKeyForDate(dateISO);
  if (!day || !schedule.workingDays.includes(day)) return [];

  const window = clinicWindow(clinic);
  const start = timeToMinutes(schedule.startTime);
  const end = timeToMinutes(schedule.endTime);
  if (start == null || end == null || end <= start) return [];

  const effectiveStart =
    window.opensAtMin != null ? Math.max(start, window.opensAtMin) : start;
  const effectiveEnd =
    window.closesAtMin != null ? Math.min(end, window.closesAtMin) : end;
  if (effectiveEnd <= effectiveStart) return [];

  const step = schedule.consultationDuration;
  const slots = [];
  for (let minutes = effectiveStart; minutes + step <= effectiveEnd; minutes += step) {
    slots.push(minutesToSlotLabel(minutes));
  }
  return slots;
}

export const CLINIC_DAY_KEYS = DAY_KEYS;
