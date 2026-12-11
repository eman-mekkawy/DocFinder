import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PieChart,
  CalendarDays,
  FileText,
  Heart,
  Star,
  Settings,
  SlidersHorizontal,
  CheckCircle2,
  ShieldCheck,
  CalendarCheck,
  Building2,
  Calendar,
  UserCheck,
  CalendarPlus,
  Lock,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import '../../styles/style.css';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { fetchMyAppointments } from '../../services/appointmentsApi';
import { resolveImageSrc } from '../../services/catalogApi';
import { getStoredPatient, clearAuthSession } from '../../utils/patientAuth';
import { getSession } from '../../services/docfinderAuth';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart, active: true },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays },
  { label: 'Medical Records', to: '/medical-records', icon: FileText },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart },
  { label: 'Reviews', to: '/reviews-activity', icon: Star },
  { label: 'Health Preferences', to: '/settings?tab=preferences', icon: SlidersHorizontal },
  { label: 'Settings', to: '/settings?tab=account', icon: Settings },
];

const BASE_FAVORITE_DOCTORS_KEY = 'docfinder_favorites';
const BASE_SAVED_CLINICS_KEY = 'docfinder_saved_clinics';
const LEGACY_SAVED_CLINICS_KEY = 'docfinder_clinic_favorites';

const PATIENT_AVATAR_FALLBACK = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="64" fill="#E6F5F6"/><circle cx="64" cy="50" r="23" fill="#163452"/><path d="M18 128c0-25 21-42 46-42s46 17 46 42z" fill="#0D9488"/></svg>'
)}`;

function resolveRawPatientId(user) {
  const session = getSession();
  const raw =
    user?.profileId ??
    user?.id ??
    user?._id ??
    user?.patientId ??
    session?._id ??
    session?.id ??
    session?.userId;
  return raw == null ? '' : String(raw).trim();
}

function formatFriendlyPatientCode(rawId) {
  if (!rawId) return 'Pending';
  const clean = rawId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!clean) return 'Pending';
  return `PT-${clean.slice(-4)}`;
}

function readIdsFromKey(key) {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function countPatientFavorites(patientId, baseKey, legacyKey = null) {
  if (patientId) {
    const scopedList = readIdsFromKey(`${baseKey}_${patientId}`);
    if (Array.isArray(scopedList)) return scopedList.length;

    if (legacyKey) {
      const legacyScoped = readIdsFromKey(`${legacyKey}_${patientId}`);
      if (Array.isArray(legacyScoped)) return legacyScoped.length;
    }

    return 0;
  }

  const activeList = readIdsFromKey(`${baseKey}_active`);
  if (Array.isArray(activeList)) return activeList.length;

  const baseList = readIdsFromKey(baseKey);
  if (Array.isArray(baseList)) return baseList.length;

  if (legacyKey) {
    const legacyBase = readIdsFromKey(legacyKey);
    if (Array.isArray(legacyBase)) return legacyBase.length;
  }

  return 0;
}

function isAccountVerified(user) {
  return Boolean(
    user?.isVerified ||
      user?.emailVerified ||
      user?.verified ||
      user?.status === 'verified'
  );
}

export default function PatientDashboard() {
  const navigate = useNavigate();

  const savedPatient = getStoredPatient();
  const isAuthenticated = Boolean(savedPatient);
  const rawId = resolveRawPatientId(savedPatient);
  const verifiedAccount = isAccountVerified(savedPatient);

  const patient = savedPatient
    ? {
        ...savedPatient,
        name: savedPatient.name || 'Patient',
        patientId: rawId,
        patientCode: formatFriendlyPatientCode(rawId),
        since: savedPatient.email || 'DocFinder Patient',
        avatar: resolveImageSrc(savedPatient.avatar, PATIENT_AVATAR_FALLBACK),
      }
    : null;

  const [stats, setStats] = useState({ upcoming: 0, completed: 0, cancelled: 0 });
  const [nextAppointment, setNextAppointment] = useState(null);
  const [favoriteCount, setFavoriteCount] = useState(() =>
    countPatientFavorites(rawId, BASE_FAVORITE_DOCTORS_KEY)
  );
  const [savedClinicCount, setSavedClinicCount] = useState(() =>
    countPatientFavorites(rawId, BASE_SAVED_CLINICS_KEY, LEGACY_SAVED_CLINICS_KEY)
  );

  useEffect(() => {
    queueMicrotask(() => {
      setFavoriteCount(countPatientFavorites(rawId, BASE_FAVORITE_DOCTORS_KEY));
      setSavedClinicCount(
        countPatientFavorites(rawId, BASE_SAVED_CLINICS_KEY, LEGACY_SAVED_CLINICS_KEY)
      );
    });
  }, [rawId]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let active = true;

    async function loadDashboardData() {
      try {
        const list = await fetchMyAppointments();
        if (!active) return;

        const safeList = Array.isArray(list) ? list : [];
        const upcoming = safeList.filter((apt) => apt.statusGroup === 'upcoming');
        const completed = safeList.filter((apt) => apt.status === 'completed');
        const cancelled = safeList.filter((apt) => apt.status === 'cancelled');

        setStats({
          upcoming: upcoming.length,
          completed: completed.length,
          cancelled: cancelled.length,
        });

        if (upcoming.length === 0) {
          setNextAppointment(null);
        } else {
          const first = upcoming[0];
          const queueText = first.queueNumber ? ` - Queue #${first.queueNumber}` : '';
          const waitText = first.estimatedWaitMinutes
            ? ` (~${first.estimatedWaitMinutes} min wait)`
            : '';

          setNextAppointment({
            id: first.id,
            doctorId: first.doctorId,
            doctorName: first.doctorName,
            specialty: first.specialty,
            clinic: first.clinic,
            dateTimeLabel: `${first.dayLabel || first.dateISO} - ${first.timeSlot}${queueText}${waitText}`,
            doctorImage: first.doctorImage,
            doctorGender: first.doctorGender || first.gender || '',
            statusLabel: first.statusLabel,
            timeSlot: first.timeSlot,
            dayName: first.dayName,
            dayNumber: first.dayNumber,
            month: first.month,
          });
        }
      } catch {
        if (active) {
          setStats({ upcoming: 0, completed: 0, cancelled: 0 });
          setNextAppointment(null);
        }
      }
    }

    loadDashboardData();

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="pd-page">
        <div className="pd-container pd-container--auth">
          <div className="card custom-card pd-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="pd-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold pd-navy mb-2">Patient Account Required</h2>
            <p className="text-muted mb-4">
              You can browse doctors, specialties, and clinics freely. Sign in or create a patient
              account to access your dashboard and book appointments.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/patient-dashboard' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/patient-dashboard' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none pd-teal fw-semibold"
              >
                Continue Browsing Doctors
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="pd-page">
      <div className="pd-container">
        <div className="row g-4">
          <div className="col-lg-3">
            <div className="card custom-card p-3 mb-4 text-center">
              <img
                src={patient.avatar}
                className="rounded-circle mx-auto mb-3 border shadow-sm"
                width="90"
                height="90"
                alt={patient.name}
              />
              <h5 className="fw-bold pd-navy mb-1">{patient.name}</h5>
              <p className="text-muted small mb-3">{patient.since}</p>
              <hr className="text-muted opacity-25" />

              <div className="sidebar-nav text-start">
                {sidebarLinks.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      className={item.active ? 'active' : ''}
                    >
                      <IconComp size={17} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-outline-danger btn-sm w-100 mt-3 d-inline-flex align-items-center justify-content-center gap-2"
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          </div>

          <div className="col-lg-9">
            <div className="card custom-card p-4 mb-4 pd-welcome-banner">
              <h2 className="fw-bold pd-navy mb-1">
                Patient Dashboard, {patient.name.split(' ')[0]}!
              </h2>
              <p className="text-muted small mb-4">
                Take care of your health, it&apos;s the most important thing.
              </p>

              <div className="pd-account-banner">
                <div className="pd-account-profile">
                  <div className="pd-account-avatar-wrap">
                    <img
                      src={patient.avatar}
                      className="pd-account-avatar"
                      alt={patient.name}
                    />
                  </div>
                  <div className="pd-account-meta">
                    <h4 className="pd-account-name">{patient.name}</h4>
                    <p className="pd-account-id">Member Code: {patient.patientCode}</p>
                    <span className="pd-verified-pill">
                      {verifiedAccount ? (
                        <>
                          <CheckCircle2 size={14} /> Verified Account
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={14} /> Account Ready
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="pd-priority-badge">
                  <small>Your Health</small>
                  <strong>Our Priority</strong>
                </div>
              </div>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-6 col-md-3">
                <div className="card custom-card p-3">
                  <span className="text-muted small fw-bold">Upcoming Appointment</span>
                  <h3 className="fw-bold pd-navy mt-2 mb-0">{stats.upcoming}</h3>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="card custom-card p-3">
                  <span className="text-muted small fw-bold">Completed Visits</span>
                  <h3 className="fw-bold pd-navy mt-2 mb-0">{stats.completed}</h3>
                  <p className="text-muted small mb-0">Cancelled: {stats.cancelled}</p>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="card custom-card p-3">
                  <span className="text-muted small fw-bold">Favorite Doctors</span>
                  <h3 className="fw-bold pd-navy mt-2 mb-0">{favoriteCount}</h3>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="card custom-card p-3">
                  <span className="text-muted small fw-bold">Saved Clinics</span>
                  <h3 className="fw-bold pd-navy mt-2 mb-0">{savedClinicCount}</h3>
                </div>
              </div>
            </div>

            <div className="card custom-card p-4 mb-4 pd-next-apt-card">
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h5 className="fw-bold pd-navy mb-0 d-flex align-items-center gap-2">
                  <CalendarCheck size={19} className="pd-teal" />
                  <span>Next Appointment</span>
                </h5>

                <Link to="/patient-appointments" className="pd-view-all-link">
                  <span>View All Upcoming ({stats.upcoming})</span>
                  <ChevronRight size={15} />
                </Link>
              </div>

              {nextAppointment ? (
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                  <div className="d-flex align-items-center gap-3">
                    <DoctorAvatar
                      doctor={{
                        image: nextAppointment.doctorImage,
                        gender: nextAppointment.doctorGender,
                        name: nextAppointment.doctorName,
                      }}
                      size={55}
                    />
                    <div>
                      <h6 className="fw-bold pd-navy mb-0">{nextAppointment.doctorName}</h6>
                      <p className="text-muted small mb-1">{nextAppointment.specialty}</p>
                      <p className="text-secondary small mb-0 d-flex align-items-center gap-1">
                        <Building2 size={14} className="pd-teal" />
                        <span>{nextAppointment.clinic}</span>
                      </p>
                      <p className="text-secondary small mb-0 d-flex align-items-center gap-1">
                        <Calendar size={14} className="pd-teal" />
                        <span>{nextAppointment.dateTimeLabel}</span>
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/appointment-details"
                    state={{ appointment: nextAppointment }}
                    className="btn btn-outline-secondary btn-sm px-4"
                  >
                    View Details
                  </Link>
                </div>
              ) : (
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                  <p className="text-muted mb-0">
                    No upcoming appointments yet. Book a visit to see it here.
                  </p>
                  <Link to="/doctors" className="btn btn-teal btn-sm px-4">
                    Book Appointment
                  </Link>
                </div>
              )}
            </div>

            <div className="card custom-card p-4">
              <h5 className="fw-bold pd-navy mb-3">Quick Actions</h5>
              <div className="row g-3">
                <div className="col-md-4">
                  <Link to="/doctors" className="pd-quick-box">
                    <UserCheck size={28} className="pd-teal mb-2" />
                    <h6 className="fw-bold pd-navy small mb-1">Find a Doctor</h6>
                    <p className="text-muted small mb-0">Search by name or specialty</p>
                  </Link>
                </div>

                <div className="col-md-4">
                  <Link to="/doctors" className="pd-quick-box">
                    <CalendarPlus size={28} className="pd-teal mb-2" />
                    <h6 className="fw-bold pd-navy small mb-1">Book Appointment</h6>
                    <p className="text-muted small mb-0">Choose your preferred time</p>
                  </Link>
                </div>

                <div className="col-md-4">
                  <Link to="/medical-records" className="pd-quick-box">
                    <FileText size={28} className="pd-teal mb-2" />
                    <h6 className="fw-bold pd-navy small mb-1">View Medical Records</h6>
                    <p className="text-muted small mb-0">Access your health data</p>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}