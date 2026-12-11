import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  MapPin,
  Phone,
  Clock,
  Stethoscope,
  BadgeCheck,
  Award,
  SearchX,
  Hourglass,
} from 'lucide-react';
import { rate } from '../data/docfinderData';
import { fetchClinicById } from '../../services/catalogApi';
import { fetchMyAppointments } from '../../services/appointmentsApi';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { useCatalog } from '../../hooks/useCatalog';
import { API_BASE_URL } from '../../services/apiConfig';
import { getAuthToken } from '../../utils/patientAuth';
import './ClinicDetails.css';

const DEFAULT_CLINIC_IMAGE = '/photos/image.png';

function resolveClinicImage(clinic) {
  const img = String(clinic?.image || '').trim();
  return img || DEFAULT_CLINIC_IMAGE;
}

function normalizeAppointmentsList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.appointments)) return data.appointments;
  return [];
}

export default function ClinicDetails() {
  const { id: routeId } = useParams();
  const [searchParams] = useSearchParams();

  const { catalog, setCatalog, loading: catalogLoading } = useCatalog();
  const [checkedClinicKey, setCheckedClinicKey] = useState('');

  let clinicIdNum = null;
  const rawId = routeId ?? searchParams.get('id');
  if (rawId != null) {
    const parsed = Number(rawId);
    if (!Number.isNaN(parsed) && parsed > 0) clinicIdNum = parsed;
  }

  const clinic = useMemo(
    () =>
      clinicIdNum != null
        ? catalog.clinics.find((c) => String(c.id) === String(clinicIdNum)) || null
        : null,
    [catalog.clinics, clinicIdNum]
  );

  const shouldLookupClinic = Boolean(!catalogLoading && clinicIdNum != null && !clinic);
  const detailLoading = shouldLookupClinic && checkedClinicKey !== String(clinicIdNum);

  useEffect(() => {
    if (!shouldLookupClinic) return undefined;

    let active = true;
    fetchClinicById(clinicIdNum.toString())
      .then((fetched) => {
        if (!active || !fetched) return;
        setCatalog((prev) => ({
          ...prev,
          clinics: [...prev.clinics.filter((c) => String(c.id) !== String(fetched.id)), fetched],
        }));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckedClinicKey(String(clinicIdNum));
      });

    return () => {
      active = false;
    };
  }, [shouldLookupClinic, clinicIdNum, setCatalog]);

  const clinicDoctors = useMemo(() => {
    if (!clinic) return [];
    const clinicName = (clinic.name || '').trim().toLowerCase();
    return catalog.doctors.filter((d) => {
      if (d.clinicId != null && String(d.clinicId) === String(clinic.id)) return true;
      return Boolean(clinicName) && (d.clinic || '').trim().toLowerCase() === clinicName;
    });
  }, [catalog.doctors, clinic]);

  const specialties = useMemo(
    () => [...new Set(clinicDoctors.map((d) => d.specialty).filter(Boolean))],
    [clinicDoctors]
  );

  const [clinicReviews, setClinicReviews] = useState([]);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [averageRating, setAverageRating] = useState(0);
  const [selectedRating, setSelectedRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [canReview, setCanReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    // clinic data may not have reviews/rating populated; the API fetch effect will set these
  }, [clinic]);

  useEffect(() => {
    const token = getAuthToken();
    if (!clinic || !token) return undefined;

    let active = true;
    fetch(`${API_BASE_URL}/clinics/${clinic.id}/reviews`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load clinic reviews'))))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.reviews) ? data.reviews : [];
        setClinicReviews(list);
        if (typeof data?.reviewsCount === 'number') {
          setReviewsCount(data.reviewsCount);
        }
        if (typeof data?.averageRating === 'number') {
          setAverageRating(data.averageRating);
        }
      })
      .catch(() => {
        if (!active) return;
        setClinicReviews([]);
        setReviewsCount(Number(clinic.reviews) || 0);
        setAverageRating(Number(clinic.rating) || 0);
      });

    return () => {
      active = false;
    };
  }, [clinic]);

  useEffect(() => {
    if (!clinic) return;

    const token = getAuthToken();
    if (!token) return;

    let active = true;
    const clinicNameLower = (clinic.name || '').trim().toLowerCase();

    fetchMyAppointments()
      .then((data) => {
        if (!active) return;
        const appointments = normalizeAppointmentsList(data);
        const completedAtThisClinic = appointments.some((apt) => {
          const isCompleted = String(apt?.status || '').toLowerCase() === 'completed';
          if (!isCompleted) return false;
          const matchesId =
            apt?.clinicId != null && String(apt.clinicId) === String(clinic.id);
          const matchesName =
            Boolean(clinicNameLower) &&
            String(apt?.clinic || '').trim().toLowerCase() === clinicNameLower;
          return matchesId || matchesName;
        });
        setCanReview(completedAtThisClinic);
        setReviewError('');
      })
      .catch(() => {
        setReviewError('Failed to load appointments');
      });
  }, [clinic]);

  const handleSubmitReview = () => {
    const token = getAuthToken();
    if (!clinic || !token || !canReview || selectedRating === 0 || reviewText.trim().length < 5) {
      return;
    }

    const cleanText = reviewText.trim();

    fetch(`${API_BASE_URL}/clinics/${clinic.id}/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        clinicId: clinic.id,
        clinicName: clinic.name,
        rating: selectedRating,
        text: cleanText,
      }),
    })
      .then((r) =>
        r.ok
          ? r.json()
          : r.json().then((err) => Promise.reject(new Error(err?.error || 'Failed to submit review')))
      )
      .then((data) => {
        const createdReview = data?.review || data || {
          clinicId: clinic.id,
          clinicName: clinic.name,
          rating: selectedRating,
          text: cleanText,
          patientName: 'Patient',
          dateISO: new Date().toISOString(),
        };

        const prevCount = Number(reviewsCount) || 0;
        const prevAvg = Number(averageRating) || 0;
        const nextCount =
          typeof data?.reviewsCount === 'number' ? data.reviewsCount : prevCount + 1;
        const nextAvg =
          typeof data?.averageRating === 'number'
            ? data.averageRating
            : nextCount > 0
              ? Number(((prevAvg * prevCount + selectedRating) / nextCount).toFixed(1))
              : 0;

        setClinicReviews((prev) => [createdReview, ...prev]);
        setReviewsCount(nextCount);
        setAverageRating(nextAvg);
        setSelectedRating(0);
        setReviewText('');
        setCanReview(false);
        setReviewError('');
      })
      .catch((err) => {
        setReviewError(err?.message || 'Failed to submit review');
      });
  };

  if ((catalogLoading || detailLoading) && !clinic) {
    return (
      <main className="cd-page">
        <div className="cd-container">
          <Link to="/clinics" className="cd-back">
            <ArrowLeft size={15} /> Back to clinics
          </Link>
          <section className="cd-header">
            <div className="cd-not-found">
              <h1>Loading clinic...</h1>
              <p>Fetching clinic details and doctors.</p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (!clinic) {
    return (
      <main className="cd-page">
        <div className="cd-container">
          <Link to="/clinics" className="cd-back">
            <ArrowLeft size={15} /> Back to clinics
          </Link>
          <section className="cd-header">
            <div className="cd-not-found">
              <h1>Clinic not found</h1>
              <p>
                The clinic you are looking for does not exist.{' '}
                <Link to="/clinics">Browse all clinics</Link>
              </p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const clinicLocation = clinic?.address
    ? `${clinic.address}${/egypt/i.test(clinic.address) ? '' : ', Egypt'}`
    : [clinic?.area, clinic?.city, 'Egypt'].filter(Boolean).join(', ');

  return (
    <main className="cd-page">
      <div className="cd-container">
        <Link to="/clinics" className="cd-back">
          <ArrowLeft size={15} /> Back to clinics
        </Link>

        {clinic.status === 'pending' ? (
          <div className="cd-pending-notice">
            <Hourglass size={20} />
            <div>
              <strong>Pending Super Admin approval</strong>
              <p>
                This clinic profile is under review. It stays hidden from patients and doctors until a
                Super Admin approves it.
              </p>
            </div>
          </div>
        ) : null}

        {clinicReviews.length > 0 || canReview ? (
          <section className="cd-reviews">
            <div className="cd-reviews-header">
              <h2>Patient Reviews</h2>
              <span className="cd-average-rating">
                <Star size={14} fill="currentColor" /> {Number(averageRating).toFixed(1)}
                <small>({Number(reviewsCount)} reviews)</small>
              </span>
            </div>

            {reviewError ? <p className="cd-review-error">{reviewError}</p> : null}

            {canReview ? (
              <div className="cd-review-form">
                <h3>Write a Review</h3>
                <div className="rating-stars">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      size={16}
                      fill={i < selectedRating ? 'currentColor' : 'none'}
                      onClick={() => setSelectedRating(i + 1)}
                      onMouseEnter={() => setSelectedRating(i + 1)}
                    />
                  ))}
                </div>
                <textarea
                  rows="4"
                  placeholder="Share your experience at this clinic..."
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  disabled={!canReview}
                />
                <button
                  type="button"
                  className="cd-submit-review-btn"
                  onClick={handleSubmitReview}
                  disabled={!canReview || selectedRating === 0 || reviewText.trim().length < 5}
                >
                  Submit Review
                </button>
              </div>
            ) : null}

            {clinicReviews.map((review, idx) => (
              <div key={review?.id || idx} className="cd-review-item">
                <div className="cd-review-header">
                  <span className="cd-reviewer-name">{review?.patientName || 'Patient'}</span>
                  {review?.dateISO ? (
                    <span className="cd-review-date">
                      {new Date(review.dateISO).toLocaleDateString()}
                    </span>
                  ) : null}
                </div>
                <div className="cd-review-stars">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      size={14}
                      fill={i < Number(review?.rating) ? 'currentColor' : 'none'}
                    />
                  ))}
                </div>
                <p className="cd-review-text">{review?.text}</p>
              </div>
            ))}
          </section>
        ) : null}

        <section className="cd-header">
          <div className="cd-photo">
            <img src={resolveClinicImage(clinic)} alt={clinic.name} />
          </div>
          <div className="cd-info">
            <h1>{clinic.name}</h1>
            <span className="cd-rating">
              <Star size={15} />
              <strong>{Number(averageRating).toFixed(1)}</strong>
              <em>({Number(reviewsCount)} reviews)</em>
            </span>
            <div className="cd-meta">
              <span>
                <MapPin size={15} /> {clinicLocation}
              </span>
              <span>
                <Phone size={15} /> {clinic.phone}
              </span>
              <span>
                <Clock size={15} /> {clinic.hours}
              </span>
              <span>
                <Stethoscope size={15} /> {clinicDoctors.length}{' '}
                {clinicDoctors.length === 1 ? 'doctor' : 'doctors'} across {specialties.length}{' '}
                {specialties.length === 1 ? 'specialty' : 'specialties'}
              </span>
            </div>
            {clinic.mapUrl ? (
              <a
                className="cd-map-link"
                href={clinic.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                View on Google Maps
              </a>
            ) : null}
            <div className="cd-specs">
              {specialties.map((s) => (
                <Link key={s} to={`/doctors?specialty=${encodeURIComponent(s)}`}>
                  {s}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="dl-results">
          <div className="dl-results-head">
            <h2>
              Doctors at {clinic.name} ({clinicDoctors.length})
            </h2>
          </div>
          {clinicDoctors.length ? (
            <div className="dl-list">
              {clinicDoctors.map((d) => (
                <article className="dl-card" key={d.id}>
                  <DoctorAvatar doctor={d} className="dl-photo" rounded={false} />

                  <div className="dl-info">
                    <div className="dl-name-row">
                      <h3>{d.name}</h3>
                      <span className="dl-verified">
                        <BadgeCheck size={14} /> Verified
                      </span>
                    </div>

                    <p className="dl-title">{d.title}</p>

                    <div className="dl-meta">
                      <span>
                        <MapPin size={15} /> {d.clinic} &bull; {d.area || d.city}
                      </span>
                    </div>

                    <div className="dl-meta">
                      <span className="dl-rating">
                        <Star size={15} /> <strong>{rate(d.rating)}</strong>{' '}
                        <em>({d.reviews} reviews)</em>
                      </span>
                      <span>
                        <Award size={15} /> {d.experience}+ years experience
                      </span>
                    </div>

                    <div className="dl-tags">
                      {(d.tags || []).map((t) => (
                        <span key={t}>{t}</span>
                      ))}
                    </div>
                  </div>

                  <div className="dl-actions">
                    <div className="dl-price">
                      <strong>{d.price} EGP</strong>
                      <span>
                        Consultation &bull; <Clock size={14} /> {d.duration} min
                      </span>
                    </div>

                    <Link to={`/booking?id=${d.id}`} className="dl-btn dl-btn-primary">
                      Book Appointment
                    </Link>
                    <Link to={`/doctors/${d.id}`} className="dl-btn dl-btn-outline">
                      View Profile
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="dl-empty">
              <SearchX size={40} />
              <h3>No doctors yet</h3>
              <p>Doctors will appear here as soon as they are added to this clinic.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}