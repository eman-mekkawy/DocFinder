import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  ChevronDown,
  X,
  SlidersHorizontal,
  Star,
  BadgeCheck,
  Award,
  Clock,
  Heart,
  SearchX,
  ChevronLeft,
  ChevronRight,
  Check,
  Calendar,
} from 'lucide-react';
import { rate } from '../data/docfinderData';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { useCatalog } from '../../hooks/useCatalog';
import {
  formatDateToISO,
  getDoctorScheduleSummary,
  getDoctorUpcomingAvailability,
} from '../../hooks/useDoctorAvailability';
import { getAuthToken, getStoredPatient } from '../../utils/patientAuth';
import { getSession } from '../../services/docfinderAuth';
import './FindDoctors.css';

const PAGE_SIZE = 12;
const BASE_FAV_KEY = 'docfinder_favorites';
const API_BASE = 'http://localhost:5000/api';

const PRIMARY_SPECIALTIES = [
  'Dental',
  'Dermatology',
  'Cardiology',
  'Pediatrics',
  'Hematology',
];

const EXTRA_SPECIALTIES = [
  'Orthopedics',
  'Ophthalmology',
  'Gynecology',
  'Psychiatry',
  'Psychology',
  'Neurology',
  'Endocrinology',
  'ENT',
  'Oncology',
  'Urology',
  'Gastroenterology',
  'Pulmonology',
];

const LOCATIONS = [
  'Nasr City',
  'Zamalek',
  'New Cairo',
  'Downtown',
  'Maadi',
  'Mokattam',
  'Heliopolis',
  'Madinaty',
];

const RATING_OPTIONS = [
  { value: 0, label: 'Any' },
  { value: 5, label: '5.0' },
  { value: 4.5, label: '4.5+' },
  { value: 4, label: '4.0+' },
  { value: 3.5, label: '3.5+' },
];

function normalizeLocationLabel(value) {
  return String(value || '')
    .split(',')[0]
    .trim();
}

function formatRatingOptionLabel(value) {
  const num = Number(value) || 0;
  if (num <= 0) return 'Any';
  if (num >= 5) return '5.0';
  return `${Math.min(num, 5).toFixed(1)}+`;
}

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

function getPatientFavKey(patientId) {
  return patientId ? `${BASE_FAV_KEY}_${patientId}` : `${BASE_FAV_KEY}_active`;
}

function readFavoritesFromStorage(patientId) {
  const key = getPatientFavKey(patientId);
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeFavoritesToStorage(patientId, ids) {
  const key = getPatientFavKey(patientId);
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    return;
  }
}

export default function FindDoctors() {
  const [searchParams] = useSearchParams();
  const routeLocation = useLocation();
  const navigate = useNavigate();
  const resultsRef = useRef(null);
  const ratingDropdownRef = useRef(null);

  const { catalog, loading: catalogLoading } = useCatalog();
  const todayISO = useMemo(() => formatDateToISO(new Date()), []);

  const allDoctors = useMemo(() => {
    const clinicsById = {};
    const clinicsByName = {};
    (catalog.clinics || []).forEach((c) => {
      clinicsById[String(c.id)] = c;
      if (c.name) clinicsByName[c.name.trim().toLowerCase()] = c;
    });

    return (catalog.doctors || []).map((doc) => {
      const clinicObj =
        (doc.clinicId != null ? clinicsById[String(doc.clinicId)] : null) ||
        (doc.clinic ? clinicsByName[doc.clinic.trim().toLowerCase()] : null) ||
        null;

      const rawArea =
        (clinicObj && (clinicObj.area || clinicObj.city)) ||
        doc.area ||
        doc.city ||
        'Cairo';

      const enrichedDoc = {
        ...doc,
        clinicId: doc.clinicId != null ? doc.clinicId : clinicObj ? clinicObj.id : null,
        area: normalizeLocationLabel(rawArea) || 'Cairo',
        city: normalizeLocationLabel((clinicObj && clinicObj.city) || doc.city || 'Cairo'),
      };

      const availabilitySummary = getDoctorUpcomingAvailability(
        enrichedDoc,
        todayISO,
        {},
        14
      );
      const scheduleSummary = getDoctorScheduleSummary(
        enrichedDoc,
        availabilitySummary
      );

      return {
        ...enrichedDoc,
        availabilitySummary,
        scheduleSummary,
      };
    });
  }, [catalog, todayISO]);

  const extraSpecialties = useMemo(() => {
    const known = new Set(
      [...PRIMARY_SPECIALTIES, ...EXTRA_SPECIALTIES].map((s) => s.toLowerCase())
    );
    const additions = [];
    const register = (rawName) => {
      const name = String(rawName || '').trim();
      if (!name || known.has(name.toLowerCase())) return;
      known.add(name.toLowerCase());
      additions.push(name);
    };

    (catalog.specialties || []).forEach((s) => register(s.name));
    allDoctors.forEach((doc) => register(doc.specialty));

    return [...EXTRA_SPECIALTIES, ...additions];
  }, [catalog.specialties, allDoctors]);

  const locationOptions = useMemo(() => {
    const mapByLower = new Map();
    const addLoc = (raw) => {
      const clean = normalizeLocationLabel(raw);
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!mapByLower.has(key)) {
        mapByLower.set(key, clean);
      }
    };

    LOCATIONS.forEach(addLoc);
    allDoctors.forEach((doc) => {
      addLoc(doc.area);
      addLoc(doc.city);
    });

    return [...mapByLower.values()];
  }, [allDoctors]);

  const authToken = resolveActiveToken();
  const currentPatientId = resolvePatientId();
  const isLoggedIn = Boolean(authToken || currentPatientId);

  const [queryInput, setQueryInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [selectedSpecialties, setSelectedSpecialties] = useState([]);
  const [selectedGenders, setSelectedGenders] = useState([]);
  const [selectedAvailability, setSelectedAvailability] = useState([]);
  const [minRating, setMinRating] = useState(0);
  const [hoverRatingFilter, setHoverRatingFilter] = useState(0);
  const [ratingMenuOpen, setRatingMenuOpen] = useState(false);
  const [sortBy, setSortBy] = useState('relevant');
  const [page, setPage] = useState(1);
  const [moreOpen, setMoreOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [favorites, setFavorites] = useState(() =>
    isLoggedIn ? readFavoritesFromStorage(currentPatientId) : []
  );

  useEffect(() => {
    const q = searchParams.get('q') || '';
    const loc = searchParams.get('location') || '';
    const specParam = searchParams.get('specialty') || '';
    const stateSpec = routeLocation.state?.specialty || '';
    const rawSpecs = specParam
      ? specParam.split(',').map((s) => s.trim()).filter(Boolean)
      : stateSpec
      ? [stateSpec]
      : [];

    queueMicrotask(() => {
      if (q) {
        setQueryInput(q);
        setDebouncedQuery(q);
      }

      if (loc) {
        const cleanLoc = normalizeLocationLabel(loc).toLowerCase();
        const matchedLoc = locationOptions.find((item) => item.toLowerCase() === cleanLoc);
        if (matchedLoc) {
          setLocationFilter(matchedLoc);
        } else if (cleanLoc === 'cairo' || cleanLoc === 'all') {
          setLocationFilter('all');
        }
      }

      if (rawSpecs.length > 0) {
        const allKnown = [...PRIMARY_SPECIALTIES, ...extraSpecialties];
        const matchedSpecs = [];
        let needsExtra = false;

        rawSpecs.forEach((s) => {
          const found = allKnown.find((k) => k.toLowerCase() === s.toLowerCase());
          if (found) {
            matchedSpecs.push(found);
            if (extraSpecialties.includes(found)) {
              needsExtra = true;
            }
          }
        });

        if (matchedSpecs.length > 0) {
          setSelectedSpecialties(matchedSpecs);
          if (needsExtra) setMoreOpen(true);
        }
      }

      setPage(1);
    });
  }, [searchParams, routeLocation.state, locationOptions, extraSpecialties]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(queryInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    if (!isLoggedIn) {
      queueMicrotask(() => setFavorites([]));
      return undefined;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) setFavorites(readFavoritesFromStorage(currentPatientId));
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
        const favDoctors = Array.isArray(data.favorites)
          ? data.favorites.map((item) => Number(item.doctorId || item.id || item)).filter(Boolean)
          : readFavoritesFromStorage(currentPatientId);
        setFavorites(favDoctors);
        writeFavoritesToStorage(currentPatientId, favDoctors);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isLoggedIn, authToken, currentPatientId]);

  useEffect(() => {
    if (!ratingMenuOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (ratingDropdownRef.current && !ratingDropdownRef.current.contains(event.target)) {
        setRatingMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setRatingMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [ratingMenuOpen]);

  const toggleItem = (setter, value) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
    setPage(1);
  };

  const toggleFavorite = (doctorId) => {
    const token = resolveActiveToken();
    const patientId = resolvePatientId();

    if (!token && !patientId) {
      const returnPath = `${routeLocation.pathname}${routeLocation.search || ''}` || '/doctors';
      navigate(`/login?next=${encodeURIComponent(returnPath)}`, {
        state: { from: returnPath, pendingFavoriteDoctorId: doctorId },
      });
      return;
    }

    const numericId = Number(doctorId);
    const optimisticNext = favorites.includes(numericId)
      ? favorites.filter((item) => item !== numericId)
      : [...favorites, numericId];

    setFavorites(optimisticNext);
    writeFavoritesToStorage(patientId, optimisticNext);

    if (!token || !patientId) return;

    fetch(`${API_BASE}/users/${patientId}/favorites/doctors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ doctorId: numericId, id: numericId }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to sync favorite doctor');
        return res.json();
      })
      .then((data) => {
        if (Array.isArray(data?.favorites)) {
          const synced = data.favorites
            .map((item) => Number(item.doctorId || item.id || item))
            .filter(Boolean);
          setFavorites(synced);
          writeFavoritesToStorage(patientId, synced);
        }
      })
      .catch(() => {});
  };

  const handleClearFilters = () => {
    setSelectedSpecialties([]);
    setSelectedGenders([]);
    setSelectedAvailability([]);
    setMinRating(0);
    setHoverRatingFilter(0);
    setRatingMenuOpen(false);
    setPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setDebouncedQuery(queryInput);
    setPage(1);
  };

  const filteredDoctors = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const effectiveMinRating = Math.min(Number(minRating) || 0, 5);
    const selectedLocNorm = normalizeLocationLabel(locationFilter).toLowerCase();

    const list = allDoctors.filter((doc) => {
      if (q) {
        const tagsText = Array.isArray(doc.tags) ? doc.tags.join(' ') : '';
        const haystack = [
          doc.name,
          doc.specialty,
          doc.title,
          doc.clinic,
          doc.area,
          doc.city,
          tagsText,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      if (locationFilter !== 'all') {
        const docAreaNorm = normalizeLocationLabel(doc.area).toLowerCase();
        const docCityNorm = normalizeLocationLabel(doc.city).toLowerCase();
        if (docAreaNorm !== selectedLocNorm && docCityNorm !== selectedLocNorm) {
          return false;
        }
      }

      if (
        selectedSpecialties.length > 0 &&
        !selectedSpecialties.some(
          (spec) => spec.toLowerCase() === (doc.specialty || '').toLowerCase()
        )
      ) {
        return false;
      }
      if (selectedGenders.length > 0 && !selectedGenders.includes(doc.gender)) return false;
      if ((Number(doc.rating) || 0) < effectiveMinRating) return false;

      if (selectedAvailability.length > 0) {
        const summary = doc.availabilitySummary || {};
        const matchesAvailability = selectedAvailability.some((slot) => {
          if (slot === 'today') return Boolean(summary.hasToday);
          if (slot === 'week') return Boolean(summary.hasThisWeek);
          if (slot === 'next') return Boolean(summary.hasNextWeek);
          return false;
        });
        if (!matchesAvailability) return false;
      }

      return true;
    });

    const sorters = {
      relevant: null,
      rating: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0),
      reviews: (a, b) => (b.reviews || 0) - (a.reviews || 0),
      experience: (a, b) => (b.experience || 0) - (a.experience || 0),
      'price-asc': (a, b) => (a.price || 0) - (b.price || 0),
      'price-desc': (a, b) => (b.price || 0) - (a.price || 0),
    };

    if (sorters[sortBy]) {
      return [...list].sort(sorters[sortBy]);
    }
    return list;
  }, [
    allDoctors,
    debouncedQuery,
    locationFilter,
    selectedSpecialties,
    selectedGenders,
    minRating,
    selectedAvailability,
    sortBy,
  ]);

  const total = filteredDoctors.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedDoctors = filteredDoctors.slice(startIndex, startIndex + PAGE_SIZE);

  const paginationItems = useMemo(() => {
    if (total === 0 || totalPages <= 1) return [];
    const items = [];
    for (let p = 1; p <= totalPages; p += 1) {
      if (totalPages <= 5 || p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
        items.push(p);
      } else if (items[items.length - 1] !== '...') {
        items.push('...');
      }
    }
    return items;
  }, [total, totalPages, safePage]);

  const handlePageChange = (targetPage) => {
    if (targetPage < 1 || targetPage > totalPages || targetPage === safePage) return;
    setPage(targetPage);
    if (resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeRatingLabel =
    RATING_OPTIONS.find((opt) => Number(opt.value) === Number(minRating))?.label ||
    formatRatingOptionLabel(minRating);

  return (
    <main className="dl-page">
      <section className="dl-hero-band">
        <div className="dl-container">
          <header className="dl-header">
            <span className="dl-eyebrow">Verified Specialists</span>
            <h1>Find the Right Doctor</h1>
            <p>Search by doctor name or location to find the best match for your needs.</p>
          </header>

          <form className="dl-search" id="searchForm" autoComplete="off" onSubmit={handleSearchSubmit}>
            <label className="dl-field dl-field-name">
              <Search size={18} />
              <span className="dl-field-body">
                <small>Doctor Name</small>
                <input
                  type="text"
                  id="searchInput"
                  placeholder="Search by doctor name, e.g., Dr. Ahmed El-Sayed"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                />
              </span>
              {queryInput && (
                <button
                  type="button"
                  className="dl-clear-search"
                  id="clearSearch"
                  aria-label="Clear search"
                  onClick={() => {
                    setQueryInput('');
                    setDebouncedQuery('');
                    setPage(1);
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </label>

            <label className="dl-field dl-field-location">
              <MapPin size={18} />
              <span className="dl-field-body">
                <small>Location</small>
                <select
                  id="locationSelect"
                  value={locationFilter}
                  onChange={(e) => {
                    setLocationFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Locations</option>
                  {locationOptions.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </span>
              <ChevronDown size={18} className="dl-chevron" />
            </label>

            <button type="submit" className="dl-search-btn">
              <Search size={18} />
              Search
            </button>
          </form>
        </div>
      </section>

      <div className="dl-container dl-workspace">
        <button
          type="button"
          className="dl-filters-toggle"
          id="filtersToggle"
          aria-expanded={filtersOpen}
          aria-controls="filters"
          onClick={() => setFiltersOpen((prev) => !prev)}
        >
          <SlidersHorizontal size={17} />
          Filters
        </button>

        <aside className={`dl-filters ${filtersOpen ? 'is-open' : ''}`} id="filters">
          <div className="dl-filters-head">
            <h2>Filters</h2>
            <button
              type="button"
              className="dl-link-btn"
              id="clearFilters"
              onClick={handleClearFilters}
            >
              Clear all
            </button>
          </div>

          <div className="dl-filter-group">
            <h3>Specialty</h3>
            <div className="dl-filter-options">
              {PRIMARY_SPECIALTIES.map((spec) => (
                <label key={spec} className="dl-check">
                  <input
                    type="checkbox"
                    name="specialty"
                    value={spec}
                    checked={selectedSpecialties.includes(spec)}
                    onChange={() => toggleItem(setSelectedSpecialties, spec)}
                  />
                  <span>{spec}</span>
                </label>
              ))}

              {moreOpen && (
                <div className="dl-more" id="moreSpecialties">
                  {extraSpecialties.map((spec) => (
                    <label key={spec} className="dl-check">
                      <input
                        type="checkbox"
                        name="specialty"
                        value={spec}
                        checked={selectedSpecialties.includes(spec)}
                        onChange={() => toggleItem(setSelectedSpecialties, spec)}
                      />
                      <span>{spec}</span>
                    </label>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="dl-link-btn dl-more-btn"
                id="moreToggle"
                onClick={() => setMoreOpen((prev) => !prev)}
              >
                {moreOpen ? '- Less' : '+ More'}
              </button>
            </div>
          </div>

          <div className="dl-filter-group">
            <h3>Gender</h3>
            <div className="dl-filter-options">
              <label className="dl-check">
                <input
                  type="checkbox"
                  name="gender"
                  value="male"
                  checked={selectedGenders.includes('male')}
                  onChange={() => toggleItem(setSelectedGenders, 'male')}
                />
                <span>Male</span>
              </label>
              <label className="dl-check">
                <input
                  type="checkbox"
                  name="gender"
                  value="female"
                  checked={selectedGenders.includes('female')}
                  onChange={() => toggleItem(setSelectedGenders, 'female')}
                />
                <span>Female</span>
              </label>
            </div>
          </div>

          <div className="dl-filter-group">
            <h3>Rating</h3>
            <div className="dl-rating-control" ref={ratingDropdownRef}>
              <div
                className="dl-stars-interactive"
                role="group"
                aria-label="Select minimum star rating out of 5"
                onMouseLeave={() => setHoverRatingFilter(0)}
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const activeValue = hoverRatingFilter || minRating;
                  const isFilled = activeValue >= starVal;
                  const nextRating = minRating === starVal ? 0 : starVal;

                  return (
                    <button
                      key={starVal}
                      type="button"
                      className={`dl-star-btn ${isFilled ? 'is-active' : ''}`}
                      aria-label={`${starVal} of 5 stars`}
                      aria-pressed={minRating === starVal}
                      onMouseEnter={() => setHoverRatingFilter(starVal)}
                      onClick={() => {
                        setMinRating(nextRating);
                        setPage(1);
                      }}
                    >
                      <Star size={15} />
                    </button>
                  );
                })}
              </div>

              <div className="dl-rating-dropdown">
                <button
                  type="button"
                  id="ratingSelectBtn"
                  className={`dl-rating-trigger ${ratingMenuOpen ? 'is-open' : ''} ${minRating > 0 ? 'has-value' : ''}`}
                  aria-haspopup="listbox"
                  aria-expanded={ratingMenuOpen}
                  onClick={() => setRatingMenuOpen((prev) => !prev)}
                >
                  <span>{activeRatingLabel}</span>
                  <ChevronDown size={14} className="dl-rating-chevron" />
                </button>

                {ratingMenuOpen && (
                  <ul className="dl-rating-menu" role="listbox" aria-label="Minimum rating options out of 5">
                    {RATING_OPTIONS.map((option) => {
                      const isSelected = Number(minRating) === Number(option.value);
                      return (
                        <li key={option.label} role="presentation">
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className={`dl-rating-option ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => {
                              setMinRating(option.value);
                              setRatingMenuOpen(false);
                              setPage(1);
                            }}
                          >
                            <span>{option.label}</span>
                            {isSelected && <Check size={14} />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="dl-filter-group">
            <h3>Availability</h3>
            <div className="dl-filter-options">
              <label className="dl-check">
                <input
                  type="checkbox"
                  name="availability"
                  value="today"
                  checked={selectedAvailability.includes('today')}
                  onChange={() => toggleItem(setSelectedAvailability, 'today')}
                />
                <span>Today</span>
              </label>
              <label className="dl-check">
                <input
                  type="checkbox"
                  name="availability"
                  value="week"
                  checked={selectedAvailability.includes('week')}
                  onChange={() => toggleItem(setSelectedAvailability, 'week')}
                />
                <span>This Week</span>
              </label>
              <label className="dl-check">
                <input
                  type="checkbox"
                  name="availability"
                  value="next"
                  checked={selectedAvailability.includes('next')}
                  onChange={() => toggleItem(setSelectedAvailability, 'next')}
                />
                <span>Next Week</span>
              </label>
            </div>
          </div>
        </aside>

        <section className="dl-results" ref={resultsRef}>
          <div className="dl-results-head">
            <h2 id="resultsCount">
              {catalogLoading ? 'Loading doctors...' : `${total} doctor${total === 1 ? '' : 's'} found`}
            </h2>

            <div className="dl-sort">
              <label htmlFor="sortSelect">Sort by:</label>
              <select
                id="sortSelect"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
              >
                <option value="relevant">Most Relevant</option>
                <option value="rating">Highest Rated</option>
                <option value="reviews">Most Reviews</option>
                <option value="experience">Most Experienced</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {catalogLoading ? (
            <div className="dl-empty" id="doctorsList">
              <h3>Loading doctors...</h3>
              <p>Fetching the latest verified specialists.</p>
            </div>
          ) : total > 0 ? (
            <div className="dl-list" id="doctorsList">
              {paginatedDoctors.map((doc) => {
                const isFav = favorites.includes(Number(doc.id));
                const formattedRate = rate(doc.rating);
                const daysLabel = doc.scheduleSummary?.daysLabel || 'Not specified';
                const hoursRangeLabel = doc.scheduleSummary?.hoursRangeLabel || 'Not specified';

                return (
                  <article key={doc.id} className="dl-card">
                    <DoctorAvatar doctor={doc} className="dl-photo" rounded={false} />

                    <div className="dl-info">
                      <div className="dl-name-row">
                        <h3>{doc.name}</h3>
                        <span className="dl-verified">
                          <BadgeCheck size={14} /> Verified
                        </span>
                      </div>

                      <p className="dl-title">{doc.title}</p>

                      <div className="dl-meta">
                        <span>
                          <MapPin size={15} /> {doc.clinic} &bull; {doc.area}
                        </span>
                      </div>

                      <div className="dl-meta">
                        <span className="dl-rating">
                          <Star size={15} /> <strong>{formattedRate}</strong>{' '}
                          <em>({doc.reviews} reviews)</em>
                        </span>
                        <span>
                          <Award size={15} /> {doc.experience}+ years experience
                        </span>
                      </div>

                      <div className="dl-tags">
                        {(doc.tags || []).map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>

                      <div className="dl-schedule-brief">
                        <div className="dl-schedule-line">
                          <Calendar size={14} />
                          <span>{daysLabel}</span>
                        </div>
                        <div className="dl-schedule-line">
                          <Clock size={14} />
                          <span>{hoursRangeLabel}</span>
                        </div>
                      </div>
                    </div>

                    <div className="dl-actions">
                      <div className="dl-price">
                        <strong>{doc.price} EGP</strong>
                        <span>
                          Consultation &bull; <Clock size={14} /> {doc.duration} min
                        </span>
                      </div>

                      <button
                        type="button"
                        className={`dl-fav ${isFav ? 'is-fav' : ''}`}
                        data-id={doc.id}
                        aria-pressed={isFav}
                        aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                        onClick={() => toggleFavorite(doc.id)}
                      >
                        <Heart size={16} />
                      </button>

                      <div className="dl-btn-row">
                        <Link
                          to={`/booking?id=${doc.id}`}
                          state={{ doctor: doc }}
                          className="dl-btn dl-btn-primary"
                        >
                          Book Appointment
                        </Link>
                        <Link
                          to={`/doctors/${doc.id}`}
                          state={{ doctor: doc }}
                          className="dl-btn dl-btn-outline"
                        >
                          View Profile
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="dl-empty" id="doctorsList">
              <SearchX size={40} />
              <h3>No doctors found</h3>
              <p>Try changing your search or clearing some filters.</p>
            </div>
          )}

          {paginationItems.length > 0 && (
            <nav className="dl-pagination" id="pagination" aria-label="Pagination">
              <button
                type="button"
                className="dl-page-btn"
                aria-label="Previous page"
                disabled={safePage === 1}
                onClick={() => handlePageChange(safePage - 1)}
              >
                <ChevronLeft size={16} />
              </button>

              {paginationItems.map((item, idx) =>
                item === '...' ? (
                  <span key={`dots-${idx}`} className="dl-dots">
                    &hellip;
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`dl-page-btn ${item === safePage ? 'is-active' : ''}`}
                    onClick={() => handlePageChange(item)}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                className="dl-page-btn"
                aria-label="Next page"
                disabled={safePage === totalPages}
                onClick={() => handlePageChange(safePage + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}