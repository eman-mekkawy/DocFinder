import { useState, useEffect } from "react";
import "./Navbar.css";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Search,
  Menu,
  X,
  CalendarCheck,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Building2,
  LayoutDashboard,
  Settings,
  ExternalLink,
} from "lucide-react";
import DoctorAvatar from "../doctorAvatar/DoctorAvatar";
import { resolveImageSrc } from "../../services/catalogApi";
import {
  getStoredPatient,
  getStoredUser,
  getAuthToken,
  clearPatientSession,
  normalizeRole,
} from "../../utils/patientAuth";
import { profileUrl } from "../../services/docfinderAuth";

const NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/doctors", label: "Find Doctors" },
  { to: "/clinics", label: "Clinics" },
  { to: "/specialties", label: "Our Specialists" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact Us" },
];

function initialsOf(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0].charAt(0);
  const second = parts.length > 1 ? parts[1].charAt(0) : "";
  return (first + second).toUpperCase();
}

function shortName(user) {
  const name = (user.name || "").trim();
  const role = normalizeRole(user.role, "patient");
  if (role === "clinic") return name;
  const parts = name.replace(/^dr\.?\s*/i, "").split(/\s+/);
  const prefix = role === "doctor" ? "Dr. " : "";
  return prefix + parts[0];
}

function getActiveUser() {
  const raw = getStoredUser() || getStoredPatient();
  if (!raw || typeof raw !== "object") return null;
  if (!raw.email && !raw.name && !getAuthToken()) return null;
  return { ...raw, role: normalizeRole(raw.role, "patient") };
}

function resolveUserHome(user) {
  if (!user) return "/patient-dashboard";
  const role = normalizeRole(user.role, "patient");
  if (role === "admin") return "/admin/dashboard";
  if (role === "patient") return "/patient-dashboard";
  if (role === "doctor") return "/doctor/dashboard";
  return profileUrl(user);
}

export default function Navbar() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(() => getActiveUser());
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [failedAvatar, setFailedAvatar] = useState("");

  useEffect(() => {
    queueMicrotask(() => setFailedAvatar(""));
  }, [currentUser?.email, currentUser?.avatar, currentUser?.image]);

  useEffect(() => {
    queueMicrotask(() => {
      setIsMenuOpen(false);
      setIsUserMenuOpen(false);
    });
  }, [currentUser?.email, currentUser?.avatar, currentUser?.image]);

  const handleLogout = () => {
    try {
      clearPatientSession();
    } catch {
      return;
    }
    setCurrentUser(null);
    setIsMenuOpen(false);
    setIsUserMenuOpen(false);
    window.dispatchEvent(new Event("docfinder_auth_change"));
    navigate("/", { replace: true });
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const myPage = resolveUserHome(currentUser);
  const role = normalizeRole(currentUser?.role, "patient");
  const isPatient = role === "patient";
  const isDoctor = role === "doctor";
  const doctorPublicPath = profileUrl(currentUser);
  const userImage = resolveImageSrc(
    currentUser?.image || currentUser?.avatar,
    "",
  );
  const showUserImage = Boolean(userImage) && failedAvatar !== userImage;
  const FallbackIcon =
    role === "clinic" ? Building2 : role === "admin" ? ShieldCheck : null;

  return (
    <header className="navbar">
      <div className="navbar-container">
        <Link to="/" className="brand" onClick={closeMenu}>
          <svg
            className="brand-logo"
            viewBox="0 0 50 50"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M25 43L7 26C-3 14 13 1 25 14C37 1 53 14 43 26L25 43Z"
              fill="none"
              stroke="#269E91"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M13 25H20L25 17L30 33L35 25H41"
              fill="none"
              stroke="#193D59"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="brand-info">
            <strong>
              Doc<span>Finder</span>
            </strong>
            <small>Your Health, Our Priority</small>
          </span>
        </Link>

        <nav className={`nav-links ${isMenuOpen ? "show" : ""}`}>
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
              onClick={closeMenu}
            >
              {item.label}
            </NavLink>
          ))}

          {currentUser ? (
            <Link
              to={myPage}
              className="nav-link nav-profile-link"
              onClick={closeMenu}
            >
              {isPatient || isDoctor ? "Dashboard" : "My Profile"}
            </Link>
          ) : null}
        </nav>

        <div className="nav-actions">
          <Link
            to="/doctors"
            className="search-icon"
            aria-label="Search"
            onClick={closeMenu}
          >
            <Search size={20} />
          </Link>
          <span className="nav-divider"></span>

          {currentUser ? (
            <div className={`nav-user ${isUserMenuOpen ? "open" : ""}`}>
              <Link
                to={myPage}
                className="nav-user-chip"
                aria-label="Open my dashboard"
                onClick={() => setIsUserMenuOpen(false)}
              >
                {isDoctor ? (
                  <span className="nav-user-avatar nav-user-doctor-avatar">
                    <DoctorAvatar
                      doctor={{
                        image: currentUser.image || currentUser.avatar,
                        gender: currentUser.gender,
                        name: currentUser.name,
                      }}
                      className="nav-user-doctor-media"
                    />
                  </span>
                ) : showUserImage ? (
                  <span className="nav-user-avatar">
                    <img
                      className="nav-user-avatar-img"
                      src={userImage}
                      alt=""
                      onError={() => setFailedAvatar(userImage)}
                    />
                  </span>
                ) : (
                  <span
                    className="nav-user-avatar nav-user-fallback"
                    aria-hidden="true"
                  >
                    {FallbackIcon ? (
                      <FallbackIcon size={18} />
                    ) : (
                      <span className="nav-user-initials-text">
                        {initialsOf(currentUser.name)}
                      </span>
                    )}
                  </span>
                )}
                <span className="nav-user-name">{shortName(currentUser)}</span>
              </Link>
              <button
                type="button"
                className="nav-user-caret"
                aria-label="Account menu"
                aria-expanded={isUserMenuOpen}
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
              >
                <ChevronDown size={15} />
              </button>
              <div className="nav-user-menu">
                <div className="nav-user-menu-head">
                  <strong>{currentUser.name}</strong>
                  <small>{currentUser.email}</small>
                  <span className="nav-user-role">{currentUser.role}</span>
                </div>
                {isDoctor ? (
                  <>
                    <Link
                      to="/doctor/dashboard"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <LayoutDashboard size={15} /> Doctor Dashboard
                    </Link>
                    {doctorPublicPath ? (
                      <Link
                        to={doctorPublicPath}
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <ExternalLink size={15} /> Public Profile
                      </Link>
                    ) : null}
                  </>
                ) : currentUser.role === "clinic" ? (
                  <>
                    <Link
                      to="/clinic/dashboard"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <Building2 size={15} /> Dashboard
                    </Link>
                    <Link
                      to="/clinic/profile"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <Building2 size={15} /> Clinic Profile
                    </Link>
                  </>
                ) : isPatient ? (
                  <>
                    <Link
                      to="/patient-dashboard"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <LayoutDashboard size={15} /> Dashboard
                    </Link>
                    <Link
                      to="/patient-appointments"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <CalendarCheck size={15} /> My Appointments
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <Settings size={15} /> Settings
                    </Link>
                  </>
                ) : null}
                <button
                  type="button"
                  className="nav-user-logout"
                  onClick={handleLogout}
                >
                  <LogOut size={15} /> Log Out
                </button>
              </div>
            </div>
          ) : (
            <>
              <Link to="/login" className="login-btn" onClick={closeMenu}>
                Login
              </Link>
              <Link to="/signup" className="signup-btn" onClick={closeMenu}>
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="menu-toggle"
          aria-label={isMenuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen((prev) => !prev)}
        >
          {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
    </header>
  );
}