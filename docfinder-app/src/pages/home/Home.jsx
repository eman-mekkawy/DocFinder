import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  CalendarCheck,
  ShieldCheck,
  Clock,
  HeartPulse,
  ArrowRight,
  Building2,
  Stethoscope,
  Smile,
  Star,
  MessageCircle,
} from 'lucide-react';
import { SPECIALTIES, rate } from '../data/docfinderData';
import { specialtyIcon } from '../../utils/specialtyIcons';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { useCatalog } from '../../hooks/useCatalog';
import './Home.css';

const FEATURES = [
  { id: 'easy', icon: CalendarCheck, iconClass: 'easy', title: 'Easy Booking', desc: 'Book your appointment easily and quickly.' },
  { id: 'trusted', icon: ShieldCheck, iconClass: 'trusted', title: 'Trusted Doctors', desc: 'Connect with verified medical professionals.' },
  { id: 'time', icon: Clock, iconClass: 'time', title: 'Save Time', desc: 'Find available appointments without waiting.' },
  { id: 'health', icon: HeartPulse, iconClass: 'health', title: 'Better Health', desc: 'Take care of your health with confidence.' },
];

const SPECIALTY_COLORS = ['cardiology', 'dermatology', 'dentistry', 'neurology', 'orthopedics', 'pediatrics', 'gynecology'];

const STATS = [
  { icon: Building2, value: '8+', label: 'Trusted Clinics' },
  { icon: Stethoscope, value: '50+', label: 'Expert Doctors' },
  { icon: Smile, value: '1000+', label: 'Happy Patients' },
];

export default function Home() {
  const { catalog } = useCatalog();

  const liveClinics = Array.isArray(catalog?.clinics) ? catalog.clinics : [];

  const liveSpecialties = useMemo(() => {
    const merged = [...SPECIALTIES];
    const seen = new Set(merged.map((s) => s.name.toLowerCase()));
    const extraSpecs = Array.isArray(catalog?.specialties) ? catalog.specialties : [];
    const docs = Array.isArray(catalog?.doctors) ? catalog.doctors : [];

    [...extraSpecs, ...docs.map((d) => ({ name: d.specialty }))].forEach((item) => {
      const name = String(item?.name || '').trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        merged.push({ name, icon: item.icon || 'stethoscope', desc: item.desc || '' });
      }
    });
    return merged;
  }, [catalog]);

  const topDoctors = useMemo(() => {
    const docs = Array.isArray(catalog?.doctors) ? catalog.doctors : [];
    return [...docs]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0))
      .slice(0, 4)
      .map((doc) => ({
        id: doc.id,
        name: doc.name,
        rating: rate(doc.rating),
        specialty: doc.title || doc.specialty,
        reviews: `(${doc.reviews || 0} reviews)`,
        image: doc.image,
        gender: doc.gender,
      }));
  }, [catalog]);

  const marqueeSpecialties = [...liveSpecialties, ...liveSpecialties];
  const marqueeClinics = [...liveClinics, ...liveClinics];

  return (
    <main className="home-page">
      <section className="hero">
        <div className="hero-container">
          <div className="hero-content">
            <span className="hero-badge">Your Trusted Healthcare Platform</span>

            <h1>
              Find the Right Doctor <br />
              for a <span>Healthier You</span>
            </h1>

            <p>
              Book appointments with top doctors and clinics, easily and securely. <br />
              Your health is our priority.
            </p>

            <div className="hero-actions">
              <Link to="/doctors" className="hero-cta-primary">
                <span>Book Appointment</span>
                <ArrowRight size={17} />
              </Link>

              <Link to="/clinics" className="hero-cta-secondary">
                <span>Browse Clinics</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="features-container">
          {FEATURES.map((feat) => {
            const IconComp = feat.icon;
            return (
              <div key={feat.id} className="feature-card">
                <div className={`feature-icon ${feat.iconClass}`}>
                  <IconComp size={23} />
                </div>
                <div className="feature-text">
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section specialties">
        <div className="section-container">
          <div className="section-header">
            <div className="section-heading">
              <span className="section-line"></span>
              <div>
                <h2>Our Specialties</h2>
                <p>Explore a wide range of medical specialties and find the right care for your needs.</p>
              </div>
            </div>

            <Link to="/specialties" className="view-all">
              View All Specialties
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="specialties-marquee" aria-label="Our specialties">
            <div className="specialties-track">
              {marqueeSpecialties.map((spec, idx) => {
                const IconComp = specialtyIcon(spec.icon);
                return (
                  <Link
                    key={`${spec.name}-${idx}`}
                    to={`/doctors?specialty=${encodeURIComponent(spec.name)}`}
                    className="specialty-card"
                  >
                    <span className={`specialty-icon ${SPECIALTY_COLORS[idx % SPECIALTY_COLORS.length]}`}>
                      <IconComp size={24} />
                    </span>
                    {spec.name}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="section clinics">
        <div className="section-container">
          <div className="section-header">
            <div className="section-heading">
              <span className="section-line"></span>
              <div>
                <h2>Our Clinics</h2>
                <p>Top-rated clinics with trusted healthcare services.</p>
              </div>
            </div>

            <Link to="/clinics" className="view-all">
              View All Clinics
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="clinics-marquee" aria-label="Our clinics">
            <div className="clinics-track">
              {marqueeClinics.map((clinic, idx) => (
                <Link key={`${clinic.id}-${idx}`} to={`/clinics/${clinic.id}`} className="clinic-card">
                  <img src={clinic.image} alt={clinic.name} loading="lazy" />
                  <div className="clinic-body">
                    <span className="clinic-badge">Multi-Specialty</span>
                    <h3>{clinic.name}</h3>
                    <div className="clinic-footer">
                      <span className="clinic-location">
                        <MapPin size={12} /> {[clinic.area, clinic.city].filter(Boolean).join(', ')}
                      </span>
                      <span className="clinic-arrow">
                        <ArrowRight size={15} />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="why">
        <div className="why-container">
          <div className="section-heading">
            <span className="section-line"></span>
            <div>
              <h2>Why Choose DocFinder?</h2>
              <p>We make healthcare simple, accessible, and reliable.</p>
            </div>
          </div>

          <div className="why-stats">
            {STATS.map((stat) => {
              const IconComp = stat.icon;
              return (
                <div key={stat.label} className="stat">
                  <span className="stat-icon">
                    <IconComp size={22} />
                  </span>
                  <div>
                    <strong>{stat.value}</strong>
                    <span>{stat.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section top-doctors">
        <div className="section-container">
          <div className="section-header">
            <div className="section-heading">
              <span className="section-line"></span>
              <div>
                <h2>Top Doctors</h2>
                <p>Meet our highly rated and experienced doctors.</p>
              </div>
            </div>

            <Link to="/doctors" className="view-all">
              View All Doctors
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="doctors-grid">
            {topDoctors.map((doc) => (
              <article key={doc.id} className="doctor-card">
                <DoctorAvatar doctor={doc} size={64} className="home-doctor-avatar" />
                <div className="doctor-info">
                  <div className="doctor-top">
                    <h3>{doc.name}</h3>
                    <span className="doctor-rating">
                      <Star size={12} fill="currentColor" /> {doc.rating}
                    </span>
                  </div>
                  <p className="doctor-specialty">{doc.specialty}</p>
                  <p className="doctor-reviews">
                    <MessageCircle size={12} /> {doc.reviews}
                  </p>
                  <Link to={`/doctors/${doc.id}`} className="book-btn">
                    Book Appointment
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}