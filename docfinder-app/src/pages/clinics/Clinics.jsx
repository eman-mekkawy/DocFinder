import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Hospital, Bookmark, Star, MapPin, Stethoscope, ArrowRight } from 'lucide-react';
import { getDocFinderData, rate } from '../data/docfinderData';
import { useCatalog } from '../../hooks/useCatalog';
import { getAuthToken, getStoredPatient } from '../../utils/patientAuth';
import { getSession } from '../../services/docfinderAuth';
import './Clinics.css';

const BASE_SAVED_CLINICS_KEY = 'docfinder_saved_clinics';
const API_BASE = 'http://localhost:5000/api';

function resolveActiveToken() {
  return (
    getAuthToken() ||
    localStorage.getItem('docfinder_token') ||
    localStorage.getItem('token') ||
    null
  );
}

function resolvePatientId() {
  const session = getSession();
  const stored = getStoredPatient();
  const directId =
    session?._id ||
    session?.id ||
    session?.userId ||
    session?.user?._id ||
    session?.user?.id ||
    stored?._id ||
    stored?.id ||
    stored?.userId ||
    stored?.user?._id ||
    stored?.user?.id;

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

function getPatientSavedClinicsKey(patientId) {
  return patientId ? `${BASE_SAVED_CLINICS_KEY}_${patientId}` : `${BASE_SAVED_CLINICS_KEY}_active`;
}

function readSavedClinics(patientId) {
  const key = getPatientSavedClinicsKey(patientId);
  try {
    const raw = localStorage.getItem(key);
    return new Set((JSON.parse(raw) || []).map(Number).filter(Boolean));
  } catch {
    return new Set();
  }
}

function writeSavedClinics(patientId, idsSet) {
  const key = getPatientSavedClinicsKey(patientId);
  try {
    localStorage.setItem(key, JSON.stringify([...idsSet]));
  } catch {
    return;
  }
}

function normalizeAreaLabel(value) {
  return String(value || '')
    .split(',')[0]
    .trim();
}

export default function Clinics() {
  const [searchParams] = useSearchParams();
  const routeLocation = useLocation();
  const navigate = useNavigate();
  const localData = useMemo(() => getDocFinderData(), []);
  const { catalog, loading: catalogLoading } = useCatalog();

  const clinics = catalog.clinics;
  const doctors = catalog.doctors;

  const doctorInClinic = useCallback((doctor, clinic) => {
    if (
      clinic.id != null &&
      doctor.clinicId != null &&
      String(doctor.clinicId) === String(clinic.id)
    ) {
      return true;
    }
    const doctorClinic = (doctor.clinic || '').trim().toLowerCase();
    const clinicName = (clinic.name || '').trim().toLowerCase();
    return Boolean(doctorClinic && clinicName && doctorClinic === clinicName);
  }, []);

  const clinicDoctorsFor = useCallback(
    (clinic) => doctors.filter((d) => doctorInClinic(d, clinic)),
    [doctors, doctorInClinic]
  );

  const clinicSpecialties = useCallback(
    (clinic) => {
      const specs = clinicDoctorsFor(clinic).map((d) => d.specialty).filter(Boolean);
      return [...new Set(specs)];
    },
    [clinicDoctorsFor]
  );

  const clinicDoctorsCount = useCallback(
    (clinic) => clinicDoctorsFor(clinic).length,
    [clinicDoctorsFor]
  );

  const specialtyOptions = useMemo(() => {
    const names = new Set(localData.specialties.map((s) => s.name));
    catalog.specialties.forEach((s) => names.add(s.name));
    return [...names];
  }, [catalog.specialties, localData]);

  const locationOptions = useMemo(() => {
    const areas = clinics
      .map((c) => normalizeAreaLabel(c.area || c.city))
      .filter(Boolean);
    return [...new Set(areas)];
  }, [clinics]);

  const authToken = resolveActiveToken();
  const currentPatientId = resolvePatientId();
  const isLoggedIn = Boolean(authToken || currentPatientId);

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [specialty, setSpecialty] = useState(() => {
    const v = searchParams.get('specialty') || 'all';
    const match = [...localData.specialties.map((s) => s.name), 'all'].find(
      (n) => n.toLowerCase() === v.toLowerCase()
    );
    return match || 'all';
  });
  const [location, setLocation] = useState(() => {
    const v = searchParams.get('location') || 'all';
    if (v.toLowerCase() === 'all') return 'all';
    const normalizedV = normalizeAreaLabel(v).toLowerCase();
    const match = locationOptions.find((n) => n.toLowerCase() === normalizedV);
    return match || v;
  });
  const [sort, setSort] = useState('default');
  const [savedClinics, setSavedClinics] = useState(() =>
    isLoggedIn ? readSavedClinics(currentPatientId) : new Set()
  );

  useEffect(() => {
    if (!isLoggedIn) {
      queueMicrotask(() => setSavedClinics(new Set()));
      return undefined;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) setSavedClinics(readSavedClinics(currentPatientId));
    });

    if (!authToken || !currentPatientId) return undefined;

    fetch(`${API_BASE}/users/${currentPatientId}/favorites`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data.savedClinics)
          ? data.savedClinics.map((item) => Number(item.clinicId || item.id || item)).filter(Boolean)
          : [...readSavedClinics(currentPatientId)];
        const nextSet = new Set(list);
        setSavedClinics(nextSet);
        writeSavedClinics(currentPatientId, nextSet);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isLoggedIn, authToken, currentPatientId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = clinics.filter((c) => {
      const specs = clinicSpecialties(c);
      if (q && !`${c.name} ${c.city} ${c.area} ${specs.join(' ')}`.toLowerCase().includes(q)) return false;
      if (specialty !== 'all' && !specs.some((s) => s.toLowerCase() === specialty.toLowerCase())) return false;
      if (location !== 'all') {
        const selectedNorm = normalizeAreaLabel(location).toLowerCase();
        const clinicCityNorm = normalizeAreaLabel(c.city).toLowerCase();
        const clinicAreaNorm = normalizeAreaLabel(c.area).toLowerCase();
        const matchesLocation =
          clinicAreaNorm === selectedNorm ||
          clinicCityNorm === selectedNorm ||
          `${c.city || ''} ${c.area || ''}`.toLowerCase().includes(location.trim().toLowerCase());
        if (!matchesLocation) return false;
      }
      return true;
    });

    if (sort === 'high') result.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    else if (sort === 'low') result.sort((a, b) => a.rating - b.rating || a.reviews - b.reviews);

    return result;
  }, [clinics, query, specialty, location, sort, clinicSpecialties]);

  const toggleSavedClinic = (clinicId) => {
    const token = resolveActiveToken();
    const patientId = resolvePatientId();

    if (!token && !patientId) {
      const returnPath = `${routeLocation.pathname}${routeLocation.search || ''}` || '/clinics';
      navigate(`/login?next=${encodeURIComponent(returnPath)}`, {
        state: { from: returnPath, pendingSavedClinicId: clinicId },
      });
      return;
    }

    const numericId = Number(clinicId);
    const optimisticNext = new Set(savedClinics);
    if (optimisticNext.has(numericId)) {
      optimisticNext.delete(numericId);
    } else {
      optimisticNext.add(numericId);
    }

    setSavedClinics(optimisticNext);
    writeSavedClinics(patientId, optimisticNext);

    if (!token || !patientId) return;

    fetch(`${API_BASE}/users/${patientId}/favorites/clinics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ clinicId: numericId, id: numericId }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to sync saved clinic');
        return res.json();
      })
      .then((data) => {
        if (Array.isArray(data?.savedClinics)) {
          const syncedSet = new Set(
            data.savedClinics.map((item) => Number(item.clinicId || item.id || item)).filter(Boolean)
          );
          setSavedClinics(syncedSet);
          writeSavedClinics(patientId, syncedSet);
        }
      })
      .catch(() => {});
  };

  const specsSummary = (clinic) => {
    const specs = clinicSpecialties(clinic);
    if (specs.length === 0) return 'Multi-Specialty Clinic';
    const shown = specs.slice(0, 2).join(', ');
    return specs.length > 2 ? `${shown} +${specs.length - 2} more` : shown;
  };

  return (
    <section id="clinicsPage" className="page active-page">
      <div className="clinics-hero">
        <div className="hero-content">
          <span className="small-label">Our Clinics</span>

          <h1>
            Find the Best Clinics
            <span>Near You</span>
          </h1>

          <p>
            Explore our trusted clinics, check their specializations, locations and book your appointment easily.
          </p>
        </div>

        <div className="hero-image">
          <img src="/photos/image.png" alt="Modern medical clinic" />
        </div>
      </div>

      <div className="search-container">
        <input
          type="text"
          placeholder="Search by clinic name..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <select value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
          <option value="all">All Specialties</option>
          {specialtyOptions.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>

        <select value={location} onChange={(e) => setLocation(e.target.value)}>
          <option value="all">All Locations</option>
          {locationOptions.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort By">
          <option value="default">Sort By</option>
          <option value="high">Rating (High to Low)</option>
          <option value="low">Rating (Low to High)</option>
        </select>

        <button type="button" className="search-btn" onClick={() => setQuery(query)}>
          Search
        </button>
      </div>

      <p className="results-count">
        {catalogLoading ? 'Loading clinics...' : `${filtered.length} clinic${filtered.length === 1 ? '' : 's'} found`}
      </p>

      <div className="clinics-grid">
        {filtered.map((c) => {
          const isSaved = savedClinics.has(Number(c.id));
          const count = clinicDoctorsCount(c);
          const ClinicIcon = Hospital;
          return (
            <article className="clinic-card" key={c.id}>
              <div className="clinic-image">
                <img src={c.image} alt={c.name} loading="lazy" />
                <button
                  type="button"
                  className={`save-clinic-btn ${isSaved ? 'is-saved' : ''}`}
                  aria-pressed={isSaved}
                  aria-label={isSaved ? 'Saved' : 'Save clinic'}
                  title={isSaved ? 'Saved' : 'Save clinic'}
                  onClick={() => toggleSavedClinic(c.id)}
                >
                  <Bookmark size={14} />
                </button>
              </div>

              <div className="clinic-info">
                <div className={`clinic-icon ${c.color}`}><ClinicIcon size={16} /></div>
                <div>
                  <h3>{c.name}</h3>
                  <p>{specsSummary(c)}</p>
                </div>
                <span className="rating"><Star size={11} /> {rate(c.rating)}</span>
              </div>

              <p className="location"><MapPin size={12} /> {[c.city, c.area].filter(Boolean).join(', ')}</p>
              <p className="doctors-count"><Stethoscope size={12} /> {count} doctor{count === 1 ? '' : 's'}</p>

              <Link to={`/clinics/${c.id}`} className="details-btn">
                View Details <ArrowRight size={12} />
              </Link>
            </article>
          );
        })}
      </div>

      <p id="noResults" className={!catalogLoading && filtered.length === 0 ? 'shown' : ''}>No clinics found.</p>
      <br />
    </section>
  );
}