import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Users,
  CheckCircle2,
  Clock,
  Building2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Eye,
  BadgeCheck,
  MapPin,
  Star,
  Award,
  SearchX,
} from 'lucide-react';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { rate } from '../data/docfinderData';
import { clinicManagerApi } from '../../services/clinicManagerApi';
import { formatDayLabel, todayISO } from '../../utils/clinicSchedule';
import './ClinicDashboard.css';

const STATUS_META = {
  pending: { label: 'Pending', tone: 'pending' },
  confirmed: { label: 'Confirmed', tone: 'confirmed' },
  checked_in: { label: 'Checked-in', tone: 'checked-in' },
  in_consultation: { label: 'In consultation', tone: 'in-consultation' },
  completed: { label: 'Completed', tone: 'completed' },
  cancelled: { label: 'Cancelled', tone: 'cancelled' },
  rescheduled: { label: 'Rescheduled', tone: 'rescheduled' },
};

const STAT_DEFINITIONS = [
  { key: 'total', label: "Today's appointments", icon: CalendarCheck },
  { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'checked_in', label: 'Checked-in', icon: Users },
  { key: 'in_consultation', label: 'In consultation', icon: Clock },
];

function statusMeta(status) {
  return STATUS_META[status] || { label: status || 'Unknown', tone: 'neutral' };
}

function formatWait(minutes) {
  const value = Number(minutes) || 0;
  if (value <= 0) return 'Next in queue';
  return `~${value} min wait`;
}

function formatCurrency(value) {
  return `${Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} EGP`;
}

function resolveConsultationRate(appt) {
  const raw =
    appt?.consultationFee ??
    appt?.doctorFee ??
    appt?.fee ??
    appt?.price ??
    appt?.rate;
  const numeric = Number(raw);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 50;
}

export default function ClinicDashboard() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const today = useMemo(() => todayISO(), []);
  const [showPrescription, setShowPrescription] = useState(false);
  const [currentApt, setCurrentApt] = useState(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setLoading(true);
    });
    clinicManagerApi
      .getOverview(today)
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load the clinic overview');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [today]);

  const handleViewPrescription = (appt) => {
    setCurrentApt(appt);
    setShowPrescription(true);
  };

  const handleClosePrescription = () => {
    setShowPrescription(false);
    setCurrentApt(null);
  };

  const clinic = overview?.clinic || null;
  const counts = overview?.counts || {};
  const appointments = useMemo(() => overview?.appointments || [], [overview]);
  const doctorCount = overview?.doctorCount || 0;
  const approved = clinic ? clinic.isApproved !== false : true;

  const statValues = {
    total: overview?.todayTotal || 0,
    confirmed: counts.confirmed || 0,
    checked_in: counts.checked_in || 0,
    in_consultation: counts.in_consultation || 0,
  };

  const weeklyDateSet = useMemo(() => {
    const dates = new Set();
    const base = new Date(`${today}T00:00:00`);
    const anchor = Number.isNaN(base.getTime()) ? new Date() : base;
    for (let i = 0; i < 7; i += 1) {
      const day = new Date(anchor);
      day.setDate(anchor.getDate() - i);
      dates.add(day.toISOString().slice(0, 10));
    }
    return dates;
  }, [today]);

  const { doctorRevenue, doctorNames, totalTodayRevenue, totalWeeklyRevenue } =
    useMemo(() => {
      const todayByDoctor = {};
      const weekByDoctor = {};
      const namesByDoctor = {};
      let todaySum = 0;
      let weekSum = 0;

      appointments.forEach((appt) => {
        if (appt.status !== 'completed') return;
        const doctorId = String(appt.doctorId ?? appt.doctorName ?? 'unknown');
        const amount = resolveConsultationRate(appt);
        namesByDoctor[doctorId] = appt.doctorName || `Doctor ${doctorId}`;

        if (!appt.date || appt.date === today) {
          todayByDoctor[doctorId] = (todayByDoctor[doctorId] || 0) + amount;
          todaySum += amount;
        }

        if (!appt.date || weeklyDateSet.has(appt.date)) {
          weekByDoctor[doctorId] = (weekByDoctor[doctorId] || 0) + amount;
          weekSum += amount;
        }
      });

      return {
        doctorRevenue: todayByDoctor,
        doctorNames: namesByDoctor,
        totalTodayRevenue: todaySum,
        totalWeeklyRevenue: weekSum,
      };
    }, [appointments, today, weeklyDateSet]);

  const nextAppointments = appointments
    .filter((row) => row.status !== 'cancelled' && row.status !== 'completed')
    .slice(0, 6);

  const revenueDoctorEntries = Object.entries(doctorRevenue);

  return (
    <div className="clinic-page clinic-dashboard">
      <div className="clinic-page-head">
        <div>
          <h1 className="clinic-page-title">Clinic Dashboard</h1>
          <p className="clinic-page-subtitle">
            {formatDayLabel(today)} · Live overview of your clinic today
          </p>
        </div>
        <Link to="/clinic/walk-in" className="clinic-btn clinic-btn-primary">
          <CalendarCheck size={16} />
          New walk-in
        </Link>
      </div>

      {error ? <div className="clinic-alert is-error">{error}</div> : null}

      {!approved ? (
        <div className="clinic-alert is-info clinic-verification-banner">
          <AlertTriangle size={18} />
          <span>
            Your clinic is awaiting Super Admin approval. Booking and public
            visibility stay disabled until it is approved.
          </span>
        </div>
      ) : null}

      {loading ? (
        <div className="clinic-loading">Loading your clinic overview...</div>
      ) : (
        <>
          <section className="clinic-verification-card">
            <div className="clinic-verification-main">
              <div className="clinic-verification-icon">
                <Building2 size={22} />
              </div>
              <div>
                <h2 className="clinic-verification-name">
                  {clinic?.name || 'Your clinic'}
                </h2>
                <p className="clinic-verification-meta">
                  {clinic?.location || 'Location not set'}
                  {clinic?.area ? ` · ${clinic.area}` : ''}
                </p>
              </div>
            </div>
            <span
              className={`clinic-badge ${
                approved ? 'is-approved' : 'is-pending'
              }`}
            >
              {approved ? 'Approved' : 'Pending Admin Approval'}
            </span>
          </section>

          <section className="clinic-stats-grid">
            {STAT_DEFINITIONS.map(({ key, label, icon: Icon }) => (
              <article key={key} className="clinic-stat-card">
                <span className="clinic-stat-icon">
                  <Icon size={20} />
                </span>
                <div>
                  <span className="clinic-stat-value">{statValues[key]}</span>
                  <span className="clinic-stat-label">{label}</span>
                </div>
              </article>
            ))}
          </section>

          <div className="clinic-dashboard-grid">
            <section className="clinic-card">
              <div className="clinic-card-head">
                <div>
                  <h2 className="clinic-card-title">Live queue</h2>
                  <p className="clinic-card-subtitle">
                    Upcoming patients ordered by appointment time
                  </p>
                </div>
                <Link to="/clinic/appointments" className="clinic-inline-link">
                  Manage <ArrowRight size={14} />
                </Link>
              </div>

              {nextAppointments.length === 0 ? (
                <p className="clinic-empty">
                  No active appointments left for today. New bookings will appear
                  here automatically.
                </p>
              ) : (
                <ul className="clinic-queue-list">
                  {nextAppointments.map((appointment) => {
                    const meta = statusMeta(appointment.status);
                    return (
                      <li key={appointment.id} className="clinic-queue-row">
                        <span className="clinic-queue-number">
                          {appointment.queueNumber || '-'}
                        </span>
                        <div className="clinic-queue-info">
                          <span className="clinic-queue-name">
                            {appointment.patientName}
                          </span>
                          <span className="clinic-queue-sub">
                            {appointment.timeSlot} · {appointment.doctorName}
                          </span>
                        </div>
                        <div className="clinic-queue-side">
                          <span className={`clinic-badge is-${meta.tone}`}>
                            {meta.label}
                          </span>
                          <span className="clinic-queue-wait">
                            {formatWait(appointment.estimatedWaitMinutes)}
                          </span>
                        </div>
                        {appointment.status === 'completed' && (
                          <button
                            className="clinic-queue-prescribe-btn"
                            onClick={() => handleViewPrescription(appointment)}
                            title="View prescription"
                          >
                            <Eye size={12} /> Prescription
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

              {overview?.appointments?.length > 0 && (
                <section className="clinic-card">
                  <div className="clinic-card-head">
                    <div>
                      <h2 className="clinic-card-title">Completed appointments</h2>
                      <p className="clinic-card-subtitle">
                        Appointments with prescription details
                      </p>
                    </div>
                  </div>

                  <div className="clinic-appointments-list">
                    {overview.appointments
                      .filter((ap) => ap.status === 'completed')
                      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
                      .map((appt) => (
                        <article key={appt.id} className="dl-card">
                          <DoctorAvatar doctor={appt} className="dl-photo" rounded={false} />

                          <div className="dl-info">
                            <div className="dl-name-row">
                              <h3>{appt.patientName}</h3>
                              <span className="dl-verified">
                                <BadgeCheck size={14} /> Verified
                              </span>
                            </div>

                            <p className="dl-title">{appt.doctorName}</p>

                            <div className="dl-meta">
                              <span>
                                <MapPin size={15} /> {appt.clinic}
                              </span>
                              <span><Clock size={15} /> {appt.timeSlot}</span>
                            </div>

                            <div className="dl-meta">
                              <span className="dl-rating">
                                <Star size={15} /> <strong>{rate(appt.rating || 0)}</strong>
                                <em>({appt.reviews || 0} reviews)</em>
                              </span>
                              <span><Award size={15} /> {appt.experience || 0}+ years experience</span>
                            </div>
                          </div>

                          <div className="dl-actions">
                            <div className="dl-price">
                              <strong>{appt.price} EGP</strong>
                              <span>
                                Consultation &bull; <Clock size={14} /> {appt.duration} min
                              </span>
                            </div>

                            <div className="dl-prescription-btn">
                              <button
                                className="dl-btn dl-btn-outline"
                                onClick={() => handleViewPrescription(appt)}
                                style={{ padding: '6px 12px', fontSize: '12px' }}
                              >
                                <Eye size={12} /> View prescription
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    {overview.appointments.filter((ap) => ap.status === 'completed').length === 0 && (
                      <p className="dl-empty">
                        <SearchX size={20} /> No completed appointments yet
                      </p>
                    )}
                  </div>
                </section>
              )}

              <section className="clinic-card clinic-summary-card">
              <div className="clinic-card-head">
                <div>
                  <h2 className="clinic-card-title">Clinic snapshot</h2>
                  <p className="clinic-card-subtitle">Today at a glance</p>
                </div>
              </div>

              <dl className="clinic-summary-list">
                <div className="clinic-summary-row">
                  <dt>Affiliated doctors</dt>
                  <dd>{doctorCount}</dd>
                </div>
                <div className="clinic-summary-row">
                  <dt>Pending confirmations</dt>
                  <dd>{counts.pending || 0}</dd>
                </div>
                <div className="clinic-summary-row">
                  <dt>Completed today</dt>
                  <dd>{counts.completed || 0}</dd>
                </div>
                <div className="clinic-summary-row">
                  <dt>Cancelled today</dt>
                  <dd>{counts.cancelled || 0}</dd>
                </div>
              </dl>

              <div className="clinic-revenue-card">
                <h3 className="clinic-revenue-heading">
                  <TrendingUp size={16} />
                  <span>Revenue &amp; Booking Summary</span>
                </h3>

                <div className="clinic-revenue-grid">
                  <div className="clinic-revenue-item">
                    <span className="clinic-revenue-label">Today</span>
                    <span className="clinic-revenue-value">
                      {formatCurrency(totalTodayRevenue)}
                    </span>
                  </div>
                  <div className="clinic-revenue-item">
                    <span className="clinic-revenue-label">This Week</span>
                    <span className="clinic-revenue-value is-teal">
                      {formatCurrency(totalWeeklyRevenue)}
                    </span>
                  </div>
                </div>

                {revenueDoctorEntries.length > 0 ? (
                  <div className="clinic-revenue-doctors">
                    {revenueDoctorEntries.map(([doctorId, revenue]) => (
                      <div key={doctorId} className="clinic-revenue-doctor">
                        <span className="clinic-revenue-doctor-name">
                          {doctorNames[doctorId]}
                        </span>
                        <span className="clinic-revenue-doctor-amount">
                          {formatCurrency(revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {showPrescription && currentApt ? (
                <div className="prescription-modal">
                  <div className="prescription-modal-content">
                    <div className="prescription-modal-header">
                      <h3>Prescription Details</h3>
                      <button className="prescription-modal-close" onClick={handleClosePrescription}>
                        <Eye size={16} /> Close
                      </button>
                    </div>
                    <div className="prescription-modal-body">
                      <p className="prescription-diagnosis">
                        <strong>Diagnosis:</strong> {currentApt.diagnosis || 'Not specified'}
                      </p>
                      <p className="prescription-medications">
                        <strong>Medications:</strong> {currentApt.medications || 'Not specified'}
                      </p>
                      <p className="prescription-advice">
                        <strong>Follow-up advice:</strong> {currentApt.advice || 'Not specified'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="clinic-quick-links">
                <Link to="/clinic/profile" className="clinic-quick-link">
                  <Building2 size={15} />
                  <span>Edit clinic profile &amp; hours</span>
                </Link>
                <Link to="/clinic/doctors" className="clinic-quick-link">
                  <Users size={15} />
                  <span>Manage doctors &amp; shifts</span>
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}