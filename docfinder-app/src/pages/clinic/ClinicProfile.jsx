import { useEffect, useMemo, useState } from 'react';
import { Building2, Clock, CalendarOff, Plus, Trash2, Save } from 'lucide-react';
import { useClinicProfile } from '../../hooks/useClinicProfile';
import { clinicManagerApi } from '../../services/clinicManagerApi';
import {
  CLINIC_DAY_KEYS,
  clinicDays,
  clinicWindow,
  formatDayLabel,
  minutesToTime,
  todayISO,
} from '../../utils/clinicSchedule';
import './ClinicProfile.css';

const EMPTY_FORM = {
  name: '',
  location: '',
  area: '',
  address: '',
  phone: '',
  fromDay: 'Sat',
  toDay: 'Thu',
  opensAt: '09:00',
  closesAt: '21:00',
  closedDates: [],
};

function buildForm(clinic) {
  if (!clinic) return EMPTY_FORM;

  const days = clinicDays(clinic);
  const window = clinicWindow(clinic);

  return {
    name: clinic.name || '',
    location: clinic.location || '',
    area: clinic.area || '',
    address: clinic.address || '',
    phone: clinic.phone || '',
    fromDay: clinic.fromDay || days[0] || 'Sat',
    toDay: clinic.toDay || days[days.length - 1] || 'Thu',
    opensAt:
      clinic.opensAt ||
      (window.opensAtMin != null ? minutesToTime(window.opensAtMin) : '09:00'),
    closesAt:
      clinic.closesAt ||
      (window.closesAtMin != null ? minutesToTime(window.closesAtMin) : '21:00'),
    closedDates: Array.isArray(clinic.closedDates) ? clinic.closedDates : [],
  };
}

export default function ClinicProfile() {
  const { clinic, setClinic, loading, error: loadError, reload } = useClinicProfile();
  const [form, setForm] = useState(EMPTY_FORM);
  const [newClosedDate, setNewClosedDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const today = useMemo(() => todayISO(), []);

  useEffect(() => {
    if (clinic) queueMicrotask(() => setForm(buildForm(clinic)));
  }, [clinic]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const addClosedDate = () => {
    if (!newClosedDate) return;
    setForm((prev) => {
      if (prev.closedDates.includes(newClosedDate)) return prev;
      return {
        ...prev,
        closedDates: [...prev.closedDates, newClosedDate].sort(),
      };
    });
    setNewClosedDate('');
  };

  const removeClosedDate = (date) => {
    setForm((prev) => ({
      ...prev,
      closedDates: prev.closedDates.filter((value) => value !== date),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const saved = await clinicManagerApi.updateClinic({
        name: form.name,
        location: form.location,
        area: form.area,
        address: form.address,
        phone: form.phone,
        fromDay: form.fromDay,
        toDay: form.toDay,
        opensAt: form.opensAt,
        closesAt: form.closesAt,
        closedDates: form.closedDates,
      });
      setClinic(saved);
      setForm(buildForm(saved));
      setMessage('Clinic profile and availability updated.');
    } catch (err) {
      setError(err.message || 'Could not save the clinic profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="clinic-page">
        <div className="clinic-loading">Loading the clinic profile...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="clinic-page">
        <div className="clinic-alert is-error">{loadError}</div>
        <button type="button" className="clinic-btn clinic-btn-ghost" onClick={reload}>
          Try again
        </button>
      </div>
    );
  }

  const approved = clinic ? clinic.isApproved !== false : false;

  return (
    <div className="clinic-page clinic-profile">
      <div className="clinic-page-head">
        <div>
          <h1 className="clinic-page-title">Clinic &amp; Hours</h1>
          <p className="clinic-page-subtitle">
            Manage verification, working days, operating hours and closed dates.
          </p>
        </div>
        <span className={`clinic-badge ${approved ? 'is-approved' : 'is-pending'}`}>
          {approved ? 'Approved' : 'Pending Admin Approval'}
        </span>
      </div>

      {!approved ? (
        <div className="clinic-alert is-info">
          An admin must approve this clinic before it appears publicly or accepts
          new bookings. You can still prepare the profile and schedule now.
        </div>
      ) : null}

      {error ? <div className="clinic-alert is-error">{error}</div> : null}
      {message ? <div className="clinic-alert is-success">{message}</div> : null}

      <form onSubmit={handleSubmit} className="clinic-profile-form">
        <section className="clinic-card">
          <div className="clinic-card-head">
            <div>
              <h2 className="clinic-card-title">
                <Building2 size={17} /> Clinic profile
              </h2>
              <p className="clinic-card-subtitle">
                Shown on your public clinic page once approved.
              </p>
            </div>
          </div>

          <div className="clinic-form-grid">
            <label className="clinic-field is-wide">
              <span className="clinic-label">Clinic name</span>
              <input
                className="clinic-input"
                type="text"
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                required
              />
            </label>
            <label className="clinic-field">
              <span className="clinic-label">City</span>
              <input
                className="clinic-input"
                type="text"
                value={form.location}
                onChange={(event) => updateField('location', event.target.value)}
              />
            </label>
            <label className="clinic-field">
              <span className="clinic-label">Area</span>
              <input
                className="clinic-input"
                type="text"
                value={form.area}
                onChange={(event) => updateField('area', event.target.value)}
              />
            </label>
            <label className="clinic-field">
              <span className="clinic-label">Phone</span>
              <input
                className="clinic-input"
                type="tel"
                value={form.phone}
                onChange={(event) => updateField('phone', event.target.value)}
              />
            </label>
            <label className="clinic-field is-wide">
              <span className="clinic-label">Address</span>
              <input
                className="clinic-input"
                type="text"
                value={form.address}
                onChange={(event) => updateField('address', event.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="clinic-card">
          <div className="clinic-card-head">
            <div>
              <h2 className="clinic-card-title">
                <Clock size={17} /> Working days &amp; hours
              </h2>
              <p className="clinic-card-subtitle">
                Doctor shifts are limited to this window and every doctor
                calendar follows it.
              </p>
            </div>
          </div>

          <div className="clinic-form-grid">
            <label className="clinic-field">
              <span className="clinic-label">From day</span>
              <select
                className="clinic-select"
                value={form.fromDay}
                onChange={(event) => updateField('fromDay', event.target.value)}
              >
                {CLINIC_DAY_KEYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label className="clinic-field">
              <span className="clinic-label">To day</span>
              <select
                className="clinic-select"
                value={form.toDay}
                onChange={(event) => updateField('toDay', event.target.value)}
              >
                {CLINIC_DAY_KEYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label className="clinic-field">
              <span className="clinic-label">Opens at</span>
              <input
                className="clinic-input"
                type="time"
                value={form.opensAt}
                onChange={(event) => updateField('opensAt', event.target.value)}
                required
              />
            </label>
            <label className="clinic-field">
              <span className="clinic-label">Closes at</span>
              <input
                className="clinic-input"
                type="time"
                value={form.closesAt}
                onChange={(event) => updateField('closesAt', event.target.value)}
                required
              />
            </label>
          </div>

          <p className="clinic-help clinic-hours-preview">
            Patients can book between {form.opensAt} and {form.closesAt} from{' '}
            {form.fromDay} to {form.toDay}.
          </p>
        </section>

        <section className="clinic-card">
          <div className="clinic-card-head">
            <div>
              <h2 className="clinic-card-title">
                <CalendarOff size={17} /> Closed dates
              </h2>
              <p className="clinic-card-subtitle">
                These dates are disabled in every doctor booking calendar.
              </p>
            </div>
          </div>

          <div className="clinic-closed-add">
            <input
              className="clinic-input"
              type="date"
              min={today}
              value={newClosedDate}
              onChange={(event) => setNewClosedDate(event.target.value)}
            />
            <button
              type="button"
              className="clinic-btn clinic-btn-ghost"
              onClick={addClosedDate}
              disabled={!newClosedDate}
            >
              <Plus size={15} />
              Add closed date
            </button>
          </div>

          {form.closedDates.length === 0 ? (
            <p className="clinic-help">No closed dates yet.</p>
          ) : (
            <ul className="clinic-closed-list">
              {form.closedDates.map((date) => (
                <li key={date} className="clinic-closed-item">
                  <span>{formatDayLabel(date)}</span>
                  <button
                    type="button"
                    className="clinic-closed-remove"
                    aria-label={`Remove ${date}`}
                    onClick={() => removeClosedDate(date)}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="clinic-profile-actions">
          <button
            type="submit"
            className="clinic-btn clinic-btn-primary"
            disabled={saving}
          >
            <Save size={16} />
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
