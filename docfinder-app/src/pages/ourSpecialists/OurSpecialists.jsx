import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
  Search,
  Leaf,
  MapPin,
  Star,
  CalendarCheck,
  SearchX,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { getDocFinderData, rate } from "../data/docfinderData";
import { resolveImageSrc } from "../../services/catalogApi";
import { specialtyIcon } from "../../utils/specialtyIcons";
import { useCatalog } from "../../hooks/useCatalog";
import "./OurSpecialists.css";

const FEATURED_CLINICS = [
  {
    id: 0,
    img: "/photos/Al Noor Clinic.png",
    alt: "Al Noor Clinic",
    name: "Al Noor Clinic",
    location: "Nasr City, Cairo",
    rating: "4.9",
  },
  {
    id: 1,
    img: "/photos/LifeCare Medical Center.png",
    alt: "LifeCare Medical Center",
    name: "LifeCare Medical Center",
    location: "Zamalek, Cairo",
    rating: "4.9",
  },
  {
    id: 2,
    img: "/photos/Healthy Way Clinic.png",
    alt: "Healthy Way Clinic",
    name: "Healthy Way Clinic",
    location: "New Cairo, Cairo",
    rating: "4.8",
  },
];

const REVIEWS = [
  {
    initials: "MH",
    avatarClass: "sp-avatar-teal",
    name: "Mona Hassan",
    place: "Cairo",
    text: "Booking was quick and simple. I found a great cardiologist near me and got an appointment the same day.",
  },
  {
    initials: "AS",
    avatarClass: "sp-avatar-navy",
    name: "Ahmed Samir",
    place: "Giza",
    text: "I loved being able to compare doctors, read real reviews and choose the best option for my family.",
  },
  {
    initials: "LA",
    avatarClass: "sp-avatar-teal",
    name: "Layla Adel",
    place: "Alexandria",
    text: "No more waiting on the phone. Everything is clear and the clinics are exactly as described.",
  },
  {
    initials: "OF",
    avatarClass: "sp-avatar-navy",
    name: "Omar Fathy",
    place: "Cairo",
    text: "A very easy way to find a specialist. I booked my appointment in just a few clicks.",
  },
];

const GUIDE_STEPS = [
  {
    id: "specialty",
    icon: Search,
    label: "1. Choose a Specialty",
    scroll: true,
  },
  { id: "filter", icon: MapPin, label: "2. Filter by Location & Rating" },
  { id: "book", icon: CalendarCheck, label: "3. Book Instant Appointment" },
];

export default function OurSpecialists() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dfData = useMemo(() => getDocFinderData(), []);
  const { catalog } = useCatalog();
  const trackRef = useRef(null);
  const exploreRef = useRef(null);

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [activeStep, setActiveStep] = useState("specialty");

  const specialties = useMemo(() => {
    const merged = dfData.specialties.map((s) => ({ ...s }));
    const seen = new Set(merged.map((s) => s.name.toLowerCase()));
    [
      ...catalog.specialties,
      ...catalog.doctors.map((d) => ({ name: d.specialty })),
    ].forEach((item) => {
      const name = String(item?.name || "").trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        merged.push({
          name,
          icon: item.icon || "stethoscope",
          desc: item.desc || `Find trusted ${name} specialists.`,
        });
      }
    });
    return [
      ...merged,
      {
        name: "Other",
        icon: "user-round",
        desc: "Can't find your specialty? Browse all available doctors.",
      },
    ];
  }, [dfData, catalog.specialties, catalog.doctors]);

  const featuredClinics = useMemo(() => {
    if (!catalog.clinics || catalog.clinics.length === 0) {
      return FEATURED_CLINICS.map((c) => ({ ...c, to: `/clinics/${c.id}` }));
    }
    return catalog.clinics.slice(0, 3).map((c) => ({
      id: c.id,
      img: resolveImageSrc(c.image) || "/photos/Al Noor Clinic.png",
      alt: c.name,
      name: c.name,
      location: [c.area, c.city].filter(Boolean).join(", "),
      rating: rate(c.rating),
      to: `/clinics/${c.id}`,
    }));
  }, [catalog.clinics]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return specialties;
    return specialties.filter((s) =>
      `${s.name} ${s.desc}`.toLowerCase().includes(q),
    );
  }, [specialties, query]);

  const doctorsUrl = (name) => {
    if (name === "Other") return "/doctors";
    return `/doctors?specialty=${encodeURIComponent(name)}`;
  };

  const handleStepClick = (step) => {
    setActiveStep(step.id);
    if (step.scroll) {
      exploreRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    } else {
      navigate("/doctors");
    }
  };

  const slide = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector(".sp-review");
    const cardWidth = card ? card.getBoundingClientRect().width : 0;
    track.scrollBy({ left: direction * (cardWidth + 16), behavior: "smooth" });
  };

  return (
    <main className="sp-page">
      <section className="sp-hero">
        <div className="sp-container">
          <div className="sp-hero-content">
            <h1>Comprehensive Medical Care, All in One Place.</h1>
            <p>Explore all specialties available on DocFinder.</p>

            <form className="sp-search" onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="specialtySearch">Find Your Specialist:</label>
              <input
                type="text"
                id="specialtySearch"
                placeholder="Search for Dental, Dermatology, Cardiology..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query ? (
                <button
                  type="button"
                  className="sp-clear-btn"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                >
                  <X size={16} />
                </button>
              ) : null}
              <button type="submit" aria-label="Search">
                <Search size={20} />
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="sp-explore" ref={exploreRef}>
        <div className="sp-container">
          <Leaf size={44} className="sp-leaf" />
          <h2>Explore Our Specialties</h2>

          {filtered.length > 0 ? (
            <div className="sp-grid">
              {filtered.map((s) => {
                const IconComp = specialtyIcon(s.icon);
                return (
                  <article className="sp-card" key={s.name}>
                    <span className="sp-card-icon">
                      <IconComp size={26} />
                    </span>
                    <h3>{s.name}</h3>
                    <p>{s.desc}</p>
                    <Link to={doctorsUrl(s.name)} className="sp-btn-outline">
                      View Doctors
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="sp-empty">
              <SearchX size={36} />
              <h3>No specialties found</h3>
              <p>Try searching with a different keyword.</p>
            </div>
          )}

          <div className="sp-guide-bar" aria-label="How to Find Your Doctor">
            <div className="sp-guide-header">
              <h3>Quick Guide: How to Find Your Doctor</h3>
              <span>Click any step to continue</span>
            </div>

            <div className="sp-guide-steps">
              {GUIDE_STEPS.map((step) => {
                const StepIcon = step.icon;
                const isActive = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    className={`sp-guide-step ${isActive ? "is-active" : ""}`}
                    onClick={() => handleStepClick(step)}
                  >
                    <span className="sp-guide-icon">
                      <StepIcon size={20} />
                    </span>
                    <span className="sp-guide-label">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="sp-band">
        <div className="sp-container sp-band-grid">
          <div className="sp-featured">
            <h2>New &amp; Featured Clinics</h2>

            <div className="sp-clinics">
              {featuredClinics.map((c) => (
                <article className="sp-clinic" key={`${c.id}-${c.name}`}>
                  <img src={c.img} alt={c.alt} />
                  <div className="sp-clinic-body">
                    <h3>{c.name}</h3>
                    <p>
                      <MapPin size={13} /> {c.location}
                    </p>
                    <p className="sp-rating">
                      <Star size={13} fill="currentColor" /> {c.rating} Rating
                    </p>
                    <Link to={c.to} className="sp-btn">
                      View Clinic
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="sp-reviews">
            <div className="sp-reviews-head">
              <h2>What Patients Are Saying</h2>

              <div className="sp-reviews-nav">
                <button
                  type="button"
                  aria-label="Previous review"
                  onClick={() => slide(-1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Next review"
                  onClick={() => slide(1)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>

            <div className="sp-reviews-track" ref={trackRef}>
              {REVIEWS.map((r) => (
                <article className="sp-review" key={r.name}>
                  <div className="sp-review-stars">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} size={14} fill="currentColor" />
                    ))}
                  </div>
                  <p>{r.text}</p>
                  <div className="sp-review-user">
                    <span className={`sp-avatar ${r.avatarClass}`}>
                      {r.initials}
                    </span>
                    <div>
                      <strong>{r.name}</strong>
                      <small>{r.place}</small>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
