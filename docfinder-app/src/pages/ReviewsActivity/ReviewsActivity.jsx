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
  ClipboardList,
  XCircle,
  Lock,
  LogOut,
} from 'lucide-react';
import '../../styles/style.css';
import { fetchMyAppointments } from '../../services/appointmentsApi';
import { API_BASE_URL } from '../../services/apiConfig';
import { getStoredPatient, clearAuthSession } from '../../utils/patientAuth';
import { buildPatientView } from '../../utils/patientView';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays },
  { label: 'Medical Records', to: '/medical-records', icon: FileText },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart },
  { label: 'Reviews', to: '/reviews-activity', icon: Star, active: true },
  { label: 'Health Preferences', to: '/settings?tab=preferences', icon: SlidersHorizontal },
  { label: 'Settings', to: '/settings?tab=account', icon: Settings },
];

function appointmentsFromResponse(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.appointments)) return data.appointments;
  return [];
}

function activityMetaByStatus(status) {
  const map = {
    pending: {
      title: 'Appointment Pending',
      badge: 'Pending',
      badgeClass: 'bg-warning-subtle text-warning-emphasis',
      icon: ClipboardList,
    },
    confirmed: {
      title: 'Appointment Confirmed',
      badge: 'Confirmed',
      badgeClass: 'bg-info-subtle text-info-emphasis',
      icon: CheckCircle2,
    },
    checked_in: {
      title: 'Checked In',
      badge: 'Checked In',
      badgeClass: 'bg-primary-subtle text-primary-emphasis',
      icon: CheckCircle2,
    },
    in_consultation: {
      title: 'Consultation In Progress',
      badge: 'In Progress',
      badgeClass: 'bg-primary-subtle text-primary-emphasis',
      icon: ClipboardList,
    },
    completed: {
      title: 'Appointment Completed',
      badge: 'Completed',
      badgeClass: 'bg-success-subtle text-success-emphasis',
      icon: CheckCircle2,
    },
    cancelled: {
      title: 'Appointment Cancelled',
      badge: 'Cancelled',
      badgeClass: 'bg-danger-subtle text-danger-emphasis',
      icon: XCircle,
    },
    rescheduled: {
      title: 'Appointment Rescheduled',
      badge: 'Rescheduled',
      badgeClass: 'bg-secondary-subtle text-secondary-emphasis',
      icon: CalendarDays,
    },
  };

  return (
    map[status] || {
      title: 'Appointment Updated',
      badge: 'Updated',
      badgeClass: 'bg-light text-secondary border',
      icon: ClipboardList,
    }
  );
}

export default function ReviewsActivity() {
  const navigate = useNavigate();

  const savedPatient = getStoredPatient();
  const isAuthenticated = Boolean(savedPatient);
  const patientView = buildPatientView(savedPatient);

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userReviews, setUserReviews] = useState([]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let active = true;

    async function loadPageData() {
      setLoading(true);
      const token = localStorage.getItem('docfinder_token');

      const appointmentsPromise = fetchMyAppointments()
        .then(appointmentsFromResponse)
        .catch(() => []);
      const reviewsPromise = (
        token
          ? fetch(`${API_BASE_URL}/users/me`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          : fetch(`${API_BASE_URL}/users/me`)
      )
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          return res.ok && Array.isArray(data.reviews) ? data.reviews : [];
        })
        .catch(() => []);

      const [aptsList, reviewsList] = await Promise.all([
        appointmentsPromise,
        reviewsPromise,
      ]);

      if (active) {
        setAppointments(aptsList);
        setUserReviews(reviewsList);
        setLoading(false);
      }
    }

    loadPageData();

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const recentActivities = appointments.slice(0, 5).map((apt) => {
    const statusInfo = activityMetaByStatus((apt.status || '').toLowerCase());
    return {
      id: apt.id,
      title: statusInfo.title,
      badge: statusInfo.badge,
      badgeClass: statusInfo.badgeClass,
      meta: `${apt.dayLabel || apt.dateISO} - ${apt.timeSlot}${
        apt.doctorName ? ` with ${apt.doctorName}` : ''
      }`,
      icon: statusInfo.icon,
    };
  });

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="ra-page">
        <div className="container py-5 pd-container-xl">
          <div className="card custom-card ra-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="ra-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold ra-navy mb-2">Sign In to View Reviews &amp; Activity</h2>
            <p className="text-muted mb-4">
              You can browse doctors and clinics freely. Sign in to view your submitted reviews and
              recent account activity.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/reviews-activity' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/reviews-activity' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none ra-teal fw-semibold"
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
    <main className="ra-page">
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
              <h5 className="fw-bold ra-navy mb-1">{patientView.name}</h5>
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
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">
              <div>
                <h2 className="fw-bold ra-navy mb-1">Reviews &amp; Recent Activity</h2>
                <p className="text-muted small mb-0">
                  Your reviews and recent actions in one place.
                </p>
              </div>

              <div className="d-flex gap-2 flex-wrap">
                <span className="badge rounded-pill bg-light text-dark border px-3 py-2 fw-medium">
                  Reviews: <strong className="ra-navy">{userReviews.length}</strong>
                </span>
                <span className="badge rounded-pill bg-light text-dark border px-3 py-2 fw-medium">
                  Recent Actions: <strong className="ra-teal">{recentActivities.length}</strong>
                </span>
              </div>
            </div>

            <div className="row g-4 align-items-stretch">
              <div className="col-lg-7">
                <div className="card custom-card p-4 h-100">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold ra-navy mb-0">Your Reviews</h5>
                    {userReviews.length > 0 && (
                      <span className="text-muted small">{userReviews.length} submitted</span>
                    )}
                  </div>

                  {loading ? (
                    <p className="text-muted small mb-0">Loading your reviews...</p>
                  ) : userReviews.length === 0 ? (
                    <div className="py-2">
                      <p className="text-muted small mb-3">
                        No reviews submitted yet. Reviews you write after a visit will appear here.
                      </p>
                      <Link
                        to="/patient-appointments"
                        className="btn btn-outline-secondary btn-sm px-3"
                      >
                        View My Appointments
                      </Link>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {userReviews.map((review, idx) => {
                        const ratingValue = Math.max(0, Math.min(5, Number(review.rating) || 0));
                        return (
                          <div
                            key={review.id || idx}
                            className="border rounded-3 p-3 bg-light-subtle"
                          >
                            <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                              <strong className="ra-navy">
                                {review.doctorName || 'Doctor'}
                              </strong>
                              {review.dateISO && (
                                <span className="text-muted small">
                                  {new Date(review.dateISO).toLocaleDateString()}
                                </span>
                              )}
                            </div>

                            <div className="d-flex align-items-center gap-1 text-warning small mb-2">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  size={13}
                                  fill={star <= ratingValue ? 'currentColor' : 'none'}
                                />
                              ))}
                              <span className="text-muted ms-1">({ratingValue}/5)</span>
                            </div>

                            {review.text && (
                              <p className="text-muted small mb-0">{review.text}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="col-lg-5">
                <div className="card custom-card p-4 h-100">
                  <h5 className="fw-bold ra-navy mb-3">Recent Activity</h5>

                  <div className="d-flex flex-column gap-3">
                    {loading && (
                      <p className="text-muted small mb-0">Loading recent activity...</p>
                    )}

                    {!loading && recentActivities.length === 0 && (
                      <p className="text-muted small mb-0">
                        No recent activity yet. Your appointment updates will appear here.
                      </p>
                    )}

                    {recentActivities.map((act) => {
                      const IconComp = act.icon;
                      return (
                        <div
                          key={act.id}
                          className="d-flex align-items-start gap-2 small pb-2 border-bottom border-light"
                        >
                          <IconComp size={16} className="ra-teal mt-1 flex-shrink-0" />
                          <div className="flex-grow-1">
                            <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                              <strong className="ra-navy">{act.title}</strong>
                              <span className={`badge rounded-pill ${act.badgeClass}`}>
                                {act.badge}
                              </span>
                            </div>
                            <span className="text-muted small d-block">{act.meta}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}