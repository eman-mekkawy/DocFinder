import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PieChart,
  CalendarDays,
  FileText,
  Heart,
  Star,
  Settings,
  SlidersHorizontal,
  ClipboardList,
  Lock,
  LogOut,
} from 'lucide-react';
import '../../styles/style.css';
import { fetchMyAppointments } from '../../services/appointmentsApi';
import { getStoredPatient, clearAuthSession } from '../../utils/patientAuth';
import { buildPatientView } from '../../utils/patientView';

const PRESCRIPTIONS_STORAGE_KEY = 'docfinder_prescriptions_v1';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays },
  { label: 'Medical Records', to: '/medical-records', icon: FileText, active: true },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart },
  { label: 'Reviews', to: '/reviews-activity', icon: Star },
  { label: 'Health Preferences', to: '/settings?tab=preferences', icon: SlidersHorizontal },
  { label: 'Settings', to: '/settings?tab=account', icon: Settings },
];

function loadSavedPrescriptions(patient) {
  try {
    const raw = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    const email = (patient?.email || '').trim().toLowerCase();
    const name = (patient?.name || '').trim().toLowerCase();
    return list.filter((item) => {
      const itemEmail = (item.patientEmail || '').trim().toLowerCase();
      const itemName = (item.patientName || '').trim().toLowerCase();
      if (email && itemEmail) return itemEmail === email;
      if (name && itemName) return itemName === name;
      return true;
    });
  } catch {
    return [];
  }
}

export default function MedicalRecords() {
  const navigate = useNavigate();

  const savedPatient = getStoredPatient();
  const isAuthenticated = Boolean(savedPatient);
  const patientView = buildPatientView(savedPatient);

  const [activeTab, setActiveTab] = useState('visits');
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let active = true;

    async function loadAppointments() {
      setLoading(true);
      try {
        const list = await fetchMyAppointments();
        if (active) setAppointments(list);
      } catch {
        if (active) setAppointments([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAppointments();

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const visitRecords = useMemo(
    () =>
      appointments
        .filter((apt) => apt.status === 'completed')
        .map((apt) => ({
          id: apt.id,
          dayName: apt.dayName,
          dayNumber: apt.dayNumber,
          month: apt.month,
          doctorName: apt.doctorName,
          specialty: apt.specialty,
          clinic: apt.clinic,
          diagnosis: apt.reason || apt.title || 'Consultation',
          treatment: apt.notes || 'No treatment notes recorded',
          notes: apt.notes || '',
          doctorImage: apt.doctorImage,
          doctorGender: apt.doctorGender,
          dateTime: `${apt.dayLabel || apt.dateISO} - ${apt.timeSlot}`,
          statusLabel: 'Completed',
        })),
    [appointments]
  );

  const prescriptionRecords = useMemo(() => {
    const localRx = loadSavedPrescriptions(savedPatient);
    const localIds = new Set(localRx.map((r) => String(r.appointmentId)));

    const fromCompleted = appointments
      .filter((apt) => apt.status === 'completed' && apt.notes && !localIds.has(String(apt.id)))
      .map((apt) => ({
        id: `apt-rx-${apt.id}`,
        appointmentId: apt.id,
        doctorName: apt.doctorName,
        specialty: apt.specialty,
        clinic: apt.clinic,
        doctorImage: apt.doctorImage,
        doctorGender: apt.doctorGender,
        dateTime: `${apt.dayLabel || apt.dateISO} - ${apt.timeSlot}`,
        diagnosis: apt.reason || 'Medical Consultation',
        treatment: apt.notes,
        notes: apt.notes,
        statusLabel: 'Issued',
      }));

    return [
      ...localRx.map((rx) => ({
        id: rx.id,
        appointmentId: rx.appointmentId,
        doctorName: rx.doctorName,
        specialty: rx.specialty,
        clinic: rx.clinic,
        doctorImage: rx.doctorImage,
        doctorGender: rx.doctorGender,
        dateTime: `${rx.dayLabel || rx.dateISO}${rx.timeSlot ? ` - ${rx.timeSlot}` : ''}`,
        diagnosis: rx.diagnosis,
        treatment: rx.treatment,
        notes: rx.notes,
        statusLabel: 'Issued',
      })),
      ...fromCompleted,
    ];
  }, [appointments, savedPatient]);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="mr-page">
        <div className="container py-5 pd-container-xl">
          <div className="card custom-card mr-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="mr-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold mr-navy mb-2">Sign In to View Medical Records</h2>
            <p className="text-muted mb-4">
              You can browse doctors and clinics freely. Sign in to view your visit history and
              prescriptions.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/medical-records' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/medical-records' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none mr-teal fw-semibold"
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
    <main className="mr-page">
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
              <h5 className="fw-bold mr-navy mb-1">{patientView.name}</h5>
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
              <h2 className="fw-bold mr-navy mb-1">Medical Records</h2>
              <p className="text-muted small mb-0">
                Access your visit history and prescriptions.
              </p>
            </div>

            <div className="d-flex gap-2 mb-4 flex-wrap">
              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'visits' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => setActiveTab('visits')}
              >
                Visit History
              </button>

              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'prescriptions' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => setActiveTab('prescriptions')}
              >
                Prescriptions
              </button>
            </div>

            {activeTab === 'visits' && (
              <div className="d-flex flex-column gap-3">
                {loading && <p className="text-muted small mb-0">Loading your records...</p>}

                {!loading && visitRecords.length === 0 && (
                  <div className="card custom-card p-4 text-center">
                    <CalendarDays size={26} className="mr-teal mb-2" />
                    <p className="text-muted mb-3">
                      No completed visits yet. Your visit history appears here after an
                      appointment is completed.
                    </p>
                    <Link to="/doctors" className="btn btn-teal btn-sm px-4 mx-auto">
                      Book Appointment
                    </Link>
                  </div>
                )}

                {visitRecords.map((vis) => (
                  <div key={vis.id} className="card custom-card p-4">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                      <div className="d-flex align-items-center gap-3">
                        <div className="bg-light p-3 rounded-3 text-center border mr-date-box">
                          <span className="d-block text-muted small fw-bold">{vis.dayName}</span>
                          <h4 className="fw-bold mr-navy mb-0">{vis.dayNumber}</h4>
                          <span className="d-block text-muted small">{vis.month}</span>
                        </div>

                        <div>
                          <h6 className="fw-bold mr-navy mb-0">{vis.doctorName}</h6>
                          <p className="text-muted small mb-1">
                            {vis.specialty} &bull; {vis.clinic}
                          </p>
                          <div className="d-flex flex-wrap gap-4 small text-secondary mt-2">
                            <span>
                              <strong>Diagnosis:</strong> {vis.diagnosis}
                            </span>
                            <span>
                              <strong>Treatment:</strong> {vis.treatment}
                            </span>
                          </div>
                        </div>
                      </div>

                      <Link
                        to="/record-details"
                        state={{ record: vis, type: 'visit' }}
                        className="btn btn-outline-secondary btn-sm px-4"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'prescriptions' && (
              <div className="d-flex flex-column gap-3">
                {prescriptionRecords.length === 0 ? (
                  <div className="card custom-card p-4 text-center">
                    <ClipboardList size={26} className="mr-teal mb-2" />
                    <p className="text-muted mb-0">No prescriptions available yet.</p>
                  </div>
                ) : (
                  prescriptionRecords.map((rx) => (
                    <div key={rx.id} className="card custom-card p-4">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                        <div>
                          <h6 className="fw-bold mr-navy mb-0">{rx.doctorName}</h6>
                          <p className="text-muted small mb-1">
                            {rx.specialty} &bull; {rx.clinic} &bull; {rx.dateTime}
                          </p>
                          <div className="d-flex flex-wrap gap-4 small text-secondary mt-2">
                            <span>
                              <strong>Diagnosis:</strong> {rx.diagnosis}
                            </span>
                            <span>
                              <strong>Prescription:</strong> {rx.treatment}
                            </span>
                          </div>
                        </div>

                        <Link
                          to="/record-details"
                          state={{ record: rx, type: 'prescription' }}
                          className="btn btn-outline-secondary btn-sm px-4"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}