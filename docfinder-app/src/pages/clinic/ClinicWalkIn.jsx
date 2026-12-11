import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Phone,
  Stethoscope,
  CalendarDays,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { clinicManagerApi } from '../../services/clinicManagerApi';
import {
  buildDoctorSlots,
  clinicDays,
  clinicIsClosedOn,
  dayKeyForDate,
  formatDayLabel,
  normalizeSlotLabel,
  todayISO,
} from '../../utils/clinicSchedule';
import './ClinicWalkIn.css';

const EMPTY_FORM = {
  patientName: '',
  patientPhone: '',
  doctorId: '',
  date: todayISO(),
  timeSlot: '',
};

export default function ClinicWalkIn() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [doctors, setDoctors] = useState([]);
  const [clinic, setClinic] = useState(null);
  const [bookedTimes, setBookedTimes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refresh = useCallback(() => {
    setRefreshTick((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setLoading(true);
    });
    clinicManagerApi
      .getDoctors()
      .then((data) => {
        if (!active) return;
        setDoctors(data.doctors);
        setClinic(data.clinic);
        setForm((prev) => ({
          ...prev,
          doctorId: prev.doctorId || (data.doctors[0] ? String(data.doctors[0].id) : ''),
        }));
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load the clinic doctors');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => String(doctor.id) === String(form.doctorId)) || null,
    [doctors, form.doctorId]
  );

  const clinicClosed = Boolean(
    clinic && form.date && clinicIsClosedOn(clinic, form.date)
  );

  const slots = useMemo(() => {
    if (!selectedDoctor || !clinic || !form.date || clinicClosed) return [];
    return buildDoctorSlots(selectedDoctor, clinic, form.date);
  }, [selectedDoctor, clinic, form.date, clinicClosed]);

  useEffect(() => {
    if (!form.doctorId || !form.date) {
      queueMicrotask(() => setBookedTimes([]));
      return undefined;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) setSlotsLoading(true);
    });

    clinicManagerApi
      .getAppointments({ date: form.date, doctorId: form.doctorId })
      .then((data) => {
        if (!active) return;
        const booked = data.appointments
          .filter((row) => row.status !== 'cancelled')
          .map((row) => normalizeSlotLabel(row.timeSlot));
        setBookedTimes(booked);
      })
      .catch(() => {
        if (active) setBookedTimes([]);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [form.doctorId, form.date, refreshTick]);

  useEffect(() => {
    if (!form.timeSlot) return;
    if (!slots.includes(form.timeSlot)) {
      queueMicrotask(() => setForm((prev) => ({ ...prev, timeSlot: '' })));
    }
  }, [slots, form.timeSlot]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
    setMessage('');
  };

  const bookedSet = useMemo(
    () => new Set(bookedTimes.map(normalizeSlotLabel)),
    [bookedTimes]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setMessage('');

    try {
      const result = await clinicManagerApi.createWalkIn({
        patientName: form.patientName,
        patientPhone: form.patientPhone,
        doctorId: Number(form.doctorId),
        date: form.date,
        timeSlot: form.timeSlot,
      });
      const appointment = result.appointment || {};
      setBookedTimes((prev) => [
        ...new Set([...prev, normalizeSlotLabel(form.timeSlot)]),
      ]);
      setMessage(
        `${appointment.patientName || form.patientName} booked with ${
          appointment.doctorName || selectedDoctor?.name || 'the doctor'
        } at ${appointment.timeSlot || form.timeSlot} · Queue #${
          appointment.queueNumber || '-'
        }.`
      );
      setForm((prev) => ({
        ...prev,
        patientName: '',
        patientPhone: '',
        timeSlot: '',
      }));
      refresh();
    } catch (err) {
      setError(err.message || 'Could not book the walk-in appointment');
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    Boolean(form.patientName) &&
    Boolean(form.patientPhone) &&
    Boolean(form.doctorId) &&
    Boolean(form.date) &&
    Boolean(form.timeSlot) &&
    !clinicClosed;

  const dayLabel = form.date ? formatDayLabel(form.date) : '';
  const dayKey = form.date ? dayKeyForDate(form.date) : '';

  return (
    <div className="clinic-page clinic-walkin">
      <div className="clinic-page-head">
        <div>
          <h1 className="clinic-page-title">Walk-in Booking</h1>
          <p className="clinic-page-subtitle">
            Fast reception booking. Confirmed slots are removed from the doctor
            calendar immediately.
          </p>
        </div>
      </div>

      {error ? <div className="clinic-alert is-error">{error}</div> : null}
      {message ? (
        <div className="clinic-alert is-success clinic-success-inline">
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="clinic-loading">Loading reception form...</div>
      ) : (
        <div className="clinic-walkin-grid">
          <form className="clinic-card clinic-walkin-form" onSubmit={handleSubmit}>
            <div className="clinic-card-head">
              <div>
                <h2 className="clinic-card-title">
                  <UserPlus size={16} /> Reception details
                </h2>
                <p className="clinic-card-subtitle">
                  Capture the patient and pick an open slot.
                </p>
              </div>
            </div>

            <div className="clinic-form-grid">
              <label className="clinic-field is-wide">
                <span className="clinic-label">Patient name</span>
                <div className="clinic-input-icon">
                  <UserPlus size={15} />
                  <input
                    className="clinic-input"
                    type="text"
                    value={form.patientName}
                    onChange={(event) =>
                      updateField('patientName', event.target.value)
                    }
                    placeholder="Full name"
                    required
                  />
                </div>
              </label>
              <label className="clinic-field">
                <span className="clinic-label">Phone number</span>
                <div className="clinic-input-icon">
                  <Phone size={15} />
                  <input
                    className="clinic-input"
                    type="tel"
                    value={form.patientPhone}
                    onChange={(event) =>
                      updateField('patientPhone', event.target.value)
                    }
                    placeholder="01xxxxxxxxx"
                    required
                  />
                </div>
              </label>
              <label className="clinic-field">
                <span className="clinic-label">Doctor</span>
                <div className="clinic-input-icon">
                  <Stethoscope size={15} />
                  <select
                    className="clinic-select"
                    value={form.doctorId}
                    onChange={(event) =>
                      updateField('doctorId', event.target.value)
                    }
                    required
                  >
                    <option value="">Select a doctor</option>
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.name} · {doctor.specialty}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
              <label className="clinic-field">
                <span className="clinic-label">Date</span>
                <div className="clinic-input-icon">
                  <CalendarDays size={15} />
                  <input
                    className="clinic-input"
                    type="date"
                    min={todayISO()}
                    value={form.date}
                    onChange={(event) => updateField('date', event.target.value)}
                    required
                  />
                </div>
              </label>
            </div>

            <div className="clinic-walkin-slots">
              <div className="clinic-walkin-slots-head">
                <span className="clinic-label">
                  <Clock size={14} /> Open time slots
                </span>
                <span className="clinic-help">
                  {dayLabel}
                  {dayKey ? ` · ${dayKey}` : ''}
                </span>
              </div>

              {clinicClosed ? (
                <div className="clinic-alert is-info clinic-inline-alert">
                  <AlertTriangle size={16} />
                  <span>
                    The clinic is closed on this date. Pick another day or update
                    the clinic hours.
                  </span>
                </div>
              ) : !selectedDoctor ? (
                <p className="clinic-help">Select a doctor to see open slots.</p>
              ) : slotsLoading ? (
                <p className="clinic-help">Checking booked slots...</p>
              ) : slots.length === 0 ? (
                <p className="clinic-help">
                  This doctor does not see patients on the selected day.
                </p>
              ) : (
                <div className="clinic-slot-grid">
                  {slots.map((slot) => {
                    const taken = bookedSet.has(slot);
                    const active = form.timeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`clinic-slot${active ? ' is-active' : ''}${
                          taken ? ' is-taken' : ''
                        }`}
                        disabled={taken || submitting}
                        onClick={() => updateField('timeSlot', slot)}
                      >
                        {slot}
                        {taken ? <span className="clinic-slot-tag">Booked</span> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="clinic-walkin-actions">
              <button
                type="submit"
                className="clinic-btn clinic-btn-primary"
                disabled={!canSubmit || submitting}
              >
                <UserPlus size={16} />
                {submitting ? 'Booking...' : 'Book walk-in'}
              </button>
            </div>
          </form>

          <aside className="clinic-card clinic-walkin-summary">
            <div className="clinic-card-head">
              <div>
                <h2 className="clinic-card-title">Booking summary</h2>
                <p className="clinic-card-subtitle">Review before confirming.</p>
              </div>
            </div>

            <dl className="clinic-walkin-summary-list">
              <div>
                <dt>Patient</dt>
                <dd>{form.patientName || '—'}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{form.patientPhone || '—'}</dd>
              </div>
              <div>
                <dt>Doctor</dt>
                <dd>{selectedDoctor ? selectedDoctor.name : '—'}</dd>
              </div>
              <div>
                <dt>Specialty</dt>
                <dd>{selectedDoctor ? selectedDoctor.specialty : '—'}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{dayLabel || '—'}</dd>
              </div>
              <div>
                <dt>Time slot</dt>
                <dd>{form.timeSlot || '—'}</dd>
              </div>
            </dl>

            <p className="clinic-help">
              {clinic
                ? `Clinic hours: ${clinic.fromDay} - ${clinic.toDay}, ${clinic.opensAt} - ${clinic.closesAt}.`
                : 'Clinic hours load with the doctor list.'}
            </p>

            <div className="clinic-walkin-days">
              <span className="clinic-label">Clinic open days</span>
              <div className="clinic-walkin-day-chips">
                {clinicDays(clinic).map((day) => (
                  <span key={day} className="clinic-day-pill">
                    {day}
                  </span>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
