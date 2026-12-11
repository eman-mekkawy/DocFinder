import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarCheck } from 'lucide-react';
import './BookingCalendar.css';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const SLOT_TIMES = [
  '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
  '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM',
];
const YEARS_AHEAD = 5;

function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

function toISO(year, monthIndex, day) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseISO(iso) {
  if (!iso) return null;
  const parts = String(iso).split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  return { year: parts[0], monthIndex: parts[1] - 1, day: parts[2] };
}

function dayKeyForDate(iso) {
  const parsed = parseISO(iso);
  if (!parsed) return '';
  const dt = new Date(parsed.year, parsed.monthIndex, parsed.day);
  if (Number.isNaN(dt.getTime())) return '';
  return WEEKDAY_KEYS[dt.getDay()] || '';
}

const DAY_KEY_SET = new Set(WEEKDAY_KEYS);
const DAY_NAME_TO_KEY = {
  sunday: 'sun',
  monday: 'mon',
  tuesday: 'tue',
  wednesday: 'wed',
  thursday: 'thu',
  friday: 'fri',
  saturday: 'sat',
};

function normalizeDayKey(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return '';
  if (DAY_NAME_TO_KEY[raw]) return DAY_NAME_TO_KEY[raw];
  const short = raw.slice(0, 3);
  return DAY_KEY_SET.has(short) ? short : '';
}

function collectDayKeys(list) {
  if (!Array.isArray(list)) return [];
  const keys = [];
  list.forEach((entry) => {
    if (entry && typeof entry === 'object') {
      const candidate = entry.day || entry.name || entry.key || entry.weekday;
      const key = normalizeDayKey(candidate);
      if (key) keys.push(key);
    } else {
      const key = normalizeDayKey(entry);
      if (key) keys.push(key);
    }
  });
  return keys;
}

function doctorWorkingDaySet(doctor) {
  if (!doctor) return null;
  const keys = [];
  keys.push(...collectDayKeys(doctor.workingDays));
  keys.push(...collectDayKeys(doctor.working_days));
  if (doctor.schedule) {
    if (Array.isArray(doctor.schedule)) {
      keys.push(...collectDayKeys(doctor.schedule));
    } else if (typeof doctor.schedule === 'object') {
      keys.push(...collectDayKeys(doctor.schedule.workingDays));
      keys.push(...collectDayKeys(doctor.schedule.working_days));
      keys.push(...collectDayKeys(doctor.schedule.days));
    }
  }
  if (!keys.length) return null;
  return new Set(keys);
}

function clinicWorkingDaySet(clinic) {
  if (!clinic) return null;
  const keys = [];
  keys.push(...collectDayKeys(clinic.workingDays));
  keys.push(...collectDayKeys(clinic.working_days));
  if (!keys.length) return null;
  return new Set(keys);
}

function timeToMinutes(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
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
  return `${pad2(hours12)}:${pad2(minutes)} ${period}`;
}

function normalizeSlot(value) {
  const minutes = timeToMinutes(value);
  return minutes == null ? String(value || '').trim() : minutesToSlotLabel(minutes);
}

function normalizeSlotList(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => {
      if (typeof item === 'string') return normalizeSlot(item);
      if (item && typeof item === 'object') {
        return normalizeSlot(item.time || item.timeSlot || item.slot || '');
      }
      return '';
    })
    .filter(Boolean);
}

function parseClinicHours(workingHours) {
  if (!workingHours || typeof workingHours !== 'string') {
    return { openMin: null, closeMin: null };
  }
  const matches = [...workingHours.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)?/gi)];
  if (matches.length < 2) return { openMin: null, closeMin: null };
  const openMin = timeToMinutes(matches[0][0]);
  const closeMin = timeToMinutes(matches[1][0]);
  return { openMin, closeMin };
}

function clinicClosedDateSet(clinic) {
  if (!clinic || !Array.isArray(clinic.closedDates)) return new Set();
  return new Set(clinic.closedDates.map((date) => String(date).trim()).filter(Boolean));
}

function withinClinicHours(slots, clinic) {
  const { openMin, closeMin } = parseClinicHours(clinic && clinic.workingHours);
  if (openMin == null || closeMin == null) return slots;
  return slots.filter((time) => {
    const minutes = timeToMinutes(time);
    return minutes != null && minutes >= openMin && minutes < closeMin;
  });
}

function scheduleSlotsForDay(doctor, iso, clinic) {
  const schedule = doctor && doctor.schedule;
  if (!Array.isArray(schedule)) return null;
  const key = dayKeyForDate(iso);
  if (!key) return null;
  const match = schedule.find((entry) => {
    if (!entry || typeof entry !== 'object') return false;
    const day = normalizeDayKey(entry.day || entry.name || entry.weekday);
    return day && day === key;
  });
  if (!match) return null;
  if (match.isClosed === true || match.active === false) return [];
  const raw = match.slots || match.times || match.timeSlots || match.hours;
  return withinClinicHours(normalizeSlotList(raw), clinic);
}

function generatedDoctorSlots(doctor, clinic) {
  const schedule = doctor && doctor.schedule;
  if (!schedule || typeof schedule !== 'object' || Array.isArray(schedule)) return null;
  const start = timeToMinutes(schedule.startTime);
  const end = timeToMinutes(schedule.endTime);
  if (start == null || end == null || end <= start) return null;
  const rawDuration = Number(schedule.consultationDuration);
  const duration = Number.isFinite(rawDuration) && rawDuration >= 5 ? rawDuration : 30;
  const clinicHours = parseClinicHours(clinic && clinic.workingHours);
  const openMin = clinicHours.openMin != null ? Math.max(start, clinicHours.openMin) : start;
  const closeMin = clinicHours.closeMin != null ? Math.min(end, clinicHours.closeMin) : end;
  if (closeMin <= openMin) return [];
  const slots = [];
  for (let minutes = openMin; minutes + duration <= closeMin; minutes += duration) {
    slots.push(minutesToSlotLabel(minutes));
  }
  return slots;
}

function formatDayLabel(iso) {
  const parsed = parseISO(iso);
  if (!parsed) return '';
  const dt = new Date(parsed.year, parsed.monthIndex, parsed.day);
  return `${WEEKDAYS[dt.getDay()]}, ${parsed.day} ${MONTHS[parsed.monthIndex]} ${parsed.year}`;
}

function todayParts() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

function formatDateISO(iso) {
  if (!iso) return '';
  const parsed = parseISO(iso);
  if (!parsed) return '';
  return `${MONTHS[parsed.monthIndex]} ${parsed.day}`;
}

function slotsForDoctor(doctorId, dateISO, unavailableTimes = []) {
  let seed = Number(doctorId) || 0;
  for (let i = 0; i < dateISO.length; i++) {
    seed = (seed * 31 + dateISO.charCodeAt(i)) % 9973;
  }
  const taken = new Set(
    unavailableTimes.map((time) => String(time).trim()).filter(Boolean)
  );
  return SLOT_TIMES.map((time, index) => {
    const doctorOffset = (Number(doctorId) * 7 + index * 37) % 10;
    const hash = (seed + doctorOffset) % 10;
    return { time, available: hash >= 3 && !taken.has(time) };
  });
}

export default function BookingCalendar({
  doctorId = 0,
  unavailableTimes = [],
  availableTimes = null,
  isClosed = false,
  isLoading = false,
  onSelect,
  doctor = null,
  clinic = null,
}) {
  const today = useMemo(() => todayParts(), []);
  const minYear = today.year;
  const maxYear = today.year + YEARS_AHEAD;

  const [view, setView] = useState({ year: today.year, month: today.month });
  const [rawSelected, setRawSelected] = useState({
    doctorId,
    dateISO: null,
    dayLabel: null,
    time: null,
    nextAvailableDate: null,
  });

  const selected = useMemo(
    () =>
      rawSelected.doctorId === doctorId
        ? rawSelected
        : { doctorId, dateISO: null, dayLabel: null, time: null, nextAvailableDate: null },
    [rawSelected, doctorId]
  );

  const emit = useCallback(
    (next) => {
      setRawSelected({ ...next, doctorId });
      if (typeof onSelect === 'function') onSelect(next);
    },
    [doctorId, onSelect]
  );

  const notifyViewChange = (nextYear, nextMonth) => {
    setView({ year: nextYear, month: nextMonth });
    if (typeof onSelect === 'function') {
      onSelect({
        ...selected,
        year: nextYear,
        month: nextMonth + 1,
      });
    }
  };

  const isPastDay = (year, month, day) => {
    if (year < today.year) return true;
    if (year === today.year && month < today.month) return true;
    if (year === today.year && month === today.month && day < today.day) return true;
    return false;
  };

  const workingDaySet = useMemo(() => doctorWorkingDaySet(doctor), [doctor]);
  const clinicDaySet = useMemo(() => clinicWorkingDaySet(clinic), [clinic]);
  const clinicClosedSet = useMemo(() => clinicClosedDateSet(clinic), [clinic]);
  const generatedSlots = useMemo(() => generatedDoctorSlots(doctor, clinic), [doctor, clinic]);

  const clinicDayClosed = (iso) =>
    clinicClosedSet.has(iso) ||
    (Boolean(clinicDaySet && clinicDaySet.size > 0) &&
      !clinicDaySet.has(dayKeyForDate(iso)));

  const doctorDayClosed = (iso) =>
    Boolean(workingDaySet && workingDaySet.size > 0) && !workingDaySet.has(dayKeyForDate(iso));

  const getDaySlots = (dateISO) => {
    const isSelectedDate = dateISO === selected.dateISO;
    if (clinicDayClosed(dateISO) || doctorDayClosed(dateISO)) return [];
    if (isSelectedDate && isClosed) return [];

    if (isSelectedDate && Array.isArray(availableTimes)) {
      const takenSet = new Set(
        (Array.isArray(unavailableTimes) ? unavailableTimes : [])
          .map((time) => normalizeSlot(time))
          .filter(Boolean)
      );
      const open = availableTimes.map((time) => normalizeSlot(time)).filter(Boolean);
      const openSet = new Set(open);
      return open.map((time) => ({
        time,
        available: openSet.has(time) && !takenSet.has(time),
      }));
    }

    const explicit = scheduleSlotsForDay(doctor, dateISO, clinic);
    if (Array.isArray(explicit)) {
      return explicit.map((time) => ({ time, available: true }));
    }

    if (Array.isArray(generatedSlots)) {
      return generatedSlots.map((time) => ({ time, available: true }));
    }

    return slotsForDoctor(doctorId, dateISO, []).map((slot) => ({
      time: slot.time,
      available: slot.available,
    }));
  };

  const hasOpenSlot = (dateISO) =>
    getDaySlots(dateISO).some((slot) => slot.available);

  const findNextAvailableDate = (startYear, startMonth) => {
    for (let i = 0; i < 12; i++) {
      const year = startYear + Math.floor((startMonth + i) / 12);
      const month = ((startMonth + i) % 12) + 1;
      const monthDays = new Date(year, month, 0).getDate();
      for (let d = 1; d <= monthDays; d++) {
        const iso = toISO(year, month - 1, d);
        if (isPastDay(year, month, d)) continue;
        if (clinicDayClosed(iso) || doctorDayClosed(iso)) continue;
        if (hasOpenSlot(iso)) return iso;
      }
    }
    return null;
  };

  const selectDay = (iso) => {
    const parsed = parseISO(iso);
    if (!parsed) return;
    const dayLabel = formatDayLabel(iso);
    const daySlots = getDaySlots(iso);
    const firstOpen = daySlots.find((slot) => slot.available);

    if (firstOpen) {
      emit({
        dateISO: iso,
        dayLabel,
        time: firstOpen.time,
        nextAvailableDate: null,
      });
      return;
    }

    const nextDate = findNextAvailableDate(parsed.year, parsed.monthIndex);
    emit({
      dateISO: iso,
      dayLabel,
      time: null,
      nextAvailableDate: nextDate,
    });
  };

  const selectTime = (time) => {
    if (!selected.dateISO) return;
    const match = getDaySlots(selected.dateISO).find(
      (slot) => slot.time === time && slot.available
    );
    if (!match) return;
    emit({
      ...selected,
      time,
      nextAvailableDate: null,
    });
  };

  const selectedSlots = selected.dateISO ? getDaySlots(selected.dateISO) : [];
  const selectedOpenSlots = selectedSlots.filter((slot) => slot.available);
  const selectedTimeOpen = Boolean(
    selected.time && selectedOpenSlots.some((slot) => slot.time === selected.time)
  );

  useEffect(() => {
    if (!selected.dateISO || !selected.time) return;
    if (isLoading || !Array.isArray(availableTimes)) return;
    const takenSet = new Set(
      (Array.isArray(unavailableTimes) ? unavailableTimes : [])
        .map((time) => normalizeSlot(time))
        .filter(Boolean)
    );
    const open = availableTimes
      .map((time) => normalizeSlot(time))
      .filter(Boolean)
      .filter((time) => !takenSet.has(time));
    if (!open.includes(normalizeSlot(selected.time))) {
      queueMicrotask(() => {
        emit({ ...selected, time: open[0] || null, nextAvailableDate: null });
      });
    }
  }, [selected, emit, isLoading, availableTimes, unavailableTimes]);

  const goPrev = () => {
    if (view.year === today.year && view.month === today.month) return;
    if (view.month === 0) {
      if (view.year === minYear) return;
      notifyViewChange(view.year - 1, 11);
      return;
    }
    notifyViewChange(view.year, view.month - 1);
  };

  const goNext = () => {
    if (view.month === 11) {
      if (view.year === maxYear) return;
      notifyViewChange(view.year + 1, 0);
      return;
    }
    notifyViewChange(view.year, view.month + 1);
  };

  const changeMonth = (value) => {
    const month = Number(value);
    const nextMonth = view.year === today.year && month < today.month ? today.month : month;
    notifyViewChange(view.year, nextMonth);
  };

  const changeYear = (value) => {
    const year = Number(value);
    const nextMonth = year === today.year && view.month < today.month ? today.month : view.month;
    notifyViewChange(year, nextMonth);
  };

  const firstDay = new Date(view.year, view.month, 1).getDay();
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const prevDisabled = view.year === today.year && view.month === today.month;
  const nextDisabled = view.year === maxYear && view.month === 11;

  const days = [];
  for (let b = 0; b < firstDay; b++) {
    days.push(<span key={`blank-${b}`} className="dfcal-day is-blank" aria-disabled="true" />);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = toISO(view.year, view.month, d);
    const past = isPastDay(view.year, view.month, d);
    const open = hasOpenSlot(iso);
    const isDayUnavailable = past || !open;

    const classes = ['dfcal-day'];
    if (past) classes.push('is-past');
    if (view.year === today.year && view.month === today.month && d === today.day) classes.push('is-today');
    if (selected.dateISO === iso) classes.push('is-selected');
    if (isDayUnavailable) classes.push('is-unavailable');

    days.push(
      <button
        key={iso}
        type="button"
        className={classes.join(' ')}
        disabled={isDayUnavailable}
        aria-disabled={isDayUnavailable}
        onClick={() => selectDay(iso)}
      >
        {d}
      </button>
    );
  }

  return (
    <div className="dfcal">
      <div className="dfcal-head">
        <button type="button" className="dfcal-nav dfcal-prev" aria-label="Previous month" disabled={prevDisabled} onClick={goPrev}>
          <ChevronLeft size={16} />
        </button>
        <div className="dfcal-pickers">
          <select
            className="dfcal-month"
            aria-label="Choose month"
            value={view.month}
            onChange={(e) => changeMonth(e.target.value)}
          >
            {MONTHS.map((name, index) => (
              <option key={name} value={index} disabled={view.year === today.year && index < today.month}>
                {name}
              </option>
            ))}
          </select>
          <select
            className="dfcal-year"
            aria-label="Choose year"
            value={view.year}
            onChange={(e) => changeYear(e.target.value)}
          >
            {Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i).map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <button type="button" className="dfcal-nav dfcal-next" aria-label="Next month" disabled={nextDisabled} onClick={goNext}>
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="dfcal-weekdays">
        {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
      </div>

      <div className="dfcal-days">{days}</div>

      <div className="dfcal-slots-wrap">
        <h4 className="dfcal-slots-title">
          {selected.dateISO ? `Available times - ${selected.dayLabel}` : 'Available times'}
        </h4>
        <div className="dfcal-slots">
          {!selected.dateISO ? (
            <p className="dfcal-slots-hint">Pick a day from the calendar to see the available times.</p>
          ) : isLoading ? (
            <p className="dfcal-slots-hint">Checking the doctor's schedule...</p>
          ) : clinicDayClosed(selected.dateISO) ? (
            <p className="dfcal-slots-hint">The clinic is closed on this day.</p>
          ) : doctorDayClosed(selected.dateISO) ? (
            <p className="dfcal-slots-hint">This day is not in the doctor's working schedule.</p>
          ) : selectedSlots.length === 0 ? (
            <p className="dfcal-slots-hint">The doctor does not see patients on this day.</p>
          ) : selectedOpenSlots.length === 0 ? (
            <p className="dfcal-slots-hint">No available times left for this day.</p>
          ) : (
            selectedSlots.map((slot) => (
              <button
                key={slot.time}
                type="button"
                className={`dfcal-slot${slot.available ? '' : ' is-taken'}${selectedTimeOpen && selected.time === slot.time ? ' is-selected' : ''}`}
                disabled={!slot.available}
                aria-disabled={!slot.available}
                onClick={() => selectTime(slot.time)}
              >
                {slot.time}
              </button>
            ))
          )}
        </div>
      </div>

      {selected.dateISO && !isLoading && selectedTimeOpen ? (
        <div className="dfcal-summary">
          <CalendarCheck size={18} />
          <span><strong>{selected.dayLabel}</strong> at <strong>{selected.time}</strong></span>
        </div>
      ) : selected.dateISO && !isLoading && selectedOpenSlots.length === 0 ? (
        selected.nextAvailableDate ? (
          <div className="dfcal-next-available">
            <p className="dfcal-slots-hint">
              No available times {selected.dayLabel}.{' '}
              <span className="dfcal-next-available-text">Next available: {formatDateISO(selected.nextAvailableDate)}</span>
            </p>
          </div>
        ) : (
          <p className="dfcal-slots-hint">No available times for this day.</p>
        )
      ) : null}
    </div>
  );
}