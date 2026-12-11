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
  Bookmark,
  Building2,
  Lock,
  LogOut,
} from 'lucide-react';
import '../../styles/style.css';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { fetchDoctors, fetchClinics } from '../../services/catalogApi';
import {
  getStoredPatient,
  getAuthToken,
  clearAuthSession,
} from '../../utils/patientAuth';
import { getSession } from '../../services/docfinderAuth';
import { buildPatientView } from '../../utils/patientView';

const BASE_FAVORITE_DOCTORS_KEY = 'docfinder_favorites';
const BASE_SAVED_CLINICS_KEY = 'docfinder_saved_clinics';
const API_BASE = 'http://localhost:5000/api';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays },
  { label: 'Medical Records', to: '/medical-records', icon: FileText },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart, active: true },
  { label: 'Reviews', to: '/reviews-activity', icon: Star },
  { label: 'Health Preferences', to: '/settings?tab=preferences', icon: SlidersHorizontal },
  { label: 'Settings', to: '/settings?tab=account', icon: Settings },
];

function resolveActiveToken() {
  return (
    getAuthToken() ||
    localStorage.getItem('docfinder_token') ||
    localStorage.getItem('token') ||
    null
  );
}

function resolvePatientId(savedPatient) {
  const session = getSession();
  const directId =
    session?._id ||
    session?.id ||
    session?.userId ||
    session?.user?._id ||
    session?.user?.id ||
    savedPatient?._id ||
    savedPatient?.id ||
    savedPatient?.userId ||
    savedPatient?.user?._id ||
    savedPatient?.user?.id;

  if (directId) return String(directId);

  const fallbackKeys = ['docfinder_user', 'user', 'currentUser', 'patient'];
  for (const key of fallbackKeys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const id =
        parsed?._id ||
        parsed?.id ||
        parsed?.userId ||
        parsed?.user?._id ||
        parsed?.user?.id;
      if (id) return String(id);
    } catch {
      continue;
    }
  }

  return null;
}

function getScopedKey(baseKey, patientId) {
  return patientId ? `${baseKey}_${patientId}` : `${baseKey}_active`;
}

function readIds(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeIds(key, ids) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    return;
  }
}

export default function Favorites() {
  const navigate = useNavigate();

  const savedPatient = getStoredPatient();
  const token = resolveActiveToken();
  const patientId = resolvePatientId(savedPatient);
  const isAuthenticated = Boolean(savedPatient || token || patientId);
  const patientView = buildPatientView(savedPatient);

  const doctorsStorageKey = getScopedKey(BASE_FAVORITE_DOCTORS_KEY, patientId);
  const clinicsStorageKey = getScopedKey(BASE_SAVED_CLINICS_KEY, patientId);

  const [activeTab, setActiveTab] = useState('doctors');
  const [favoriteIds, setFavoriteIds] = useState(() => readIds(doctorsStorageKey));
  const [savedClinicIds, setSavedClinicIds] = useState(() => readIds(clinicsStorageKey));
  const [doctorCatalog, setDoctorCatalog] = useState([]);
  const [clinicCatalog, setClinicCatalog] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hoveredDoctorId, setHoveredDoctorId] = useState(null);
  const [hoveredClinicId, setHoveredClinicId] = useState(null);

  useEffect(() => {
    queueMicrotask(() => {
      setFavoriteIds(readIds(doctorsStorageKey));
      setSavedClinicIds(readIds(clinicsStorageKey));
    });
  }, [doctorsStorageKey, clinicsStorageKey]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let active = true;

    async function loadCatalogs() {
      setLoading(true);
      try {
        const [doctors, clinics] = await Promise.all([fetchDoctors(), fetchClinics()]);
        if (!active) return;
        setDoctorCatalog(doctors);
        setClinicCatalog(clinics);

        if (!token || !patientId) {
          if (active) {
            setFavoriteIds(readIds(doctorsStorageKey));
            setSavedClinicIds(readIds(clinicsStorageKey));
          }
          return;
        }

        const res = await fetch(`${API_BASE}/users/${patientId}/favorites`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));

        if (!active) return;

        if (Array.isArray(data.favorites)) {
          const serverFavIds = data.favorites
            .map((f) => Number(typeof f === 'object' ? f?.doctorId ?? f?.id : f))
            .filter(Boolean);
          setFavoriteIds(serverFavIds);
          writeIds(doctorsStorageKey, serverFavIds);
        } else {
          setFavoriteIds(readIds(doctorsStorageKey));
        }

        if (Array.isArray(data.savedClinics)) {
          const serverClinicIds = data.savedClinics
            .map((c) => Number(typeof c === 'object' ? c?.clinicId ?? c?.id : c))
            .filter(Boolean);
          setSavedClinicIds(serverClinicIds);
          writeIds(clinicsStorageKey, serverClinicIds);
        } else {
          setSavedClinicIds(readIds(clinicsStorageKey));
        }
      } catch {
        if (active) {
          setFavoriteIds(readIds(doctorsStorageKey));
          setSavedClinicIds(readIds(clinicsStorageKey));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCatalogs();

    return () => {
      active = false;
    };
  }, [isAuthenticated, token, patientId, doctorsStorageKey, clinicsStorageKey]);

  const favoriteDoctors = favoriteIds
    .map((id) => doctorCatalog.find((doc) => String(doc.id) === String(id)))
    .filter(Boolean)
    .map((doc) => ({
      ...doc,
      rating: String(doc.rating || 0),
      reviewsCount: `(${doc.reviews || 0} reviews)`,
    }));

  const savedClinics = savedClinicIds
    .map((id) => clinicCatalog.find((clinic) => String(clinic.id) === String(id)))
    .filter(Boolean)
    .map((clinic) => ({
      ...clinic,
      branch: [clinic.area, clinic.city].filter(Boolean).join(' - ') || clinic.city || '',
      hours: clinic.hours || 'Hours not provided',
    }));

  const handleRemoveDoctor = (id) => {
    setHoveredDoctorId(null);
    setFavoriteIds((prev) => {
      const next = prev.filter((item) => String(item) !== String(id));
      writeIds(doctorsStorageKey, next);
      return next;
    });

    if (!token || !patientId) return;

    fetch(`${API_BASE}/users/${patientId}/favorites/doctors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ doctorId: Number(id), id: Number(id) }),
    }).catch(() => {});
  };

  const handleRemoveClinic = (id) => {
    setHoveredClinicId(null);
    setSavedClinicIds((prev) => {
      const next = prev.filter((item) => String(item) !== String(id));
      writeIds(clinicsStorageKey, next);
      return next;
    });

    if (!token || !patientId) return;

    fetch(`${API_BASE}/users/${patientId}/favorites/clinics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ clinicId: Number(id), id: Number(id) }),
    }).catch(() => {});
  };

  const handleLogout = () => {
    clearAuthSession();
    localStorage.removeItem(`${BASE_FAVORITE_DOCTORS_KEY}_active`);
    localStorage.removeItem(`${BASE_SAVED_CLINICS_KEY}_active`);
    setFavoriteIds([]);
    setSavedClinicIds([]);
    navigate('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="fv-page">
        <div className="container py-5 pd-container-xl">
          <div className="card custom-card fv-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="fv-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold fv-navy mb-2">Sign In to View Favorites</h2>
            <p className="text-muted mb-4">
              You can browse doctors and clinics freely. Sign in to manage your favorite doctors
              and saved clinics.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/favorites' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/favorites' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none fv-teal fw-semibold"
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
    <main className="fv-page">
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
              <h5 className="fw-bold fv-navy mb-1">{patientView.name}</h5>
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
            <div className="mb-4">
              <h2 className="fw-bold fv-navy mb-1">Favorite Doctors &amp; Saved Clinics</h2>
              <p className="text-muted small mb-0">
                Quick access to your favorite doctors and clinics.
              </p>
            </div>

            <div className="d-flex gap-2 mb-4 flex-wrap">
              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'doctors' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => setActiveTab('doctors')}
              >
                Favorite Doctors ({favoriteDoctors.length})
              </button>

              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'clinics' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => setActiveTab('clinics')}
              >
                Saved Clinics ({savedClinics.length})
              </button>
            </div>

            {activeTab === 'doctors' && (
              <div className="row g-4">
                {loading ? (
                  <div className="col-12">
                    <div className="card custom-card p-4 text-center">
                      <p className="text-muted mb-0">Loading favorites...</p>
                    </div>
                  </div>
                ) : favoriteDoctors.length === 0 ? (
                  <div className="col-12">
                    <div className="card custom-card p-4 text-center">
                      <p className="text-muted mb-3">No favorite doctors saved yet.</p>
                      <Link to="/doctors" className="btn btn-teal btn-sm px-4 mx-auto">
                        Explore Doctors
                      </Link>
                    </div>
                  </div>
                ) : (
                  favoriteDoctors.map((doc) => {
                    const isDoctorHovered = String(hoveredDoctorId) === String(doc.id);

                    return (
                      <div key={doc.id} className="col-md-6">
                        <div className="card custom-card p-4 position-relative h-100 d-flex flex-column justify-content-between">
                          <button
                            type="button"
                            aria-label="Remove from favorites"
                            title="Remove from favorites"
                            className={`fv-icon-btn position-absolute top-0 end-0 m-3 ${
                              isDoctorHovered ? 'text-secondary' : 'text-danger'
                            }`}
                            onMouseEnter={() => setHoveredDoctorId(doc.id)}
                            onMouseLeave={() => setHoveredDoctorId(null)}
                            onFocus={() => setHoveredDoctorId(doc.id)}
                            onBlur={() => setHoveredDoctorId(null)}
                            onClick={() => handleRemoveDoctor(doc.id)}
                          >
                            <Heart
                              size={19}
                              fill={isDoctorHovered ? 'none' : 'currentColor'}
                            />
                          </button>

                          <div className="d-flex align-items-center gap-3 mb-3">
                            <DoctorAvatar doctor={doc} size={60} />
                            <div>
                              <h6 className="fw-bold fv-navy mb-0">{doc.name}</h6>
                              <p className="text-muted small mb-1">{doc.specialty}</p>
                              <span className="text-warning small fw-semibold d-inline-flex align-items-center gap-1">
                                <Star size={14} fill="currentColor" />
                                {doc.rating} {doc.reviewsCount}
                              </span>
                            </div>
                          </div>

                          <Link
                            to={`/doctors/${doc.id}`}
                            className="btn btn-teal w-100 btn-sm py-2 text-decoration-none text-center"
                          >
                            Book Appointment
                          </Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === 'clinics' && (
              <div className="row g-4">
                {loading ? (
                  <div className="col-12">
                    <div className="card custom-card p-4 text-center">
                      <p className="text-muted mb-0">Loading saved clinics...</p>
                    </div>
                  </div>
                ) : savedClinics.length === 0 ? (
                  <div className="col-12">
                    <div className="card custom-card p-4 text-center">
                      <p className="text-muted mb-3">No saved clinics yet.</p>
                      <Link to="/clinics" className="btn btn-teal btn-sm px-4 mx-auto">
                        Explore Clinics
                      </Link>
                    </div>
                  </div>
                ) : (
                  savedClinics.map((clinic) => {
                    const isClinicHovered = String(hoveredClinicId) === String(clinic.id);

                    return (
                      <div key={clinic.id} className="col-md-6">
                        <div className="card custom-card p-4 position-relative h-100 d-flex flex-column justify-content-between">
                          <button
                            type="button"
                            aria-label="Remove saved clinic"
                            title="Remove saved clinic"
                            className={`fv-icon-btn position-absolute top-0 end-0 m-3 ${
                              isClinicHovered ? 'text-muted' : 'fv-teal'
                            }`}
                            onMouseEnter={() => setHoveredClinicId(clinic.id)}
                            onMouseLeave={() => setHoveredClinicId(null)}
                            onFocus={() => setHoveredClinicId(clinic.id)}
                            onBlur={() => setHoveredClinicId(null)}
                            onClick={() => handleRemoveClinic(clinic.id)}
                          >
                            <Bookmark
                              size={19}
                              fill={isClinicHovered ? 'none' : 'currentColor'}
                            />
                          </button>

                          <div className="d-flex align-items-center gap-3 mb-3">
                            <div className="bg-light p-3 rounded-circle fv-teal">
                              <Building2 size={22} />
                            </div>
                            <div>
                              <h6 className="fw-bold fv-navy mb-0">{clinic.name}</h6>
                              <p className="text-muted small mb-1">{clinic.branch}</p>
                              <span className="text-secondary small">{clinic.hours}</span>
                            </div>
                          </div>

                          <Link
                            to={`/clinics/${clinic.id}`}
                            state={{ clinic }}
                            className="btn btn-teal w-100 btn-sm py-2 text-decoration-none text-center"
                          >
                            View Clinic Details
                          </Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}