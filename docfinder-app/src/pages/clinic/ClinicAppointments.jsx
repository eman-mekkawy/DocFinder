import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  PlayCircle,
  LogIn,
  RotateCcw,
  Filter,
  Clock,
} from 'lucide-react';
import { clinicManagerApi } from '../../services/clinicManagerApi';
import AppointmentReschedule from '../../components/appointmentReschedule/AppointmentReschedule';
import { doctorSchedule, formatDayLabel, todayISO } from '../../utils/clinicSchedule';
import './ClinicAppointments.css';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'checked_in', label: 'Checked-in' },
  { value: 'in_consultation', label: 'In consultation' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const STATUS_META = {
  pending: { label: 'Pending', tone: 'pending' },
  confirmed: { label: 'Confirmed', tone: 'confirmed' },
  checked_in: { label: 'Checked-in', tone: 'checked-in' },
  in_consultation: { label: 'In consultation', tone: 'in-consultation' },
  completed: { label: 'Completed', tone: 'completed' },
  cancelled: { label: 'Cancelled', tone: 'cancelled' },
  rescheduled: { label: 'Rescheduled', tone: 'rescheduled' },
};

const NEXT_ACTIONS = {
  pending: { status: 'confirmed', label: 'Confirm', icon: CheckCircle2 },
  rescheduled: { status: 'confirmed', label: 'Confirm', icon: CheckCircle2 },
  confirmed: { status: 'checked_in', label: 'Check in', icon: LogIn },
  checked_in: {
    status: 'in_consultation',
    label: 'Start consultation',
    icon: PlayCircle,
  },
  in_consultation: {
    status: 'completed',
    label: 'Complete',
    icon: CheckCircle2,
  },
  cancelled: { status: 'confirmed', label: 'Restore', icon: RotateCcw },
};

function statusMeta(status) {
  return STATUS_META[status] || { label: status || 'Unknown', tone: 'neutral' };
}

function formatWait(minutes) {
  const value = Number(minutes) || 0;
  return value <= 0 ? 'Now' : `~${value} min`;
}

function formatDelay(minutes) {
  const value = Number(minutes) || 0;
  if (value <= 0) return '';
  return `Delayed ~${value} min`;
}

export default function ClinicAppointments() {
  const [filters, setFilters] = useState({
    date: todayISO(),
    doctorId: '',
    status: '',
    search: '',
  });
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);

  const refresh = useCallback(() => {
    setRefreshTick((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    clinicManagerApi
      .getDoctors()
      .then((data) => {
        if (active) setDoctors(data.doctors);
      })
      .catch(() => {
        if (active) setDoctors([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return undefined;
      setLoading(true);
      setError('');

      return clinicManagerApi
        .getAppointments({
          date: filters.date,
          doctorId: filters.doctorId,
          status: filters.status,
        })
        .then((data) => {
          if (active) setAppointments(data.appointments);
        })
        .catch((err) => {
          if (active) setError(err.message || 'Could not load appointments');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [filters.date, filters.doctorId, filters.status, refreshTick]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const moveStatus = async (appointment, status) => {
    setBusyId(appointment.id);
    setError('');
    setMessage('');
    try {
      await clinicManagerApi.updateAppointmentStatus(appointment.id, status);
      const meta = statusMeta(status);
      setMessage(
        `${appointment.patientName} moved to ${meta.label}. Queue numbers refreshed.`
      );
      refresh();
    } catch (err) {
      setError(err.message || 'Could not update the appointment');
    } finally {
      setBusyId(null);
    }
  };

  const handleRescheduled = (updated) => {
    setError('');
    setMessage(
      `${updated.patientName || 'Appointment'} rescheduled to ${
        updated.dayLabel || updated.dateISO || updated.date
      } at ${updated.timeSlot}. The previous slot is available again.`
    );
    setRescheduleTarget(null);
    refresh();
  };

  const activeCount = useMemo(
    () =>
      appointments.filter(
        (row) =>
          row.status !== 'completed' && row.status !== 'cancelled'
      ).length,
    [appointments]
  );

  return (
    <div className="clinic-page clinic-appointments">
      <div className="clinic-page-head">
        <div>
          <h1 className="clinic-page-title">Appointments &amp; Live Queue</h1>
          <p className="clinic-page-subtitle">
            {filters.date ? formatDayLabel(filters.date) : 'All dates'} ·{' '}
            {activeCount} active appointment{activeCount === 1 ? '' : 's'} in view
          </p>
        </div>
        <button type="button" className="clinic-btn clinic-btn-ghost" onClick={refresh}>
          <RotateCcw size={15} />
          Refresh queue
        </button>
      </div>

      {error ? <div className="clinic-alert is-error">{error}</div> : null}
      {message ? <div className="clinic-alert is-success">{message}</div> : null}

      <section className="clinic-card clinic-filters">
        <div className="clinic-card-head">
          <div>
            <h2 className="clinic-card-title">
              <Filter size={16} /> Filters
            </h2>
          </div>
        </div>

        <div className="clinic-filters-grid">
          <label className="clinic-field">
            <span className="clinic-label">Date</span>
            <input
              className="clinic-input"
              type="date"
              value={filters.date}
              onChange={(event) => updateFilter('date', event.target.value)}
            />
          </label>
          <label className="clinic-field">
            <span className="clinic-label">Doctor</span>
            <select
              className="clinic-select"
              value={filters.doctorId}
              onChange={(event) => updateFilter('doctorId', event.target.value)}
            >
              <option value="">All doctors</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name}
                </option>
              ))}
            </select>
          </label>
          <label className="clinic-field">
            <span className="clinic-label">Status</span>
            <select
              className="clinic-select"
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => {
                const value = option.value || '';
                return (
                  <option key={option.value || 'all'} value={value}>
                    {option.label}
                  </option>
                );
              })}
            </select>
          </label>
          <label className="clinic-field">
            <span className="clinic-label">Search</span>
            <input
              className="clinic-input clinic-input-search"
              type="text"
              placeholder="Patient name or phone"
              value={filters.search}
              onChange={(event) => updateFilter('search', event.target.value)}
            />
          </label>
          <div className="clinic-field clinic-filter-reset">
            <span className="clinic-label">&nbsp;</span>
            <button
              type="button"
              className="clinic-btn clinic-btn-ghost"
              onClick={() =>
                setFilters({
                  date: todayISO(),
                  doctorId: '',
                  status: '',
                  search: '',
                })
              }
            >
              Reset to today
            </button>
          </div>
        </div>
      </section>

      <section className="clinic-card clinic-appointments-card">
        {loading ? (
          <div className="clinic-loading">Loading appointments...</div>
        ) : appointments.length === 0 ? (
          <p className="clinic-empty">
            No appointments match these filters. Try another date or clear the
            filters.
          </p>
        ) : (
          <div className="clinic-table-wrap">
            <table className="clinic-table">
              <thead>
                <tr>
                  <th>Queue</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Time</th>
                  <th>Wait</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appointment) => {
                  const meta = statusMeta(appointment.status);
                  const next = NEXT_ACTIONS[appointment.status];
                  const cancellable =
                    appointment.status !== 'cancelled' &&
                    appointment.status !== 'completed';
                  const busy = busyId === appointment.id;
                  const delayBadge = appointment.status === 'in_consultation'
                    ? formatDelay(appointment.estimatedWaitMinutes - appointment.queueNumber * (doctorSchedule(appointment).consultationDuration || 30))
                    : null;

                  return (
                    <tr key={appointment.id}>
                      <td>
                        <span className="clinic-queue-pill">
                          {appointment.queueNumber || '-'}
                        </span>
                      </td>
                      <td>
                        <div className="clinic-cell-stack">
                          <span className="clinic-cell-strong">
                            {appointment.patientName}
                          </span>
                          <span className="clinic-cell-muted">
                            {appointment.patientPhone || 'No phone on file'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="clinic-cell-stack">
                          <span className="clinic-cell-strong">
                            {appointment.doctorName}
                          </span>
                          <span className="clinic-cell-muted">
                            {appointment.specialty || 'Consultation'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="clinic-cell-stack">
                          <span className="clinic-cell-strong">
                            <Clock size={13} /> {appointment.timeSlot}
                          </span>
                          <span className="clinic-cell-muted">
                            {appointment.date}
                          </span>
                        </div>
                      </td>
                      <td>{formatWait(appointment.estimatedWaitMinutes)}</td>
                      <td>
                        <span className={`clinic-badge is-${meta.tone}`}>
                          {meta.label}
                        </span>
                        {delayBadge && <span className="clinic-badge is-info clinic-badge-delay">{delayBadge}</span>}
                      </td>
                      <td>
                        <div className="clinic-row-actions">
                          {next ? (
                            <button
                              type="button"
                              className="clinic-btn clinic-btn-primary clinic-btn-sm"
                              disabled={busy}
                              onClick={() => moveStatus(appointment, next.status)}
                            >
                              <next.icon size={14} />
                              {busy ? 'Saving...' : next.label}
                            </button>
                          ) : null}
                          {cancellable ? (
                            <button
                              type="button"
                              className="clinic-btn clinic-btn-secondary clinic-btn-sm"
                              disabled={busy}
                              onClick={() => setRescheduleTarget(appointment)}
                            >
                              <RotateCcw size={14} />
                              Reschedule
                            </button>
                          ) : null}
                          {appointment.status !== 'cancelled' && appointment.status !== 'completed' ? (
                            <button
                              type="button"
                              className="clinic-btn clinic-btn-secondary clinic-btn-sm"
                              disabled={busy}
                              onClick={() => moveStatus(appointment, 'cancelled')}
                            >
                              <XCircle size={14} />
                              Cancel
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {rescheduleTarget ? (
        <AppointmentReschedule
          appointment={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onRescheduled={handleRescheduled}
        />
      ) : null}
    </div>
  );
}