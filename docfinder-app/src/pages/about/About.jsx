import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Play,
  Check,
  Target,
  Eye,
  Search,
  UserRound,
  CalendarCheck,
  Hospital,
  Stethoscope,
  Heart,
  Timer,
  ShieldCheck,
  Activity,
  Leaf,
  X,
} from "lucide-react";
import "./About.css";

const HOW_TO_APPOINTMENT_VIDEO_URL = "/videos/how-to-appointment.mp4";

const WHY_ITEMS = [
  {
    icon: Hospital,
    count: 50,
    suffix: "+",
    label: "Trusted Clinics",
    small: "Across Cairo and beyond",
    numeric: true,
  },
  {
    icon: Stethoscope,
    count: 500,
    suffix: "+",
    label: "Expert Doctors",
    small: "Top specialists in every field",
    numeric: true,
  },
  {
    icon: Heart,
    count: 1000,
    suffix: "+",
    label: "Happy Patients",
    small: "And growing every day",
    numeric: true,
  },
  {
    icon: Timer,
    label: "Save Time",
    small: "Book in minutes, not hours",
    numeric: false,
  },
  {
    icon: ShieldCheck,
    label: "Secure & Reliable",
    small: "Your data is always protected",
    numeric: false,
  },
];

function CountUp({ target, suffix }) {
  const ref = useRef(null);
  const [value, setValue] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      queueMicrotask(() => setValue(target));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setStarted(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target]);

  useEffect(() => {
    if (!started) return undefined;
    const duration = 1400;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, target]);

  return (
    <strong ref={ref}>
      {value}
      {suffix}
    </strong>
  );
}

export default function About() {
  const [isStoryOpen, setIsStoryOpen] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!isStoryOpen) {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }
      return undefined;
    }
    document.body.classList.add("no-scroll");
    const onKey = (e) => {
      if (e.key === "Escape") setIsStoryOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("no-scroll");
      document.removeEventListener("keydown", onKey);
    };
  }, [isStoryOpen]);

  return (
    <>
      <main className="ab-page">
        <section className="ab-hero">
          <div className="ab-container">
            <div className="ab-hero-content">
              <span className="ab-badge">About Us</span>

              <h1>
                About <span>DocFinder</span>
              </h1>

              <p className="ab-lead">
                Your trusted platform to connect with the right doctors and
                healthcare services, all in one place.
              </p>

              <p className="ab-text">
                DocFinder is here to make healthcare simpler, faster, and more
                accessible. We connect you with qualified doctors and trusted
                clinics, so you can focus on what matters most &mdash; your
                health.
              </p>

              <div className="ab-hero-actions">
                <Link to="/doctors" className="ab-btn">
                  Find a Doctor <ArrowRight size={16} />
                </Link>

                <button
                  type="button"
                  className="ab-play"
                  onClick={() => setIsStoryOpen(true)}
                >
                  <span className="ab-play-icon">
                    <Play size={16} />
                  </span>
                  How to appointment
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="ab-section ab-who">
          <div className="ab-container ab-who-grid">
            <div className="ab-who-text">
              <span className="ab-badge">Who We Are</span>
              <h2>More Than Just a Booking Platform</h2>

              <p>
                DocFinder is a modern healthcare platform that helps patients
                find the right doctors and clinics based on their needs,
                location, and preferences. We understand how important your
                health is, so we&apos;ve made it easier to access trusted
                medical care &mdash; all in one place.
              </p>

              <ul className="ab-checks">
                <li>
                  <span>
                    <Check size={13} />
                  </span>{" "}
                  Verified and qualified healthcare professionals
                </li>
                <li>
                  <span>
                    <Check size={13} />
                  </span>{" "}
                  Reliable and accredited clinics
                </li>
                <li>
                  <span>
                    <Check size={13} />
                  </span>{" "}
                  A simple and hassle-free booking experience
                </li>
              </ul>
            </div>

            <div className="ab-who-image">
              <img src="/photos/teams .jpeg" alt="The DocFinder medical team" />
            </div>
          </div>
        </section>

        <section className="ab-section ab-soft">
          <div className="ab-container ab-mv-grid">
            <article className="ab-mv-card">
              <span className="ab-mv-icon">
                <Target size={36} />
              </span>
              <div>
                <h3>Our Mission</h3>
                <p>
                  To make quality healthcare accessible to everyone, by
                  connecting patients with the right doctors and clinics.
                </p>
              </div>
            </article>

            <article className="ab-mv-card">
              <span className="ab-mv-icon">
                <Eye size={36} />
              </span>
              <div>
                <h3>Our Vision</h3>
                <p>
                  To be the leading healthcare platform that simplifies the
                  search for medical care and improves lives, one appointment at
                  a time.
                </p>
              </div>
            </article>
          </div>
        </section>

        <section className="ab-section ab-how">
          <div className="ab-container">
            <span className="ab-badge">How DocFinder Works</span>
            <h2>Getting the right care is simple</h2>

            <div className="ab-steps">
              <div className="ab-step">
                <span className="ab-step-icon">
                  <Search size={30} />
                </span>
                <div>
                  <span className="ab-step-num">1</span>
                  <h3>Search for a Doctor</h3>
                  <p>
                    Find the right doctor based on specialty, location, and your
                    needs.
                  </p>
                </div>
              </div>

              <ArrowRight size={22} className="ab-step-arrow" />

              <div className="ab-step">
                <span className="ab-step-icon">
                  <UserRound size={30} />
                </span>
                <div>
                  <span className="ab-step-num">2</span>
                  <h3>Compare Doctors &amp; Clinics</h3>
                  <p>
                    Read reviews, check ratings, and choose the best option.
                  </p>
                </div>
              </div>

              <ArrowRight size={22} className="ab-step-arrow" />

              <div className="ab-step">
                <span className="ab-step-icon">
                  <CalendarCheck size={30} />
                </span>
                <div>
                  <span className="ab-step-num">3</span>
                  <h3>Book Your Appointment</h3>
                  <p>
                    Select a time, confirm your booking, and get ready for your
                    visit.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="ab-section ab-soft">
          <div className="ab-container">
            <span className="ab-badge">Why Choose DocFinder?</span>
            <h2>Because your health deserves the best.</h2>

            <div className="ab-why">
              {WHY_ITEMS.map((item) => {
                const IconComp = item.icon;
                return (
                  <div className="ab-why-item" key={item.label}>
                    <span className="ab-why-icon">
                      <IconComp size={23} />
                    </span>
                    <div>
                      {item.numeric ? (
                        <CountUp target={item.count} suffix={item.suffix} />
                      ) : null}
                      <b>{item.label}</b>
                      <small>{item.small}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="ab-cta-section">
          <div className="ab-cta">
            <span className="ab-cta-icon">
              <Activity size={30} />
            </span>

            <div className="ab-cta-text">
              <h2>Your Health Journey Starts Here</h2>
              <p>
                Find the right doctor, book your appointment, and take the first
                step towards a healthier you.
              </p>
            </div>

            <Link to="/doctors" className="ab-btn">
              Find a Doctor <ArrowRight size={16} />
            </Link>

            <Leaf size={64} className="ab-cta-leaf" />
          </div>
        </section>
      </main>

      {isStoryOpen ? (
        <div
          className="ab-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsStoryOpen(false);
          }}
        >
          <div
            className="ab-modal-box"
            role="dialog"
            aria-modal="true"
            aria-label="How to appointment video"
          >
            <button
              type="button"
              className="ab-modal-close"
              aria-label="Close video"
              onClick={() => setIsStoryOpen(false)}
            >
              <X size={18} />
            </button>
            <div className="ab-modal-body">
              {HOW_TO_APPOINTMENT_VIDEO_URL ? (
                <video
                  ref={videoRef}
                  src={HOW_TO_APPOINTMENT_VIDEO_URL}
                  controls
                  autoPlay
                  playsInline
                />
              ) : (
                <div className="ab-modal-soon">
                  <strong>How to appointment</strong>
                  <span>Coming soon.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}