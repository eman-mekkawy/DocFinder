import { useCallback, useEffect, useState } from 'react';
import { fetchDoctorAvailability } from '../services/appointmentsApi';

const EMPTY_STATE = {
  key: '',
  bookedTimes: [],
  availableTimes: null,
  isClosed: false,
};

const SLOT_TIMES = [
  '09:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '01:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
];

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SHORT_DAY_MAP = {
  sunday: 'Sun',
  sun: 'Sun',
  monday: 'Mon',
  mon: 'Mon',
  tuesday: 'Tue',
  tue: 'Tue',
  tues: 'Tue',
  wednesday: 'Wed',
  wed: 'Wed',
  thursday: 'Thu',
  thu: 'Thu',
  thur: 'Thu',
  thurs: 'Thu',
  friday: 'Fri',
  fri: 'Fri',
  saturday: 'Sat',
  sat: 'Sat',
};

const DAY_ALIAS_TO_FULL = {
  sunday: 'Sunday',
  sun: 'Sunday',
  monday: 'Monday',
  mon: 'Monday',
  tuesday: 'Tuesday',
  tue: 'Tuesday',
  tues: 'Tuesday',
  wednesday: 'Wednesday',
  wed: 'Wednesday',
  thursday: 'Thursday',
  thu: 'Thursday',
  thur: 'Thursday',
  thurs: 'Thursday',
  friday: 'Friday',
  fri: 'Friday',
  saturday: 'Saturday',
  sat: 'Saturday',
};

const FILTER_TOKENS = new Set(['today', 'week', 'this week', 'next', 'next week']);

const DOCTOR_SCHEDULES = [
  {
    days: ['Sunday', 'Tuesday', 'Thursday'],
    slots: ['10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '03:00 PM'],
  },
  {
    days: ['Saturday', 'Monday', 'Wednesday'],
    slots: ['11:00 AM', '12:00 PM', '01:00 PM', '03:00 PM', '04:00 PM'],
  },
  {
    days: ['Sunday', 'Monday', 'Wednesday', 'Thursday'],
    slots: ['09:00 AM', '10:00 AM', '01:00 PM', '02:00 PM', '05:00 PM'],
  },
  {
    days: ['Saturday', 'Tuesday', 'Thursday'],
    slots: ['12:00 PM', '01:00 PM', '02:00 PM', '04:00 PM', '05:00 PM'],
  },
];

function normalizeWeekdayName(rawDay) {
  const key = String(rawDay || '').trim().toLowerCase();
  return DAY_ALIAS_TO_FULL[key] || String(rawDay || '').trim();
}

function isValidTimeLabel(label) {
  if (!label || typeof label !== 'string') return false;
  const trimmed = label.trim().toLowerCase();
  if (FILTER_TOKENS.has(trimmed)) return false;
  return (
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.test(label.trim()) ||
    /^(\d{1,2}):(\d{2})$/.test(label.trim())
  );
}

function timeToMinutes(label) {
  if (!isValidTimeLabel(label)) return null;
  const trimmed = label.trim();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hours = Number(match12[1]);
    const minutes = Number(match12[2]);
    const period = match12[3].toUpperCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (period === 'AM' && hours === 12) hours = 0;
    if (period === 'PM' && hours !== 12) hours += 12;
    return hours * 60 + minutes;
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = Number(match24[1]);
    const minutes = Number(match24[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }
  return null;
}

function minutesToSlotLabel(totalMinutes) {
  if (typeof totalMinutes !== 'number' || Number.isNaN(totalMinutes)) return '';
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const hh = String(hours12).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return `${hh}:${mm} ${period}`;
}

export function normalizeSlotLabel(label) {
  const mins = timeToMinutes(label);
  if (mins == null) return '';
  return minutesToSlotLabel(mins);
}

export function formatDateToISO(dateObj) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return '';
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(dateISO) {
  const parts = String(dateISO || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(dt.getTime())) return null;
  dt.setHours(0, 0, 0, 0);
  return dt;
}

export function addDaysToISO(dateISO, deltaDays) {
  const base = parseISODate(dateISO);
  if (!base) return '';
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays);
  return formatDateToISO(next);
}

export function getWeekdayNameFromISO(dateISO) {
  const dt = parseISODate(dateISO);
  if (!dt) return '';
  return WEEKDAY_NAMES[dt.getDay()] || '';
}

function normalizeTimeList(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => {
      if (typeof item === 'string') return normalizeSlotLabel(item.trim());
      if (item && typeof item === 'object') {
        if (item.available === false) return '';
        const raw = String(item.time || item.timeSlot || item.slot || '').trim();
        return normalizeSlotLabel(raw);
      }
      return '';
    })
    .filter(Boolean);
}

function parseClinicWorkingHoursMinMax(clinicWorkingHours) {
  if (!clinicWorkingHours) return { openMin: null, closeMin: null };
  const { opensAtMin, closesAtMin } = clinicWorkingHours;
  return { openMin: opensAtMin, closeMin: closesAtMin };
}

function intersectSlotsWithClinic(slots, clinicWorkingHours) {
  if (!clinicWorkingHours) return slots;
  const { openMin, closeMin } = clinicWorkingHours;
  if (openMin == null || closeMin == null) return slots;

  return slots.filter((slot) => {
    const slotMin = timeToMinutes(slot);
    if (slotMin == null) return false;
    return slotMin >= openMin && slotMin + 30 <= closeMin;
  });
}

function buildScheduleFromDoctor(doctorData, dateISO) {
  const weekdayName = normalizeWeekdayName(getWeekdayNameFromISO(dateISO));

  if (!doctorData) return null;

  const stepMinutes =
    Number(doctorData.duration) > 0 && Number(doctorData.duration) <= 120
      ? Number(doctorData.duration)
      : 30;

  if (doctorData.clinicWorkingHours) {
    const clinicHours = parseClinicWorkingHoursMinMax(doctorData.clinicWorkingHours);
    if (doctorData.scheduleSlots && Array.isArray(doctorData.scheduleSlots)) {
      const normalizedScheduleSlots = normalizeTimeList(doctorData.scheduleSlots);
      const filtered = intersectSlotsWithClinic(normalizedScheduleSlots, clinicHours);
      if (filtered.length > 0) {
        return {
          isClosed: false,
          availableTimes: filtered,
        };
      }
      return { isClosed: true, availableTimes: [] };
    }

    if (doctorData.schedule && Array.isArray(doctorData.schedule)) {
      const matchedDay = doctorData.schedule.find(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          normalizeWeekdayName(entry.day).toLowerCase() === weekdayName.toLowerCase()
      );

      if (matchedDay) {
        const rawSlots = normalizeTimeList(matchedDay.slots || matchedDay.times || []);
        const intersected = intersectSlotsWithClinic(rawSlots, clinicHours);
        return {
          isClosed:
            matchedDay.isClosed === true || matchedDay.active === false || intersected.length === 0,
          availableTimes: intersected,
        };
      }

      const flatStrings = normalizeTimeList(doctorData.schedule);
      if (flatStrings.length > 0) {
        const intersected = intersectSlotsWithClinic(flatStrings, clinicHours);
        return { isClosed: false, availableTimes: intersected };
      }

      return { isClosed: true, availableTimes: [] };
    }

    if (doctorData.workingDays && Array.isArray(doctorData.workingDays)) {
      const normalizedDays = doctorData.workingDays.map((d) =>
        normalizeWeekdayName(d).toLowerCase()
      );
      const isWorking = normalizedDays.includes(weekdayName.toLowerCase());
      if (!isWorking) {
        return { isClosed: true, availableTimes: [] };
      }
      if (clinicHours.openMin != null && clinicHours.closeMin != null) {
        const generated = [];
        for (let m = clinicHours.openMin; m + stepMinutes <= clinicHours.closeMin; m += stepMinutes) {
          generated.push(minutesToSlotLabel(m));
        }
        return { isClosed: false, availableTimes: generated };
      }
      return { isClosed: false, availableTimes: [] };
    }

    return null;
  }

  if (Array.isArray(doctorData.schedule) && doctorData.schedule.length > 0) {
    const matchedDay = doctorData.schedule.find(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        normalizeWeekdayName(entry.day).toLowerCase() === weekdayName.toLowerCase()
    );

    if (matchedDay) {
      const slots = normalizeTimeList(matchedDay.slots || matchedDay.times);
      return {
        isClosed: matchedDay.isClosed === true || matchedDay.active === false || slots.length === 0,
        availableTimes: slots,
      };
    }

    const flatStrings = normalizeTimeList(doctorData.schedule);
    if (flatStrings.length > 0) {
      return { isClosed: false, availableTimes: flatStrings };
    }

    return { isClosed: true, availableTimes: [] };
  }

  if (Array.isArray(doctorData.workingDays) && doctorData.workingDays.length > 0) {
    const normalizedDays = doctorData.workingDays.map((d) =>
      normalizeWeekdayName(d).toLowerCase()
    );
    const isWorking = normalizedDays.includes(weekdayName.toLowerCase());
    if (!isWorking) {
      return { isClosed: true, availableTimes: [] };
    }
    const explicitSlots = normalizeTimeList(doctorData.slots || []);
    const baseSlots =
      explicitSlots.length > 0
        ? explicitSlots
        : SLOT_TIMES.filter((_, idx) => ((Number(doctorData.id) || 0) + idx) % 2 === 0);

    return { isClosed: false, availableTimes: baseSlots };
  }

  if (Array.isArray(doctorData.slots) && doctorData.slots.length > 0) {
    const explicitSlots = normalizeTimeList(doctorData.slots);
    if (explicitSlots.length > 0) {
      return { isClosed: false, availableTimes: explicitSlots };
    }
  }

  return null;
}

function slotsForDoctor(doctorId, dateISO, unavailableTimes = []) {
  const numericId = Math.abs(Number(doctorId) || 0);
  const profileSchedule = DOCTOR_SCHEDULES[numericId % DOCTOR_SCHEDULES.length];
  const weekdayName = normalizeWeekdayName(getWeekdayNameFromISO(dateISO));

  if (!profileSchedule.days.includes(weekdayName)) {
    return { isClosed: true, availableTimes: [] };
  }

  const taken = new Set(
    (Array.isArray(unavailableTimes) ? unavailableTimes : [])
      .map((time) => normalizeSlotLabel(String(time).trim()))
      .filter(Boolean)
  );

  const daySlots = profileSchedule.slots
    .map((time) => normalizeSlotLabel(time))
    .filter((time) => time && !taken.has(time));

  return {
    isClosed: daySlots.length === 0,
    availableTimes: daySlots,
  };
}

export function getDoctorDaySlots(doctorData, dateISO, bookedTimes = []) {
  const taken = new Set(
    (Array.isArray(bookedTimes) ? bookedTimes : [])
      .map((time) => normalizeSlotLabel(String(time).trim()))
      .filter(Boolean)
  );

  const customSchedule = buildScheduleFromDoctor(doctorData, dateISO);
  if (customSchedule) {
    if (customSchedule.isClosed) {
      return { isClosed: true, availableTimes: [] };
    }
    const filtered = (customSchedule.availableTimes || [])
      .map((slot) => normalizeSlotLabel(slot))
      .filter((slot) => slot && !taken.has(slot));
    return {
      isClosed: filtered.length === 0,
      availableTimes: filtered,
    };
  }

  return slotsForDoctor(doctorData?.id, dateISO, [...taken]);
}

export function getDoctorUpcomingAvailability(
  doctorData,
  startDateISO = formatDateToISO(new Date()),
  bookedByDate = {},
  maxDaysAhead = 14
) {
  const todayISO = startDateISO || formatDateToISO(new Date());
  const todayDate = parseISODate(todayISO) || new Date();
  const currentDayIndex = todayDate.getDay();
  const daysRemainingInCurrentWeek = Math.max(1, 6 - currentDayIndex + 1);
  const endOfCurrentWeekISO = addDaysToISO(todayISO, daysRemainingInCurrentWeek - 1);
  const nextWeekStartISO = addDaysToISO(endOfCurrentWeekISO, 1);
  const nextWeekEndISO = addDaysToISO(nextWeekStartISO, 6);

  const dayEntries = [];
  let hasToday = false;
  let hasThisWeek = false;
  let hasNextWeek = false;

  for (let offset = 0; offset < maxDaysAhead; offset += 1) {
    const dateISO = addDaysToISO(todayISO, offset);
    if (!dateISO) continue;

    const dayBooked = Array.isArray(bookedByDate[dateISO]) ? bookedByDate[dateISO] : [];
    const { isClosed, availableTimes } = getDoctorDaySlots(doctorData, dateISO, dayBooked);
    const openSlots = !isClosed && Array.isArray(availableTimes) ? availableTimes : [];

    if (openSlots.length > 0) {
      if (dateISO === todayISO) {
        hasToday = true;
      }
      if (dateISO >= todayISO && dateISO <= endOfCurrentWeekISO) {
        hasThisWeek = true;
      }
      if (dateISO >= nextWeekStartISO && dateISO <= nextWeekEndISO) {
        hasNextWeek = true;
      }
      dayEntries.push({
        dateISO,
        weekday: getWeekdayNameFromISO(dateISO),
        isToday: dateISO === todayISO,
        isThisWeek: dateISO >= todayISO && dateISO <= endOfCurrentWeekISO,
        isNextWeek: dateISO >= nextWeekStartISO && dateISO <= nextWeekEndISO,
        slots: openSlots,
      });
    }
  }

  const nextAvailableDay = dayEntries[0] || null;

  return {
    todayISO,
    endOfCurrentWeekISO,
    nextWeekStartISO,
    nextWeekEndISO,
    hasToday,
    hasThisWeek,
    hasNextWeek,
    nextAvailableDay,
    dayEntries,
  };
}

export function getDoctorScheduleSummary(doctorData, upcomingAvailability = null) {
  const numericId = Math.abs(Number(doctorData?.id) || 0);
  const fallbackSchedule = DOCTOR_SCHEDULES[numericId % DOCTOR_SCHEDULES.length];

  let rawDays;
  if (Array.isArray(doctorData?.workingDays) && doctorData.workingDays.length > 0) {
    rawDays = doctorData.workingDays;
  } else if (Array.isArray(doctorData?.schedule) && doctorData.schedule.length > 0) {
    rawDays = doctorData.schedule
      .filter((entry) => entry && entry.day && entry.isClosed !== true && entry.active !== false)
      .map((entry) => entry.day);
  } else {
    rawDays = fallbackSchedule.days;
  }

  const daysLabel = rawDays
    .map((d) => {
      const cleaned = String(d || '').trim().toLowerCase();
      return SHORT_DAY_MAP[cleaned] || normalizeWeekdayName(d);
    })
    .filter(Boolean)
    .join(', ');

  let hoursRangeLabel = '';
  const rawHours = doctorData?.workingHours || doctorData?.hours || '';
  if (typeof rawHours === 'string' && rawHours.trim()) {
    hoursRangeLabel = rawHours.trim();
  } else if (
    doctorData?.clinicWorkingHours &&
    typeof doctorData.clinicWorkingHours.opensAtMin === 'number' &&
    typeof doctorData.clinicWorkingHours.closesAtMin === 'number'
  ) {
    const startLabel = minutesToSlotLabel(doctorData.clinicWorkingHours.opensAtMin);
    const endLabel = minutesToSlotLabel(doctorData.clinicWorkingHours.closesAtMin);
    if (startLabel && endLabel) {
      hoursRangeLabel = `${startLabel} - ${endLabel}`;
    }
  }

  if (!hoursRangeLabel) {
    const candidateSlots =
      Array.isArray(upcomingAvailability?.nextAvailableDay?.slots) &&
      upcomingAvailability.nextAvailableDay.slots.length > 0
        ? upcomingAvailability.nextAvailableDay.slots
        : normalizeTimeList(doctorData?.slots || fallbackSchedule.slots);

    const minsList = candidateSlots
      .map((s) => timeToMinutes(s))
      .filter((m) => typeof m === 'number');

    if (minsList.length > 0) {
      const firstMin = Math.min(...minsList);
      const lastMin = Math.max(...minsList);
      hoursRangeLabel = `${minutesToSlotLabel(firstMin)} - ${minutesToSlotLabel(lastMin)}`;
    }
  }

  return {
    daysLabel,
    hoursRangeLabel,
  };
}

export function useDoctorAvailability(doctorId, dateISO, enabled = true, doctorData = null) {
  const requestKey = enabled && doctorId && dateISO ? `${doctorId}|${dateISO}` : '';
  const [state, setState] = useState(EMPTY_STATE);
  const [settledKey, setSettledKey] = useState('');

  useEffect(() => {
    if (!requestKey) return undefined;

    let active = true;
    const customSchedule = buildScheduleFromDoctor(doctorData, dateISO);

    if (customSchedule) {
      const nextState = {
        key: requestKey,
        bookedTimes: [],
        availableTimes: customSchedule.availableTimes,
        isClosed: customSchedule.isClosed,
      };
      queueMicrotask(() => {
        if (!active) return;
        setState(nextState);
        setSettledKey(requestKey);
      });
      return () => {
        active = false;
      };
    }

    fetchDoctorAvailability(doctorId, dateISO)
      .then((data) => {
        if (!active) return;
        const rawSlots =
          Array.isArray(data?.scheduleSlots) && data.scheduleSlots.length > 0
            ? data.scheduleSlots
            : Array.isArray(data?.slots)
              ? data.slots
              : null;

        const clinicWorkingHours = data?.clinicWorkingHours || null;

        if (data?.isWorkingDay === false) {
          setState({
            key: requestKey,
            bookedTimes: Array.isArray(data?.bookedSlots) ? data.bookedSlots : [],
            availableTimes: [],
            isClosed: true,
          });
          return;
        }

        if (rawSlots && rawSlots.length > 0) {
          const booked = Array.isArray(data?.bookedSlots) ? data.bookedSlots : [];
          const bookedSet = new Set(booked.map((t) => normalizeSlotLabel(String(t).trim())));
          const normalized = intersectSlotsWithClinic(
            normalizeTimeList(rawSlots),
            clinicWorkingHours
          ).filter((t) => !bookedSet.has(t));
          setState({
            key: requestKey,
            bookedTimes: booked,
            availableTimes: normalized,
            isClosed: false,
          });
          return;
        }

        const fallback = slotsForDoctor(doctorId, dateISO, data?.bookedSlots || []);
        setState({
          key: requestKey,
          bookedTimes: Array.isArray(data?.bookedSlots) ? data.bookedSlots : [],
          availableTimes: fallback.availableTimes,
          isClosed: fallback.isClosed,
        });
      })
      .catch(() => {
        if (!active) return;
        const fallback = slotsForDoctor(doctorId, dateISO, []);
        setState({
          key: requestKey,
          bookedTimes: [],
          availableTimes: fallback.availableTimes,
          isClosed: fallback.isClosed,
        });
      })
      .finally(() => {
        if (active) setSettledKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [requestKey, doctorId, dateISO, doctorData]);

  const activeState = requestKey && state.key === requestKey ? state : EMPTY_STATE;
  const slotsLoading = Boolean(requestKey && settledKey !== requestKey);

  const resetAvailability = useCallback(() => {
    setState(EMPTY_STATE);
  }, []);

  const markSlotBooked = useCallback(
    (timeSlot) => {
      if (!timeSlot || !requestKey) return;
      const normalizedSlot = normalizeSlotLabel(timeSlot);
      setState((prev) => {
        const base = prev.key === requestKey ? prev : { ...EMPTY_STATE, key: requestKey };
        const currentBooked = base.bookedTimes.includes(normalizedSlot)
          ? base.bookedTimes
          : [...base.bookedTimes, normalizedSlot];
        const currentAvailable = Array.isArray(base.availableTimes)
          ? base.availableTimes.filter((t) => t !== normalizedSlot)
          : null;
        return {
          ...base,
          bookedTimes: currentBooked,
          availableTimes: currentAvailable,
        };
      });
    },
    [requestKey]
  );

  return {
    bookedTimes: activeState.bookedTimes,
    availableTimes: activeState.availableTimes,
    isClosed: activeState.isClosed,
    slotsLoading,
    resetAvailability,
    markSlotBooked,
  };
}