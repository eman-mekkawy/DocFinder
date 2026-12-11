import { NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Building2,
  Stethoscope,
  CalendarCheck,
  UserPlus,
  LogOut,
  HeartPulse,
} from 'lucide-react';
import {
  getStoredUser,
  normalizeRole,
  clearAuthSession,
} from '../../utils/patientAuth';
import { profileUrl } from '../../services/docfinderAuth';
import './ClinicLayout.css';

const CLINIC_NAV_ITEMS = [
  { to: '/clinic/dashboard', label: 'Dashboard', icon: CalendarCheck },
  { to: '/clinic/profile', label: 'Clinic Profile', icon: Building2 },
  { to: '/clinic/doctors', label: 'Doctors & Shifts', icon: Stethoscope },
  { to: '/clinic/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/clinic/walk-in', label: 'Walk-in Booking', icon: UserPlus },
];

function landingFor(user) {
  const role = normalizeRole(user?.role, '');
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'patient') return '/patient-dashboard';
  return profileUrl(user);
}

function ClinicLayout({ children }) {
  const navigate = useNavigate();
  const user = getStoredUser();
  const clinicName = user?.clinicName || user?.name || 'Clinic Manager';
  const location = useLocation();

  const handleLogout = (event) => {
    event.preventDefault();
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  const isOnHomePage = location.pathname === '/' || location.pathname === '/patient-dashboard';

  return (
    <div className="clinic-shell">
      <aside className="clinic-sidebar">
        <div className="clinic-brand">
          <HeartPulse size={26} />
          <div className="clinic-brand-text">
            <span className="clinic-brand-name">DocFinder</span>
            <span className="clinic-brand-role">Clinic Manager</span>
          </div>
        </div>

        <div className="clinic-identity">
          <span className="clinic-identity-label">Signed in as</span>
          <span className="clinic-identity-name">{clinicName}</span>
        </div>

        <nav className="clinic-nav">
          {CLINIC_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                isActive ? 'clinic-nav-link is-active' : 'clinic-nav-link'
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
          {isOnHomePage ? null : (
            <NavLink
              to="/"
              className="clinic-nav-link clinic-nav-link-home"
              onClick={(e) => {
                e.stopPropagation();
                navigate('/');
              }}
            >
              <Home size={18} />
              <span>Home</span>
            </NavLink>
          )}
        </nav>

        <div className="clinic-sidebar-footer">
          <NavLink to="/login" className="clinic-logout" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Logout</span>
          </NavLink>
        </div>
      </aside>

      <main className="clinic-main">{children}</main>
    </div>
  );
}

export function ClinicArea({ children }) {
  const location = useLocation();
  const user = getStoredUser();
  const role = normalizeRole(user?.role, '');

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (role !== 'clinic') {
    return <Navigate to={landingFor(user)} replace />;
  }

  return <ClinicLayout>{children}</ClinicLayout>;
}

export default ClinicLayout;
