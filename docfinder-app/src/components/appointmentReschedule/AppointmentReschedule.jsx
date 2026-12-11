import { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, Clock, X } from 'lucide-react';
import {
  fetchDoctorAvailability,
  rescheduleAppointmentApi,
} from '../../services/appointmentsApi';
import './AppointmentReschedule.css';

function pad(value) {
  return String(value).padStart(2, '0');
}

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function initialDate(appointment) {
  const raw = appointment?.dateISO || appointment?.date || '';
  const today = todayISO();
  return raw && raw >= today ? raw : today;
}

export default function AppointmentReschedule({ appointment, onClose, onRescheduled }) {
  const [date, setDate] = useState(() => initialDate(appointment));
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const doctorId = appointment && appointment.doctorId ? Number(appointment.doctorId) : 0;
  const appointmentId = appointment ? appointment.id : null;

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return undefined;

      if (!doctorId || !date) {
        setSlots([]);
        setLoading(false);
        return undefined;
      }

      setLoading(true);
      setError('');
      setSelectedSlot('');

      return fetchDoctorAvailability(doctorId, date)
        .then((data) => {
          if (!active) return;
          setSlots(Array.isArray(data?.slots) ? data.slots : []);
        })
        .catch((err) => {
          if (!active) return;
          setSlots([]);
          setError((err && err.message) || 'Could not load available times.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [doctorId, date, refreshKey]);

  if (!appointment) return null;

  const currentDateLabel =
    appointment.dayLabel || appointment.dateISO || appointment.date || 'Current date';
  const currentTimeLabel = appointment.timeSlot || appointment.time || 'Current time';
  const canSubmit = Boolean(selectedSlot) && !submitting && !loading;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;

    if (!date || date < todayISO()) {
      setError('Choose today or a future date.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const updated = await rescheduleAppointmentApi(appointmentId, {
        date,
        timeSlot: selectedSlot,
      });
      if (onRescheduled) onRescheduled(updated);
      onClose();
    } catch (err) {
      const status = err && err.status;
      if (status === 409) {
        setError('That time was just booked. Pick another available time.');
        setRefreshKey((value) => value + 1);
      } else if (status === 401) {
        setError('Your session expired. Please sign in again.');
      } else if (err && err.isNetworkError) {
        setError('Could not reach the server. Please try again.');
      } else {
        setError((err && err.message) || 'Could not reschedule the appointment.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ars-overlay" role="presentation" onClick={onClose}>
      <div
        className="ars-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ars-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ars-header">
          <div>
            <span className="ars-eyebrow">Reschedule appointment</span>
            <h2 id="ars-title" className="ars-title">
              {appointment.doctorName || 'Appointment'}
            </h2>
            <p className="ars-current">
              <CalendarDays size={14} />
              <span>{currentDateLabel}</span>
              <Clock size={14} />
              <span>{currentTimeLabel}</span>
            </p>
          </div>
          <button type="button" className="ars-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="ars-body">
            <label className="ars-field">
              <span className="ars-label">New date</span>
              <input
                type="date"
                className="ars-date"
                min={todayISO()}
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>

            <div className="ars-slots">
              <div className="ars-slots-head">
                <span className="ars-label">Available times</span>
                {loading ? <span className="ars-loading">Loading times...</span> : null}
              </div>

              {error ? (
                <p className="ars-error">
                  <AlertCircle size={15} />
                  <span>{error}</span>
                </p>
              ) : null}

              {!loading && !error && slots.length === 0 ? (
                <p className="ars-empty">
                  No available times on this date. Try another day.
                </p>
              ) : null}

              {!loading && slots.length > 0 ? (
                <div className="ars-slot-grid">
                  {slots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`ars-slot ${selectedSlot === slot ? 'is-selected' : ''}`}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="ars-footer">
            <button type="button" className="ars-btn ars-btn-ghost" onClick={onClose}>
              Keep current
            </button>
            <button type="submit" className="ars-btn ars-btn-primary" disabled={!canSubmit}>
              {submitting ? 'Rescheduling...' : 'Confirm new time'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
