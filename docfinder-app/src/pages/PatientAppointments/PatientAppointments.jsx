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
  Building2,
  Clock,
  Lock,
  LogOut,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import '../../styles/style.css';
import AppointmentReschedule from '../../components/appointmentReschedule/AppointmentReschedule';
import './PatientAppointments.css';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import {
  fetchMyAppointments,
  cancelAppointmentApi,
  isBackendAppointmentId,
} from '../../services/appointmentsApi';
import { getStoredPatient, clearAuthSession } from '../../utils/patientAuth';
import { buildPatientView, PATIENT_AVATAR_FALLBACK } from '../../utils/patientView';
import {
  bookingConfirmationText,
  clearBookingConfirmation,
  mergeBookings,
  readBookingConfirmation,
} from '../../utils/bookingFlow';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays, active: true },
  { label: 'Medical Records', to: '/medical-records', icon: FileText },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart },
  { label: 'Reviews', to: '/reviews-activity', icon: Star },
  { label: 'Health Preferences', to: '/settings?tab=preferences', icon: SlidersHorizontal },
  { label: 'Settings', to: '/settings?tab=account', icon: Settings },
];

const LOCAL_APPOINTMENTS_KEY = 'docfinder_patient_appointments';

function syncLocalAppointments(list) {
  try {
    localStorage.setItem(LOCAL_APPOINTMENTS_KEY, JSON.stringify(list));
  } catch {
    return;
  }
}

function getStatusBadgeClass(apt) {
  if (apt.statusGroup === 'cancelled' || apt.status === 'cancelled') {
    return 'bg-danger bg-opacity-10 text-danger';
  }
  if (apt.status === 'completed' || apt.status === 'confirmed') {
    return 'bg-success bg-opacity-10 text-success';
  }
  return 'bg-secondary bg-opacity-10 text-secondary';
}

export default function PatientAppointments() {
  const navigate = useNavigate();

  const savedPatient = getStoredPatient();
  const isAuthenticated = Boolean(savedPatient);

  const patient = buildPatientView(savedPatient) || {
    name: 'Patient',
    patientId: '',
    subtitle: 'DocFinder Patient',
    avatar: PATIENT_AVATAR_FALLBACK,
  };

  const [activeTab, setActiveTab] = useState('upcoming');
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [cancelTargetId, setCancelTargetId] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [pinnedBookingId, setPinnedBookingId] = useState('');

  useEffect(() => {
    const flash = readBookingConfirmation();
    if (!flash) return;

    queueMicrotask(() => {
      setActiveTab('upcoming');
      setNotice({ type: 'success', text: bookingConfirmationText(flash) });
      setPinnedBookingId(flash.id || '');
      clearBookingConfirmation();
    });
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let active = true;

    async function loadAppointments() {
      setLoading(true);
      try {
        const list = await fetchMyAppointments();
        if (active) setAppointments(Array.isArray(list) ? list : []);
      } catch {
        if (active) setAppointments([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAppointments();

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const orderedAppointments = mergeBookings(appointments, [], pinnedBookingId);
  const upcomingList = orderedAppointments.filter((a) => a.statusGroup === 'upcoming');
  const pastList = orderedAppointments.filter((a) => a.statusGroup === 'past');
  const cancelledList = orderedAppointments.filter((a) => a.statusGroup === 'cancelled');

  const currentList =
    activeTab === 'upcoming'
      ? upcomingList
      : activeTab === 'past'
      ? pastList
      : cancelledList;

  const handleCancelAppointment = async (appointment) => {
    if (busyId != null) return;

    setBusyId(appointment.id);
    setNotice(null);

    try {
      if (!isBackendAppointmentId(appointment.id)) {
        setAppointments((prev) => {
          const next = prev.map((apt) =>
            String(apt.id) === String(appointment.id)
              ? {
                  ...apt,
                  status: 'cancelled',
                  statusGroup: 'cancelled',
                  statusLabel: 'Cancelled',
                }
              : apt
          );
          syncLocalAppointments(next);
          return next;
        });
        setNotice({ type: 'success', text: 'Appointment cancelled.' });
        return;
      }

      const updated = await cancelAppointmentApi(appointment.id);
      setAppointments((prev) => {
        const next = prev.map((apt) =>
          String(apt.id) === String(appointment.id)
            ? {
                ...apt,
                ...updated,
                doctorImage: apt.doctorImage || updated.doctorImage,
                doctorGender: apt.doctorGender || updated.doctorGender,
              }
            : apt
        );
        syncLocalAppointments(next);
        return next;
      });
      setNotice({
        type: 'success',
        text: 'Appointment cancelled. The time slot is now available to book again.',
      });
    } catch (err) {
      const status = err && err.status;
      if (status === 401) {
        setNotice({ type: 'error', text: 'Your session expired. Please sign in again.' });
      } else if (err && err.isNetworkError) {
        setNotice({ type: 'error', text: 'Could not reach the server. Please try again.' });
      } else {
        setNotice({
          type: 'error',
          text: (err && err.message) || 'Could not cancel the appointment.',
        });
      }
    } finally {
      setBusyId(null);
      setCancelTargetId(null);
    }
  };

  const handleRescheduled = (updated) => {
    if (!updated || !rescheduleTarget) return;

    setAppointments((prev) => {
      const next = prev.map((apt) =>
        String(apt.id) === String(rescheduleTarget.id)
          ? {
              ...apt,
              ...updated,
              doctorImage: apt.doctorImage || updated.doctorImage,
              doctorGender: apt.doctorGender || updated.doctorGender,
            }
          : apt
      );
      syncLocalAppointments(next);
      return next;
    });

    setNotice({
      type: 'success',
      text: `Appointment rescheduled to ${
        updated.dayLabel || updated.dateISO || updated.date
      } at ${updated.timeSlot}.`,
    });
    setRescheduleTarget(null);
  };

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="pa-page">
        <div className="container py-5 pd-container-xl">
          <div className="card custom-card pa-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="pa-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold pa-navy mb-2">Sign In to View Your Appointments</h2>
            <p className="text-muted mb-4">
              You can explore doctors and clinics freely. Sign in to view, reschedule, or manage
              your booked appointments.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/patient-appointments' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/patient-appointments' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none pa-teal fw-semibold"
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
    <main className="pa-page">
      <div className="container py-4 pd-container-xl">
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
              <h5 className="fw-bold pa-navy mb-1">{patient.name}</h5>
              <p className="text-muted small mb-3">{patient.subtitle}</p>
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
            <div className="mb-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div>
                <h2 className="fw-bold pa-navy mb-1">My Appointments</h2>
                <p className="text-muted small mb-0">
                  Manage your upcoming and past appointments.
                </p>
              </div>
              <Link to="/doctors" className="btn btn-teal btn-sm px-3 py-2">
                + Book New Appointment
              </Link>
            </div>

            {notice ? (
              <div className={`pa-notice is-${notice.type}`} role="status">
                {notice.type === 'success' ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <AlertCircle size={16} />
                )}
                <span>{notice.text}</span>
              </div>
            ) : null}

            <div className="d-flex gap-2 mb-4 flex-wrap">
              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'upcoming' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => setActiveTab('upcoming')}
              >
                Upcoming ({upcomingList.length})
              </button>

              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'past' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => setActiveTab('past')}
              >
                Past ({pastList.length})
              </button>

              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'cancelled' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => setActiveTab('cancelled')}
              >
                Cancelled ({cancelledList.length})
              </button>
            </div>

            <div className="card custom-card p-4">
              <h6 className="text-secondary fw-bold small text-uppercase mb-3">
                {activeTab === 'upcoming'
                  ? 'Upcoming Appointments'
                  : activeTab === 'past'
                  ? 'Past Appointments'
                  : 'Cancelled Appointments'}
              </h6>

              {loading ? (
                <p className="text-muted text-center py-4 mb-0">Loading appointments...</p>
              ) : currentList.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-muted mb-3">No appointments in this category.</p>
                  <Link to="/doctors" className="btn btn-teal btn-sm px-4">
                    Find a Doctor
                  </Link>
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {currentList.map((apt) => (
                    <div
                      key={apt.id}
                      className="d-flex justify-content-between align-items-center flex-wrap gap-3 p-3 bg-light rounded-3 border"
                    >
                      <div className="d-flex align-items-center gap-3">
                        <div className="bg-white p-3 rounded-3 text-center border shadow-sm pa-date-box">
                          <span className="d-block text-muted small fw-bold">{apt.dayName}</span>
                          <h4 className="fw-bold pa-navy mb-0">{apt.dayNumber}</h4>
                          <span className="d-block text-muted small">{apt.month}</span>
                        </div>

                        <DoctorAvatar
                          doctor={{
                            image: apt.doctorImage,
                            gender: apt.doctorGender,
                            name: apt.doctorName,
                          }}
                          size={55}
                        />

                        <div>
                          <h6 className="fw-bold pa-navy mb-0">{apt.doctorName}</h6>
                          <p className="text-muted small mb-1">{apt.specialty}</p>
                          <p className="text-secondary small mb-0 d-flex align-items-center gap-1">
                            <Building2 size={14} className="pa-teal" />
                            <span>{apt.clinic}</span>
                          </p>
                          <p className="text-secondary small mb-0 d-flex align-items-center gap-1">
                            <Clock size={14} className="pa-teal" />
                            <span>
                              {apt.timeSlot}
                              {apt.queueNumber ? ` - Queue #${apt.queueNumber}` : ''}
                              {apt.estimatedWaitMinutes
                                ? ` - ~${apt.estimatedWaitMinutes} min wait`
                                : ''}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span
                          className={`badge px-3 py-2 rounded-pill ${getStatusBadgeClass(apt)}`}
                        >
                          {apt.statusLabel}
                        </span>

                        <Link
                          to="/appointment-details"
                          state={{ appointment: apt }}
                          className="btn btn-outline-secondary btn-sm"
                        >
                          View Details
                        </Link>

                        {apt.statusGroup === 'upcoming' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm pa-btn-outline-teal"
                              onClick={() => setRescheduleTarget(apt)}
                              disabled={String(busyId) === String(apt.id)}
                            >
                              Reschedule
                            </button>

                            {String(cancelTargetId) === String(apt.id) ? (
                              <span className="pa-cancel-confirm">
                                <span className="pa-cancel-question">Cancel this?</span>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  onClick={() => handleCancelAppointment(apt)}
                                  disabled={String(busyId) === String(apt.id)}
                                >
                                  {String(busyId) === String(apt.id)
                                    ? 'Cancelling...'
                                    : 'Yes, cancel'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary btn-sm"
                                  onClick={() => setCancelTargetId(null)}
                                  disabled={String(busyId) === String(apt.id)}
                                >
                                  Keep
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm"
                                onClick={() => setCancelTargetId(apt.id)}
                                disabled={String(busyId) === String(apt.id)}
                              >
                                Cancel
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {rescheduleTarget ? (
        <AppointmentReschedule
          appointment={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onRescheduled={handleRescheduled}
        />
      ) : null}
    </main>
  );
}