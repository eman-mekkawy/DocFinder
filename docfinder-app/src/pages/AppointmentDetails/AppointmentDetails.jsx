import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  PieChart,
  CalendarDays,
  FileText,
  Heart,
  Star,
  Settings,
  SlidersHorizontal,
  ArrowLeft,
  Building2,
  Calendar,
  Lock,
  LogOut,
  Check,
} from 'lucide-react';
import '../../styles/style.css';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import {
  cancelAppointmentApi,
  isBackendAppointmentId,
  normalizeAppointment,
} from '../../services/appointmentsApi';
import { getStoredPatient, clearAuthSession } from '../../utils/patientAuth';
import { buildPatientView } from '../../utils/patientView';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays, active: true },
  { label: 'Medical Records', to: '/medical-records', icon: FileText },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart },
  { label: 'Reviews', to: '/reviews-activity', icon: Star },
  { label: 'Health Preferences', to: '/settings?tab=preferences', icon: SlidersHorizontal },
  { label: 'Settings', to: '/settings?tab=account', icon: Settings },
];

const NOTES_STORAGE_KEY = 'docfinder_appointment_notes';
const LOCAL_APPOINTMENTS_KEY = 'docfinder_patient_appointments';

function getNoteStorageKey(appointmentId) {
  return appointmentId ? `apt_${appointmentId}` : 'apt_default';
}

function readSavedNote(appointmentId) {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object') return '';
    return String(parsed[getNoteStorageKey(appointmentId)] || '');
  } catch {
    return '';
  }
}

function writeSavedNote(appointmentId, text) {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    const parsed = raw && typeof raw === 'object' ? JSON.parse(raw) : {};
    const map = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    map[getNoteStorageKey(appointmentId)] = text;
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    return;
  }
}

function syncCancelledInLocalStorage(appointmentId) {
  if (!appointmentId) return;
  try {
    const raw = localStorage.getItem(LOCAL_APPOINTMENTS_KEY);
    if (!raw) return;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return;
    const next = list.map((apt) =>
      String(apt?.id) === String(appointmentId)
        ? {
            ...apt,
            status: 'cancelled',
            statusGroup: 'cancelled',
            statusLabel: 'Cancelled',
          }
        : apt
    );
    localStorage.setItem(LOCAL_APPOINTMENTS_KEY, JSON.stringify(next));
  } catch {
    return;
  }
}

export default function AppointmentDetails() {
  const navigate = useNavigate();
  const location = useLocation();

  const savedPatient = getStoredPatient();
  const isAuthenticated = Boolean(savedPatient);
  const patientView = buildPatientView(savedPatient);

  const rawPassed = location.state?.appointment;
  const passedApt = rawPassed ? normalizeAppointment(rawPassed) : null;
  const queueText = passedApt?.queueNumber ? ` \u2022 Queue #${passedApt.queueNumber}` : '';
  const waitText = passedApt?.estimatedWaitMinutes
    ? ` (~${passedApt.estimatedWaitMinutes} min wait)`
    : '';

  const derivedLocationSubtext = [
    rawPassed?.area || rawPassed?.clinicArea,
    rawPassed?.city || rawPassed?.clinicCity,
  ]
    .filter(Boolean)
    .join(' - ');

  const [appointmentData, setAppointmentData] = useState({
    id: passedApt?.id || null,
    backend: Boolean(passedApt?.backend),
    doctorId: passedApt?.doctorId || null,
    appointmentId: passedApt?.id ? `APT-${passedApt.id}` : 'Not available',
    doctorName: passedApt?.doctorName || 'Doctor',
    specialty: passedApt?.specialty || 'Consultation',
    status: passedApt?.statusLabel || '',
    reason: passedApt?.reason || 'Not provided',
    clinicName: passedApt?.clinic || 'Clinic not provided',
    clinicBranch: passedApt?.clinic || '',
    clinicLocationDetail:
      derivedLocationSubtext ||
      (passedApt?.clinic && passedApt?.clinic !== rawPassed?.clinic ? passedApt.clinic : ''),
    dateTimeLabel: passedApt?.dayLabel
      ? `${passedApt.dayLabel} - ${passedApt.timeSlot}${queueText}${waitText}`
      : passedApt?.dayName && passedApt?.dayNumber && passedApt?.month && passedApt?.timeSlot
        ? `${passedApt.dayName}, ${passedApt.dayNumber} ${passedApt.month} - ${passedApt.timeSlot}${queueText}${waitText}`
        : '',
    doctorImage: passedApt?.doctorImage || '',
    doctorGender: passedApt?.doctorGender || passedApt?.gender || '',
  });

  const [noteText, setNoteText] = useState(() =>
    readSavedNote(passedApt?.id || null)
  );
  const [noteSavedMsg, setNoteSavedMsg] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      setNoteText(readSavedNote(passedApt?.id || null));
      setNoteSavedMsg('');
    });
  }, [passedApt?.id]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      if (appointmentData.backend && appointmentData.id && isBackendAppointmentId(appointmentData.id)) {
        try {
          await cancelAppointmentApi(appointmentData.id);
        } catch (err) {
          if (!(err && err.isNetworkError)) return;
        }
      }
      setAppointmentData((prev) => ({ ...prev, status: 'Cancelled' }));
      syncCancelledInLocalStorage(appointmentData.id);
    } finally {
      setCancelling(false);
    }
  };

  const handleSaveNote = (e) => {
    e.preventDefault();
    const cleaned = noteText.trim();
    setNoteText(cleaned);
    writeSavedNote(appointmentData.id, cleaned);
    setNoteSavedMsg('Your note has been saved.');
  };

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="ad-page">
        <div className="container py-5 pd-container-xl">
          <div className="card custom-card ad-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="ad-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold ad-navy mb-2">Sign In to View Appointment Details</h2>
            <p className="text-muted mb-4">
              You can browse doctors and clinics freely. Sign in to view appointment details,
              reschedule, or add notes.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/appointment-details' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/appointment-details' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none ad-teal fw-semibold"
              >
                Browse Doctors
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="ad-page">
      <div className="container py-4 pd-container-xl">
        <div className="row g-4">
          <div className="col-lg-3">
            <div className="card custom-card p-3 mb-4 text-center">
              <img
                src={patientView.avatar}
                className="rounded-circle mx-auto mb-3 border shadow-sm"
                width="90"
                height="90"
                alt={patientView.name}
              />
              <h5 className="fw-bold ad-navy mb-1">{patientView.name}</h5>
              <p className="text-muted small mb-3">{patientView.subtitle}</p>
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
            <div className="mb-3">
              <Link
                to="/patient-appointments"
                className="text-decoration-none ad-teal small fw-semibold d-inline-flex align-items-center gap-1"
              >
                <ArrowLeft size={15} />
                <span>Back to Appointments</span>
              </Link>
            </div>

            {!passedApt ? (
              <div className="card custom-card p-4 text-center">
                <CalendarDays size={28} className="ad-teal mb-2" />
                <h4 className="fw-bold ad-navy mb-2">Appointment Not Found</h4>
                <p className="text-muted mb-3">
                  This appointment could not be found. Open an appointment from My Appointments to
                  view its details.
                </p>
                <Link to="/patient-appointments" className="btn btn-teal btn-sm px-4 mx-auto">
                  Back to Appointments
                </Link>
              </div>
            ) : (
              <>
                <div className="card custom-card p-4 mb-4">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
                    <div className="d-flex align-items-center gap-3">
                      <DoctorAvatar
                        doctor={{
                          image: appointmentData.doctorImage,
                          gender: appointmentData.doctorGender,
                          name: appointmentData.doctorName,
                        }}
                        size={70}
                      />
                      <div>
                        <h4 className="fw-bold ad-navy mb-0">{appointmentData.doctorName}</h4>
                        <p className="text-muted small mb-1">{appointmentData.specialty}</p>
                      </div>
                    </div>

                    {appointmentData.status && (
                      <span
                        className={`badge px-4 py-2 rounded-pill ${
                          appointmentData.status === 'Cancelled'
                            ? 'bg-danger bg-opacity-10 text-danger'
                            : 'bg-success bg-opacity-10 text-success'
                        }`}
                      >
                        {appointmentData.status}
                      </span>
                    )}
                  </div>

                  <div className="row g-3 small text-secondary mb-4 border-top border-bottom py-3">
                    <div className="col-md-4">
                      <p className="text-muted mb-1">Appointment ID</p>
                      <p className="fw-semibold ad-navy mb-0">{appointmentData.appointmentId}</p>
                    </div>
                    <div className="col-md-4">
                      <p className="text-muted mb-1">Branch</p>
                      <p className="fw-semibold ad-navy mb-0">
                        {appointmentData.clinicBranch || 'Not provided'}
                      </p>
                    </div>
                    <div className="col-md-4">
                      <p className="text-muted mb-1">Reason for Visit</p>
                      <p className="fw-semibold ad-navy mb-0">{appointmentData.reason}</p>
                    </div>
                  </div>

                  <div className="row g-4">
                    <div className="col-lg-7">
                      <div className="p-3 bg-light rounded-3 border h-100">
                        <h6 className="fw-bold ad-navy small mb-2 d-flex align-items-center gap-2">
                          <Building2 size={15} className="ad-teal" />
                          <span>{appointmentData.clinicName}</span>
                        </h6>
                        {appointmentData.clinicLocationDetail && (
                          <p className="text-muted small mb-2">
                            {appointmentData.clinicLocationDetail}
                          </p>
                        )}
                        <p className="text-secondary small mb-0 d-flex align-items-center gap-2">
                          <Calendar size={14} className="ad-teal" />
                          <span>{appointmentData.dateTimeLabel || 'Date not available'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="col-lg-5">
                      <div className="p-3 bg-light rounded-3 border h-100 d-flex flex-column justify-content-between">
                        <div>
                          <h6 className="fw-bold ad-navy small mb-1">
                            Need to cancel or reschedule?
                          </h6>
                          <p className="text-muted small mb-3">
                            You can cancel or reschedule your appointment up to 24 hours before the
                            visit.
                          </p>
                        </div>
                        <div className="d-flex gap-2">
                          <Link
                            to={
                              appointmentData.backend &&
                              appointmentData.doctorId &&
                              isBackendAppointmentId(appointmentData.id)
                                ? `/booking?id=${appointmentData.doctorId}&reschedule=${appointmentData.id}`
                                : '/doctors'
                            }
                            className="btn btn-teal btn-sm w-50"
                          >
                            Reschedule
                          </Link>
                          <button
                            type="button"
                            onClick={handleCancel}
                            disabled={appointmentData.status === 'Cancelled' || cancelling}
                            className="btn btn-outline-danger btn-sm w-50"
                          >
                            {appointmentData.status === 'Cancelled' ? 'Cancelled' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <form className="card custom-card p-4" onSubmit={handleSaveNote}>
                  <h5 className="fw-bold ad-navy mb-3">Your Notes</h5>
                  <textarea
                    className="form-control mb-3"
                    rows="3"
                    placeholder="Add a note for the doctor (optional)..."
                    value={noteText}
                    onChange={(e) => {
                      setNoteText(e.target.value);
                      if (noteSavedMsg) setNoteSavedMsg('');
                    }}
                  />
                  <div className="d-flex align-items-center gap-3 flex-wrap">
                    <button type="submit" className="btn btn-teal btn-sm px-4">
                      Save Note
                    </button>
                    {noteSavedMsg && (
                      <span className="ad-teal small fw-semibold d-inline-flex align-items-center gap-1">
                        <Check size={15} />
                        {noteSavedMsg}
                      </span>
                    )}
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}