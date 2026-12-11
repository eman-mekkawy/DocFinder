import { BrowserRouter as Router, Routes, Route, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Home as HomeIcon,
  PieChart,
  Stethoscope,
  Users,
  CalendarCheck,
  Building2,
  TrendingUp,
  ShieldCheck,
  Settings,
  LogOut,
  HeartPulse,
} from 'lucide-react';

import Navbar from './components/navbar/Navbar';
import HomePage from './pages/home/Home';
import FindDoctors from './pages/findDoctors/FindDoctors';
import Clinics from './pages/clinics/Clinics';
import ClinicDetails from './pages/clinicDetails/ClinicDetails';
import OurSpecialists from './pages/ourSpecialists/OurSpecialists';
import About from './pages/about/About';
import ContactUs from './pages/contactUs/ContactUs';
import Login from './pages/login/Login';
import SignUp from './pages/signUp/SignUp';
import Footer from './components/footer/Footer';
import DoctorProfile from './pages/findDoctors/DoctorProfile';
import DoctorDashboard from './pages/doctorDashboard/DoctorDashboard';
import DoctorBr from './pages/findDoctors/DoctorBr';
import Booking from './pages/booking/Booking';
import PatientProfile from './pages/patientProfile/PatientProfile';
import PatientDashboard from './pages/PatientDashboard/PatientDashboard';
import PatientAppointments from './pages/PatientAppointments/PatientAppointments';
import MedicalRecords from './pages/MedicalRecords/MedicalRecords';
import Favorites from './pages/Favorites/Favorites';
import ReviewsActivity from './pages/ReviewsActivity/ReviewsActivity';
import PatientSettings from './pages/PatientSettings/PatientSettings';
import RecordDetails from './pages/RecordDetails/RecordDetails';
import AppointmentDetails from './pages/AppointmentDetails/AppointmentDetails';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminDoctors from './pages/admin/AdminDoctors';
import AdminPatients from './pages/admin/AdminPatients';
import AdminAppointments from './pages/admin/AdminAppointments';
import AdminClinics from './pages/admin/AdminClinics';
import AdminAnalytics from './pages/admin/AdminAnalytics';
import AdminProfile from './pages/admin/AdminProfile';
import AdminSettings from './pages/admin/AdminSettings';
import { ClinicArea } from './pages/clinic/ClinicLayout';
import ClinicDashboard from './pages/clinic/ClinicDashboard';
import ClinicProfilePage from './pages/clinic/ClinicProfile';
import ClinicDoctors from './pages/clinic/ClinicDoctors';
import ClinicAppointments from './pages/clinic/ClinicAppointments';
import ClinicWalkIn from './pages/clinic/ClinicWalkIn';
import { getStoredUser, normalizeRole, clearAuthSession } from './utils/patientAuth';
import { hasAdminPermission } from './utils/adminPermissions';

const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: PieChart },
  { to: '/admin/doctors', label: 'Doctors', icon: Stethoscope, permission: 'manage_doctors' },
  { to: '/admin/patients', label: 'Patients', icon: Users },
  { to: '/admin/appointments', label: 'Appointments', icon: CalendarCheck, permission: 'manage_appointments' },
  { to: '/admin/clinics', label: 'Clinics', icon: Building2, permission: 'manage_clinics' },
  { to: '/admin/analytics', label: 'Analytics', icon: TrendingUp, permission: 'view_analytics' },
  { to: '/admin/profile', label: 'Admin Profile', icon: ShieldCheck },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

function PublicLayout({ children }) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}

function AdminLayout({ children }) {
  const navigate = useNavigate();
  const user = getStoredUser();
  const location = useLocation();
  const visibleNavItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasAdminPermission(user, item.permission)
  );

  const handleLogout = (event) => {
    event.preventDefault();
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  const isAdminDashboard = location.pathname === '/admin/dashboard';

  return (
    <div>
      <aside className="sidebar d-flex flex-column justify-content-between p-3">
        <div>
          <div className="d-flex align-items-center gap-2 px-2 py-3 mb-4">
            <HeartPulse size={28} color="#0D9488" />
            <span className="text-white fs-4 fw-bold">DocFinder</span>
          </div>

          <nav className="nav flex-column">
            {visibleNavItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  isActive ? 'nav-link active' : 'nav-link'
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
            {isAdminDashboard ? null : (
              <NavLink to="/" className="nav-link">
                <HomeIcon size={18} />
                <span>Home</span>
              </NavLink>
            )}
          </nav>
        </div>

        <div className="pt-3 border-top border-secondary">
          <NavLink to="/login" className="text-danger" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Logout</span>
          </NavLink>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}

function homeForRole(user) {
  const role = normalizeRole(user?.role, '');
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'patient') return '/patient-dashboard';
  if (role === 'clinic') return '/clinic/dashboard';
  if (role === 'doctor') return '/doctor/dashboard';
  return '/';
}

function AdminArea({ children, permission }) {
  const location = useLocation();
  const user = getStoredUser();
  const role = normalizeRole(user?.role, '');

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (role !== 'admin') {
    return <Navigate to={homeForRole(user)} replace />;
  }

  if (permission && !hasAdminPermission(user, permission)) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <AdminLayout>{children}</AdminLayout>;
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
        <Route path="/doctors" element={<PublicLayout><FindDoctors /></PublicLayout>} />
        <Route path="/doctors/:id" element={<PublicLayout><DoctorProfile /></PublicLayout>} />
        <Route path="/doctor/dashboard" element={<PublicLayout><DoctorDashboard /></PublicLayout>} />
        <Route path="/doctor-br" element={<PublicLayout><DoctorBr /></PublicLayout>} />
        <Route path="/clinics" element={<PublicLayout><Clinics /></PublicLayout>} />
        <Route path="/clinics/:id" element={<PublicLayout><ClinicDetails /></PublicLayout>} />
        <Route path="/clinic-details" element={<PublicLayout><ClinicDetails /></PublicLayout>} />
        <Route path="/specialties" element={<PublicLayout><OurSpecialists /></PublicLayout>} />
        <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
        <Route path="/contact" element={<PublicLayout><ContactUs /></PublicLayout>} />
        <Route path="/login" element={<PublicLayout><Login /></PublicLayout>} />
        <Route path="/signup" element={<PublicLayout><SignUp /></PublicLayout>} />
        <Route path="/booking" element={<PublicLayout><Booking /></PublicLayout>} />
        <Route path="/patient-profile" element={<PublicLayout><PatientProfile /></PublicLayout>} />
        <Route path="/patient-dashboard" element={<PublicLayout><PatientDashboard /></PublicLayout>} />
        <Route path="/patient-appointments" element={<PublicLayout><PatientAppointments /></PublicLayout>} />
        <Route path="/appointment-details" element={<PublicLayout><AppointmentDetails /></PublicLayout>} />
        <Route path="/medical-records" element={<PublicLayout><MedicalRecords /></PublicLayout>} />
        <Route path="/record-details" element={<PublicLayout><RecordDetails /></PublicLayout>} />
        <Route path="/favorites" element={<PublicLayout><Favorites /></PublicLayout>} />
        <Route path="/reviews-activity" element={<PublicLayout><ReviewsActivity /></PublicLayout>} />
        <Route path="/settings" element={<PublicLayout><PatientSettings /></PublicLayout>} />

        <Route path="/admin" element={<AdminArea><Navigate to="/admin/dashboard" replace /></AdminArea>} />
        <Route path="/admin/dashboard" element={<AdminArea><AdminDashboard /></AdminArea>} />
        <Route path="/admin/doctors" element={<AdminArea permission="manage_doctors"><AdminDoctors /></AdminArea>} />
        <Route path="/admin/patients" element={<AdminArea><AdminPatients /></AdminArea>} />
        <Route path="/admin/appointments" element={<AdminArea permission="manage_appointments"><AdminAppointments /></AdminArea>} />
        <Route path="/admin/clinics" element={<AdminArea permission="manage_clinics"><AdminClinics /></AdminArea>} />
        <Route path="/admin/analytics" element={<AdminArea permission="view_analytics"><AdminAnalytics /></AdminArea>} />
        <Route path="/admin/profile" element={<AdminArea><AdminProfile /></AdminArea>} />
        <Route path="/admin/settings" element={<AdminArea><AdminSettings /></AdminArea>} />

        <Route path="/clinic" element={<ClinicArea><Navigate to="/clinic/dashboard" replace /></ClinicArea>} />
        <Route path="/clinic/dashboard" element={<ClinicArea><ClinicDashboard /></ClinicArea>} />
        <Route path="/clinic/profile" element={<ClinicArea><ClinicProfilePage /></ClinicArea>} />
        <Route path="/clinic/doctors" element={<ClinicArea><ClinicDoctors /></ClinicArea>} />
        <Route path="/clinic/appointments" element={<ClinicArea><ClinicAppointments /></ClinicArea>} />
        <Route path="/clinic/walk-in" element={<ClinicArea><ClinicWalkIn /></ClinicArea>} />
      </Routes>
    </Router>
  );
}