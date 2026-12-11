import { useEffect, useMemo, useState } from 'react';
import {
  Stethoscope,
  Pencil,
  X,
  Save,
  CheckCircle2,
  Hourglass,
  UserPlus,
  Search as SearchIcon,
} from 'lucide-react';
import { clinicManagerApi } from '../../services/clinicManagerApi';
import {
  CLINIC_DAY_KEYS,
  clinicDays,
  clinicWindow,
  doctorSchedule,
  minutesToTime,
} from '../../utils/clinicSchedule';
import './ClinicDoctors.css';

const EMPTY_SHIFT = {
  workingDays: [],
  startTime: '09:00',
  endTime: '17:00',
  consultationDuration: 30,
};

function shiftFormFromDoctor(doctor) {
  const schedule = doctorSchedule(doctor);
  return {
    workingDays: schedule.workingDays || [],
    startTime: schedule.startTime || '09:00',
    endTime: schedule.endTime || '17:00',
    consultationDuration: schedule.consultationDuration || 30,
  };
}

function scheduleSummary(doctor) {
  const schedule = doctorSchedule(doctor);
  return {
    days: Array.isArray(schedule.workingDays) ? schedule.workingDays.join(', ') : '',
    hours: `${schedule.startTime || '09:00'} - ${schedule.endTime || '17:00'}`,
    duration: schedule.consultationDuration || 30,
  };
}

export default function ClinicDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [clinic, setClinic] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);
  const [shift, setShift] = useState(EMPTY_SHIFT);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAffiliationForm, setShowAffiliationForm] = useState(false);
  const [selectedDoctorForAffiliation, setSelectedDoctorForAffiliation] = useState(null);

  useEffect(() => {
    let active = true;
    clinicManagerApi
      .getDoctors()
      .then((data) => {
        if (!active) return;
        setDoctors(Array.isArray(data?.doctors) ? data.doctors : []);
        setClinic(data?.clinic || null);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Could not load the clinic doctors');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allowedDays = useMemo(() => clinicDays(clinic), [clinic]);
  const window = useMemo(() => clinicWindow(clinic), [clinic]);

  const minTime =
    window?.opensAtMin != null ? minutesToTime(window.opensAtMin) : undefined;
  const maxTime =
    window?.closesAtMin != null ? minutesToTime(window.closesAtMin) : undefined;

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (doc) =>
        String(doc?.name || '').toLowerCase().includes(q) ||
        String(doc?.specialty || '').toLowerCase().includes(q)
    );
  }, [doctors, searchQuery]);

  const openEditor = (doctor) => {
    setError('');
    setMessage('');
    setEditing(doctor);
    setShift(shiftFormFromDoctor(doctor));
  };

  const closeEditor = () => {
    setEditing(null);
    setShift(EMPTY_SHIFT);
  };

  const toggleDay = (day) => {
    setShift((prev) => {
      const has = prev.workingDays.includes(day);
      return {
        ...prev,
        workingDays: has
          ? prev.workingDays.filter((value) => value !== day)
          : [...prev.workingDays, day],
      };
    });
  };

  const updateShiftField = (key, value) => {
    setShift((prev) => ({ ...prev, [key]: value }));
  };

  const saveShift = async (event) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');

    try {
      const saved = await clinicManagerApi.updateDoctorShift(editing.id, {
        workingDays: shift.workingDays,
        startTime: shift.startTime,
        endTime: shift.endTime,
        consultationDuration: Number(shift.consultationDuration),
      });
      setDoctors((prev) =>
        prev.map((doctor) => (doctor.id === saved.id ? saved : doctor))
      );
      setMessage(`${saved.name} shift updated.`);
      closeEditor();
    } catch (err) {
      setError(err?.message || 'Could not update the doctor shift');
    } finally {
      setSaving(false);
    }
  };

  const openAffiliationForm = (doctor) => {
    setError('');
    setMessage('');
    setSelectedDoctorForAffiliation(doctor || doctors[0] || null);
    setShowAffiliationForm(true);
  };

  const closeAffiliationForm = () => {
    setShowAffiliationForm(false);
    setSelectedDoctorForAffiliation(null);
  };

  const affiliateDoctor = async () => {
    if (!selectedDoctorForAffiliation || !clinic) return;
    setSaving(true);
    setError('');

    try {
      const alreadyBelongs = doctors.some(
        (d) => d.id === selectedDoctorForAffiliation.id && d.clinic !== clinic.name
      );
      if (alreadyBelongs) {
        setError('This doctor is already linked to another clinic');
        setSaving(false);
        return;
      }

      const saved = await clinicManagerApi.affiliateDoctor(selectedDoctorForAffiliation.id);

      setDoctors((prev) =>
        prev.map((doctor) =>
          doctor.id === selectedDoctorForAffiliation.id ? saved : doctor
        )
      );
      setMessage(`${saved.name} is now affiliated with ${clinic.name}.`);
      closeAffiliationForm();
    } catch (err) {
      setError(err?.message || 'Could not affiliate the doctor');
    } finally {
      setSaving(false);
    }
  };

  const affiliatedSchedule = selectedDoctorForAffiliation
    ? doctorSchedule(selectedDoctorForAffiliation)
    : EMPTY_SHIFT;

  return (
    <div className="clinic-page clinic-doctors">
      <div className="clinic-doctors-head">
        <div>
          <h1 className="clinic-page-title">Doctors &amp; Shifts</h1>
          <p className="clinic-page-subtitle">
            {clinic
              ? `Shifts must stay inside ${clinic.fromDay} - ${clinic.toDay}, ${clinic.opensAt} - ${clinic.closesAt}.`
              : 'Review clinic doctors and their shift schedules.'}
          </p>
        </div>

        <div className="clinic-doctors-toolbar">
          <div className="clinic-doctors-search">
            <SearchIcon size={16} className="clinic-doctors-search-icon" />
            <input
              type="search"
              className="clinic-doctors-search-input"
              placeholder="Search doctor or specialty..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          {doctors.length > 0 ? (
            <button
              type="button"
              className="clinic-btn clinic-btn-primary clinic-btn-sm"
              onClick={() => openAffiliationForm(doctors[0])}
            >
              <UserPlus size={15} />
              Affiliate Doctor
            </button>
          ) : null}
        </div>
      </div>

      {error ? <div className="clinic-alert is-error">{error}</div> : null}
      {message ? <div className="clinic-alert is-success">{message}</div> : null}

      {loading ? (
        <div className="clinic-loading">Loading clinic doctors...</div>
      ) : filteredDoctors.length === 0 ? (
        <div className="clinic-card clinic-doctors-empty-card">
          <p className="clinic-empty">
            No doctors match the current view or are linked to this clinic yet.
          </p>
          {searchQuery ? (
            <button
              type="button"
              className="clinic-btn clinic-btn-ghost clinic-btn-sm"
              onClick={() => setSearchQuery('')}
            >
              Clear search
            </button>
          ) : null}
        </div>
      ) : (
        <div className="clinic-doctor-grid">
          {filteredDoctors.map((doctor) => {
            const summary = scheduleSummary(doctor);
            const approved = doctor.approved !== false;
            return (
              <article key={doctor.id} className="clinic-doctor-card">
                <div className="clinic-doctor-head">
                  <div className="clinic-doctor-avatar">
                    <Stethoscope size={20} />
                  </div>
                  <div className="clinic-doctor-titles">
                    <h2 className="clinic-doctor-name">{doctor.name}</h2>
                    <span className="clinic-doctor-specialty">
                      {doctor.specialty}
                    </span>
                  </div>
                  <span
                    className={`clinic-badge ${
                      approved ? 'is-approved' : 'is-pending'
                    }`}
                  >
                    {approved ? (
                      <>
                        <CheckCircle2 size={12} /> Active
                      </>
                    ) : (
                      <>
                        <Hourglass size={12} /> Pending
                      </>
                    )}
                  </span>
                </div>

                <dl className="clinic-doctor-schedule">
                  <div>
                    <dt>Working days</dt>
                    <dd>{summary.days || 'Not set'}</dd>
                  </div>
                  <div>
                    <dt>Shift hours</dt>
                    <dd>{summary.hours}</dd>
                  </div>
                  <div>
                    <dt>Slot length</dt>
                    <dd>{summary.duration} min</dd>
                  </div>
                </dl>

                <div className="clinic-doctor-actions">
                  <button
                    type="button"
                    className="clinic-btn clinic-btn-ghost clinic-btn-sm clinic-doctor-edit"
                    onClick={() => openEditor(doctor)}
                  >
                    <Pencil size={14} />
                    Edit shift
                  </button>
                  <button
                    type="button"
                    className="clinic-btn clinic-btn-ghost clinic-btn-sm clinic-doctor-edit"
                    onClick={() => openAffiliationForm(doctor)}
                  >
                    <UserPlus size={14} />
                    Affiliate
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing ? (
        <div className="clinic-modal-backdrop" role="presentation" onClick={closeEditor}>
          <div
            className="clinic-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Edit ${editing.name} shift`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="clinic-modal-head">
              <div>
                <h2 className="clinic-card-title">Edit shift</h2>
                <p className="clinic-card-subtitle">{editing.name}</p>
              </div>
              <button
                type="button"
                className="clinic-modal-close"
                aria-label="Close"
                onClick={closeEditor}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveShift} className="clinic-shift-form">
              <div className="clinic-field">
                <span className="clinic-label">Working days</span>
                <div className="clinic-day-picker">
                  {CLINIC_DAY_KEYS.map((day) => {
                    const allowed = allowedDays.includes(day);
                    const active = shift.workingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        className={`clinic-day-chip${
                          active ? ' is-active' : ''
                        }${allowed ? '' : ' is-disabled'}`}
                        disabled={!allowed}
                        aria-pressed={active}
                        onClick={() => toggleDay(day)}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <span className="clinic-help">
                  Days the clinic is closed are disabled.
                </span>
              </div>

              <div className="clinic-form-grid">
                <label className="clinic-field">
                  <span className="clinic-label">Shift starts</span>
                  <input
                    className="clinic-input"
                    type="time"
                    min={minTime}
                    max={maxTime}
                    value={shift.startTime}
                    onChange={(event) =>
                      updateShiftField('startTime', event.target.value)
                    }
                    required
                  />
                </label>
                <label className="clinic-field">
                  <span className="clinic-label">Shift ends</span>
                  <input
                    className="clinic-input"
                    type="time"
                    min={minTime}
                    max={maxTime}
                    value={shift.endTime}
                    onChange={(event) =>
                      updateShiftField('endTime', event.target.value)
                    }
                    required
                  />
                </label>
                <label className="clinic-field">
                  <span className="clinic-label">Slot length (minutes)</span>
                  <input
                    className="clinic-input"
                    type="number"
                    min="5"
                    max="240"
                    step="5"
                    value={shift.consultationDuration}
                    onChange={(event) =>
                      updateShiftField('consultationDuration', event.target.value)
                    }
                    required
                  />
                </label>
              </div>

              <div className="clinic-modal-actions">
                <button
                  type="button"
                  className="clinic-btn clinic-btn-ghost"
                  onClick={closeEditor}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="clinic-btn clinic-btn-primary"
                  disabled={saving || shift.workingDays.length === 0}
                >
                  <Save size={15} />
                  {saving ? 'Saving...' : 'Save shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {showAffiliationForm && selectedDoctorForAffiliation ? (
        <div className="clinic-modal-backdrop" role="presentation" onClick={closeAffiliationForm}>
          <div
            className="clinic-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Affiliate ${selectedDoctorForAffiliation.name} to clinic`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="clinic-modal-head">
              <div>
                <h2 className="clinic-card-title">Affiliate doctor to clinic</h2>
                <p className="clinic-card-subtitle">
                  {selectedDoctorForAffiliation.name} · {selectedDoctorForAffiliation.specialty}
                </p>
              </div>
              <button
                type="button"
                className="clinic-modal-close"
                aria-label="Close"
                onClick={closeAffiliationForm}
              >
                <X size={18} />
              </button>
            </div>

            <form className="clinic-affiliation-form">
              <div className="clinic-field">
                <span className="clinic-label">Working days</span>
                <div className="clinic-day-picker">
                  {CLINIC_DAY_KEYS.map((day) => {
                    const allowed = allowedDays.includes(day);
                    const active = (affiliatedSchedule.workingDays || []).includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        className={`clinic-day-chip${
                          active ? ' is-active' : ''
                        }${allowed ? '' : ' is-disabled'}`}
                        disabled={!allowed}
                        aria-pressed={active}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <span className="clinic-help">
                  Selected doctor shift is validated against clinic hours.
                </span>
              </div>

              <div className="clinic-form-grid">
                <label className="clinic-field">
                  <span className="clinic-label">Shift starts</span>
                  <input
                    className="clinic-input"
                    type="time"
                    min={minTime}
                    max={maxTime}
                    value={affiliatedSchedule.startTime || ''}
                    readOnly
                  />
                </label>
                <label className="clinic-field">
                  <span className="clinic-label">Shift ends</span>
                  <input
                    className="clinic-input"
                    type="time"
                    min={minTime}
                    max={maxTime}
                    value={affiliatedSchedule.endTime || ''}
                    readOnly
                  />
                </label>
                <label className="clinic-field">
                  <span className="clinic-label">Slot length (minutes)</span>
                  <input
                    className="clinic-input"
                    type="number"
                    min="5"
                    max="240"
                    step="5"
                    value={affiliatedSchedule.consultationDuration || 30}
                    readOnly
                  />
                </label>
              </div>

              <div className="clinic-modal-actions">
                <button
                  type="button"
                  className="clinic-btn clinic-btn-ghost"
                  onClick={closeAffiliationForm}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="clinic-btn clinic-btn-primary"
                  onClick={affiliateDoctor}
                  disabled={saving}
                >
                  <Save size={15} />
                  {saving ? 'Saving...' : 'Affiliate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}