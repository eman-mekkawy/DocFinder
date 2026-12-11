import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  PieChart,
  CalendarDays,
  FileText,
  Heart,
  Star,
  Settings,
  SlidersHorizontal,
  Calendar,
  FileCheck2,
  Download,
  ArrowLeft,
  Lock,
  LogOut,
} from 'lucide-react';
import '../../styles/style.css';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { getStoredPatient, clearAuthSession } from '../../utils/patientAuth';
import { buildPatientView } from '../../utils/patientView';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays },
  { label: 'Medical Records', to: '/medical-records', icon: FileText, active: true },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart },
  { label: 'Reviews', to: '/reviews-activity', icon: Star },
  { label: 'Health Preferences', to: '/settings?tab=preferences', icon: SlidersHorizontal },
  { label: 'Settings', to: '/settings?tab=account', icon: Settings },
];

export default function RecordDetails() {
  const navigate = useNavigate();
  const location = useLocation();

  const savedPatient = getStoredPatient();
  const isAuthenticated = Boolean(savedPatient);
  const patientView = buildPatientView(savedPatient);

  const record = location.state?.record || null;

  const recordDetails = record
    ? {
        doctorName: record.doctorName || 'Doctor',
        specialty: record.specialty || 'Consultation',
        clinic: record.clinic || '',
        dateTime: record.dateTime || record.dayLabel || record.dateISO || '',
        status: record.statusLabel || (record.status === 'completed' ? 'Completed' : ''),
        doctorImage: record.doctorImage || '',
        doctorGender: record.doctorGender || record.gender || '',
        diagnosisTitle: record.diagnosis || record.title || 'Consultation',
        diagnosisDesc: record.diagnosisDesc || record.reason || '',
        notes: record.notes || '',
        treatment: record.treatment || '',
        fileName: record.fileName || `medical-record-${record.id ?? 'summary'}.txt`,
        fileSize: record.fileSize || '',
      }
    : null;

  const [downloadedMessage, setDownloadedMessage] = useState('');

  const handleDownloadClick = () => {
    if (!recordDetails) return;

    const summaryContent = [
      'DocFinder Medical Record',
      `Patient: ${patientView.name}`,
      `Doctor: ${recordDetails.doctorName} (${recordDetails.specialty})`,
      `Clinic: ${recordDetails.clinic}`,
      `Date & Time: ${recordDetails.dateTime}`,
      `Diagnosis: ${recordDetails.diagnosisTitle} - ${recordDetails.diagnosisDesc}`,
      `Treatment: ${recordDetails.treatment}`,
      `Notes: ${recordDetails.notes}`,
    ].join('\n');

    const blob = new Blob([summaryContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = recordDetails.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setDownloadedMessage(`Downloaded ${recordDetails.fileName}.`);
  };

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="rd-page">
        <div className="container py-5 pd-container-xl">
          <div className="card custom-card rd-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="rd-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold rd-navy mb-2">Sign In to View Medical Record Details</h2>
            <p className="text-muted mb-4">
              You can browse doctors and clinics freely. Sign in to access your medical reports,
              diagnoses, and prescriptions.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/record-details' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/record-details' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none rd-teal fw-semibold"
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
    <main className="rd-page">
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
              <h5 className="fw-bold rd-navy mb-1">{patientView.name}</h5>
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
            <div className="mb-3">
              <Link
                to="/medical-records"
                className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-2"
              >
                <ArrowLeft size={15} />
                <span>Back to Medical Records</span>
              </Link>
            </div>

            {!recordDetails ? (
              <div className="card custom-card p-4 text-center">
                <FileText size={28} className="rd-teal mb-2" />
                <h4 className="fw-bold rd-navy mb-2">Record Not Found</h4>
                <p className="text-muted mb-3">
                  This record could not be found. Open a completed visit from your medical records
                  to view its details.
                </p>
                <Link to="/medical-records" className="btn btn-teal btn-sm px-4 mx-auto">
                  Back to Medical Records
                </Link>
              </div>
            ) : (
              <div className="card custom-card p-4 mb-4">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
                  <div className="d-flex align-items-center gap-3">
                    <DoctorAvatar
                      doctor={{
                        image: recordDetails.doctorImage,
                        gender: recordDetails.doctorGender,
                        name: recordDetails.doctorName,
                      }}
                      size={65}
                    />
                    <div>
                      <h4 className="fw-bold rd-navy mb-0">{recordDetails.doctorName}</h4>
                      <p className="text-muted small mb-1">
                        {recordDetails.specialty}
                        {recordDetails.clinic ? ` \u2022 ${recordDetails.clinic}` : ''}
                      </p>
                      <p className="text-secondary small mb-0 d-inline-flex align-items-center gap-1">
                        <Calendar size={14} className="rd-teal" />
                        <span>{recordDetails.dateTime}</span>
                      </p>
                    </div>
                  </div>

                  {recordDetails.status && (
                    <span className="badge bg-success bg-opacity-10 text-success px-4 py-2 rounded-pill">
                      {recordDetails.status}
                    </span>
                  )}
                </div>

                <div className="row g-4 mb-4">
                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3 border h-100">
                      <h6 className="fw-bold rd-navy small mb-2">Diagnosis</h6>
                      <p className="fw-bold rd-navy mb-1">{recordDetails.diagnosisTitle}</p>
                      <p className="text-muted small mb-0">
                        {recordDetails.diagnosisDesc || 'No additional diagnosis details recorded.'}
                      </p>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3 border h-100">
                      <h6 className="fw-bold rd-navy small mb-2">Notes</h6>
                      <p className="text-muted small mb-0">
                        {recordDetails.notes || 'No notes recorded.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-light rounded-3 border mb-4">
                  <h6 className="fw-bold rd-navy small mb-2">Treatment</h6>
                  <p className="rd-teal small fw-semibold mb-0">
                    {recordDetails.treatment || 'No treatment recorded.'}
                  </p>
                </div>

                <div className="p-3 bg-white rounded-3 border d-flex justify-content-between align-items-center flex-wrap gap-3">
                  <div className="d-flex align-items-center gap-3">
                    <div className="rd-pdf-icon">
                      <FileCheck2 size={26} />
                    </div>
                    <div>
                      <h6 className="fw-bold rd-navy small mb-0">{recordDetails.fileName}</h6>
                      {recordDetails.fileSize && (
                        <span className="text-muted small">{recordDetails.fileSize}</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadClick}
                    className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-2"
                  >
                    <Download size={14} />
                    <span>Download</span>
                  </button>
                </div>

                {downloadedMessage && (
                  <p className="rd-teal small fw-semibold mt-3 mb-0">{downloadedMessage}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
