import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Briefcase,
  Calendar,
  CircleCheck,
  Clock,
  ExternalLink,
  FilePlus2,
  GraduationCap,
  MapPin,
  Stethoscope,
  UserPen,
  CalendarClock,
  ClipboardList,
} from 'lucide-react';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { normalizeDoctor } from '../../services/catalogApi';
import { fetchMyAppointments } from '../../services/appointmentsApi';
import { API_BASE_URL } from '../../services/apiConfig';
import { getSession, profileUrl, readImage } from '../../services/docfinderAuth';
import { getAuthToken } from '../../utils/patientAuth';
import { useCatalog } from '../../hooks/useCatalog';
import {
  formatDateToISO,
  getDoctorScheduleSummary,
  getDoctorUpcomingAvailability,
} from '../../hooks/useDoctorAvailability';
import './DoctorDashboard.css';

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const LANGUAGES = ['Arabic', 'English', 'French', 'German'];
const PRESCRIPTIONS_STORAGE_KEY = 'docfinder_prescriptions_v1';

function formatEGP(amount) {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
}

function resolveCurrentDoctor(doctorsList, session) {
  if (!Array.isArray(doctorsList) || doctorsList.length === 0 || !session) return null;

  if (session.profileId != null) {
    const byProfileId = doctorsList.find((d) => Number(d.id) === Number(session.profileId));
    if (byProfileId) return byProfileId;
  }

  if (session.id != null) {
    const byId = doctorsList.find(
      (d) => Number(d.id) === Number(session.id) || Number(d.userId) === Number(session.id)
    );
    if (byId) return byId;
  }

  if (session.email) {
    const cleanEmail = session.email.trim().toLowerCase();
    const byEmail = doctorsList.find(
      (d) => typeof d.email === 'string' && d.email.trim().toLowerCase() === cleanEmail
    );
    if (byEmail) return byEmail;
  }

  return null;
}

function savePrescriptionRecord(entry) {
  try {
    const raw = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const filtered = Array.isArray(list)
      ? list.filter((item) => String(item.appointmentId) !== String(entry.appointmentId))
      : [];
    filtered.unshift(entry);
    localStorage.setItem(PRESCRIPTIONS_STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    return;
  }
}

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const session = useMemo(() => getSession(), []);
  const { catalog, setCatalog, loading: catalogLoading } = useCatalog();

  const [doctor, setDoctor] = useState(null);
  const [activeTab, setActiveTab] = useState('appointments');
  const [statusMsg, setStatusMsg] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [appointmentsList, setAppointmentsList] = useState([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [earnings, setEarnings] = useState({ today: 0, upcoming: 0, completed: 0, total: 0 });
  const [appointmentsStats, setAppointmentsStats] = useState({
    today: 0,
    upcoming: 0,
    completed: 0,
    cancelled: 0,
  });

  const [selectedApt, setSelectedApt] = useState(null);
  const [rxDiagnosis, setRxDiagnosis] = useState('');
  const [rxMedications, setRxMedications] = useState('');
  const [rxNotes, setRxNotes] = useState('');

  const [workingDaysList, setWorkingDaysList] = useState(['Sun', 'Mon', 'Tue', 'Wed', 'Thu']);
  const [workingHours, setWorkingHours] = useState('');
  const [consultationDuration, setConsultationDuration] = useState(30);
  const [consultationFee, setConsultationFee] = useState(0);

  const [editName, setEditName] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editExperience, setEditExperience] = useState(0);
  const [editLanguages, setEditLanguages] = useState(['Arabic']);
  const [editTags, setEditTags] = useState('');
  const [editAbout, setEditAbout] = useState('');
  const [editImage, setEditImage] = useState('');

  const loadAppointmentsForDoctor = useCallback(async (targetDoctor, showLoader = false) => {
    if (!targetDoctor) return;
    const token = getAuthToken();
    if (!token) {
      setAppointmentsLoading(false);
      return;
    }

    if (showLoader) {
      setAppointmentsLoading(true);
    }

    let appointments;
    try {
      const data = await fetchMyAppointments();
      appointments = Array.isArray(data?.appointments)
        ? data.appointments
        : Array.isArray(data)
          ? data
          : [];
    } catch {
      appointments = [];
    } finally {
      setAppointmentsLoading(false);
    }

    setAppointmentsList(appointments);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const price = Number(targetDoctor.price || targetDoctor.consultationFee || 0) || 0;

    let todayCount = 0;
    let upcomingCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    let completedEarnings = 0;

    appointments.forEach((apt) => {
      const dateISO = apt.dateISO || apt.date;
      if (!dateISO) return;

      const aptDate = new Date(dateISO);
      if (Number.isNaN(aptDate.getTime())) return;
      aptDate.setHours(0, 0, 0, 0);

      const status = (apt.status || '').toLowerCase();
      if (status === 'cancelled') {
        cancelledCount += 1;
        return;
      }

      if (status === 'completed') {
        completedCount += 1;
        completedEarnings += price;
      }

      if (aptDate.getTime() === today.getTime()) {
        todayCount += 1;
      } else if (aptDate > today) {
        upcomingCount += 1;
      }
    });

    setAppointmentsStats({
      today: todayCount,
      upcoming: upcomingCount,
      completed: completedCount,
      cancelled: cancelledCount,
    });

    setEarnings({
      today: todayCount * price,
      upcoming: upcomingCount * price,
      completed: completedEarnings,
      total: completedEarnings,
    });
  }, []);

  const applyDoctorProfile = useCallback(
    (matched) => {
      setDoctor(matched);

      if (!matched) return;

      const parsedDays = Array.isArray(matched.workingDays)
        ? matched.workingDays
        : typeof matched.workingDays === 'string' && matched.workingDays.trim()
          ? matched.workingDays.split(',').map((d) => d.trim()).filter(Boolean)
          : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

      const scheduleHours =
        matched.schedule && matched.schedule.startTime && matched.schedule.endTime
          ? `${matched.schedule.startTime} - ${matched.schedule.endTime}`
          : '';

      setWorkingDaysList(parsedDays);
      setWorkingHours(matched.workingHours || matched.hours || scheduleHours);
      setConsultationDuration(Number(matched.consultationDuration || matched.duration) || 30);
      setConsultationFee(Number(matched.consultationFee || matched.price) || 0);

      setEditName(matched.name || '');
      setEditTitle(matched.title || '');
      setEditSpecialty(matched.specialty || '');
      setEditExperience(Number(matched.experience) || 0);
      setEditLanguages(
        Array.isArray(matched.languages) && matched.languages.length > 0
          ? matched.languages
          : ['Arabic']
      );
      setEditTags(Array.isArray(matched.tags) ? matched.tags.join(', ') : matched.tags || '');
      setEditAbout(matched.about || '');
      setEditImage(matched.image || '');

      loadAppointmentsForDoctor(matched, true);
    },
    [loadAppointmentsForDoctor]
  );

  useEffect(() => {
    document.title = 'Doctor Dashboard - DocFinder';
  }, []);

  useEffect(() => {
    if (!session) {
      navigate('/login?next=%2Fdoctor%2Fdashboard', { replace: true });
      return;
    }
    const role = (session.role || '').toLowerCase();
    if (role !== 'doctor') {
      navigate('/', { replace: true });
    }
  }, [session, navigate]);

  useEffect(() => {
    if (catalogLoading || !session) return undefined;
    let active = true;
    const doctorsList = Array.isArray(catalog?.doctors) ? catalog.doctors : [];
    const matched = resolveCurrentDoctor(doctorsList, session);

    queueMicrotask(() => {
      if (active) applyDoctorProfile(matched);
    });

    return () => {
      active = false;
    };
  }, [catalogLoading, catalog?.doctors, session, applyDoctorProfile]);

  const todayISO = useMemo(() => formatDateToISO(new Date()), []);
  const upcomingSchedule = useMemo(() => {
    if (!doctor || doctor.approved === false) return null;
    return getDoctorUpcomingAvailability(doctor, todayISO, {}, 21);
  }, [doctor, todayISO]);

  const scheduleSummary = useMemo(() => {
    if (!doctor) return { daysLabel: '', hoursRangeLabel: '' };
    const baseSummary = getDoctorScheduleSummary(doctor, upcomingSchedule);
    return {
      daysLabel:
        workingDaysList.join(', ') ||
        baseSummary.daysLabel ||
        (Array.isArray(doctor.workingDays) ? doctor.workingDays.join(', ') : doctor.workingDays || ''),
      hoursRangeLabel:
        workingHours.trim() ||
        baseSummary.hoursRangeLabel ||
        doctor.workingHours ||
        doctor.hours ||
        '',
    };
  }, [doctor, upcomingSchedule, workingDaysList, workingHours]);

  const toggleDay = (day) => {
    setWorkingDaysList((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day]
    );
  };

  const toggleLanguage = (lang) => {
    setEditLanguages((prev) =>
      prev.includes(lang) ? prev.filter((item) => item !== lang) : [...prev, lang]
    );
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    readImage(file, (dataUrl, error) => {
      if (error) {
        setStatusMsg({ text: error, type: 'error' });
        return;
      }
      setEditImage(dataUrl);
      setStatusMsg(null);
    });
  };

  const handleSaveSchedule = async () => {
    if (!doctor || submitting) return;

    const nextDuration = Math.min(120, Math.max(15, Number(consultationDuration) || 30));
    const nextFee = Math.max(0, Number(consultationFee) || 0);
    const nextHours = workingHours.trim();

    if (!workingDaysList.length) {
      setStatusMsg({ text: 'Select at least one working day before saving.', type: 'error' });
      return;
    }

    if (!nextHours) {
      setStatusMsg({ text: 'Enter your working hours before saving.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const response = await fetch(`${API_BASE_URL}/doctors/${doctor.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          workingDays: workingDaysList,
          workingHours: nextHours,
          consultationDuration: nextDuration,
          consultationFee: nextFee,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update schedule settings');
      }

      const data = await response.json().catch(() => ({}));
      const updatedDoctor = data?.doctor
        ? normalizeDoctor(data.doctor)
        : normalizeDoctor({
            ...doctor,
            workingDays: workingDaysList,
            workingHours: nextHours,
            hours: nextHours,
            consultationDuration: nextDuration,
            duration: nextDuration,
            consultationFee: nextFee,
            price: nextFee,
          });

      setDoctor(updatedDoctor);
      setCatalog((prev) => ({
        ...prev,
        doctors: Array.isArray(prev?.doctors)
          ? prev.doctors.map((item) =>
              Number(item.id) === Number(doctor.id) ? updatedDoctor : item
            )
          : [updatedDoctor],
      }));

      setStatusMsg({ text: 'Schedule and consultation settings updated.', type: 'info' });
    } catch (err) {
      setStatusMsg({
        text: (err && err.message) || 'Failed to update schedule settings.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfileDetails = async (e) => {
    e.preventDefault();
    if (!doctor || submitting) return;

    const cleanName = editName.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setStatusMsg({ text: 'Doctor name cannot be empty.', type: 'error' });
      return;
    }

    const formattedName = /^dr\.?\s/i.test(cleanName)
      ? cleanName.replace(/^dr\.?\s*/i, 'Dr. ')
      : `Dr. ${cleanName}`;

    const nextTitle = editTitle.trim();
    const nextSpecialty = editSpecialty.trim() || doctor.specialty || '';
    const nextExperience = Math.max(0, Number(editExperience) || 0);
    const nextLanguages = editLanguages.length > 0 ? editLanguages : ['Arabic'];
    const nextTags = editTags
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const nextAbout = editAbout.trim();

    const currentTags = Array.isArray(doctor.tags) ? doctor.tags : [];
    const currentLanguages = Array.isArray(doctor.languages) ? doctor.languages : [];

    const payload = {};

    if (formattedName !== (doctor.name || '').trim()) {
      payload.name = formattedName;
    }
    if (nextTitle !== (doctor.title || '').trim()) {
      payload.title = nextTitle;
    }
    if (nextSpecialty !== (doctor.specialty || '').trim()) {
      payload.specialty = nextSpecialty;
    }
    if (nextExperience !== (Number(doctor.experience) || 0)) {
      payload.experience = nextExperience;
    }
    if (JSON.stringify(nextLanguages) !== JSON.stringify(currentLanguages)) {
      payload.languages = nextLanguages;
    }
    if (JSON.stringify(nextTags) !== JSON.stringify(currentTags)) {
      payload.tags = nextTags;
    }
    if (nextAbout !== (doctor.about || '').trim()) {
      payload.about = nextAbout;
    }
    if (editImage && editImage.startsWith('data:image/') && editImage !== (doctor.image || '')) {
      payload.image = editImage;
    }

    if (Object.keys(payload).length === 0) {
      setStatusMsg({
        text: 'Please modify at least one profile field before saving.',
        type: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const response = await fetch(`${API_BASE_URL}/doctors/${doctor.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update profile details');
      }

      const data = await response.json().catch(() => ({}));
      const updatedDoctor = data?.doctor
        ? normalizeDoctor(data.doctor)
        : normalizeDoctor({
            ...doctor,
            ...payload,
          });

      setDoctor(updatedDoctor);
      setCatalog((prev) => ({
        ...prev,
        doctors: Array.isArray(prev?.doctors)
          ? prev.doctors.map((item) =>
              Number(item.id) === Number(doctor.id) ? updatedDoctor : item
            )
          : [updatedDoctor],
      }));

      setStatusMsg({ text: 'Your professional profile has been updated.', type: 'info' });
    } catch (err) {
      setStatusMsg({
        text: (err && err.message) || 'Failed to update profile details.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (appointmentId, nextStatus) => {
    if (!appointmentId || submitting) return;

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update appointment status');
      }

      await loadAppointmentsForDoctor(doctor, false);
      setStatusMsg({ text: `Appointment marked as ${nextStatus}.`, type: 'info' });
    } catch (err) {
      setStatusMsg({
        text: (err && err.message) || 'Failed to update appointment status.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openPrescriptionComposer = (apt) => {
    setSelectedApt(apt);
    setRxDiagnosis(apt.reason || '');
    setRxMedications('');
    setRxNotes(apt.notes || '');
    setStatusMsg(null);
  };

  const handleSendPrescription = async (e) => {
    e.preventDefault();
    if (!selectedApt || submitting) return;

    const cleanDiagnosis = rxDiagnosis.trim();
    const cleanMedications = rxMedications.trim();
    const cleanNotes = rxNotes.trim();

    if (!cleanDiagnosis && !cleanMedications && !cleanNotes) {
      setStatusMsg({
        text: 'Please enter a diagnosis, prescribed medications, or visit notes.',
        type: 'error',
      });
      return;
    }

    const combinedRecordText = [
      cleanDiagnosis ? `Diagnosis: ${cleanDiagnosis}` : '',
      cleanMedications ? `Prescription: ${cleanMedications}` : '',
      cleanNotes ? `Notes: ${cleanNotes}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const notesRes = await fetch(`${API_BASE_URL}/appointments/${selectedApt.id}/notes`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ notes: combinedRecordText }),
      });

      if (!notesRes.ok) {
        const errData = await notesRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save prescription');
      }

      if ((selectedApt.status || '').toLowerCase() !== 'completed') {
        await fetch(`${API_BASE_URL}/appointments/${selectedApt.id}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status: 'completed' }),
        });
      }

      savePrescriptionRecord({
        id: `rx-${selectedApt.id}-${Date.now()}`,
        appointmentId: selectedApt.id,
        patientEmail: selectedApt.patientEmail || selectedApt.userEmail || '',
        patientName: selectedApt.patientName || 'Patient',
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty || 'Consultation',
        clinic: doctor.clinic || '',
        doctorImage: doctor.image || '',
        doctorGender: doctor.gender || '',
        dateISO: selectedApt.dateISO || selectedApt.date || todayISO,
        dayLabel: selectedApt.dayLabel || selectedApt.dateISO || todayISO,
        timeSlot: selectedApt.timeSlot || selectedApt.time || '',
        diagnosis: cleanDiagnosis || 'Medical Consultation',
        treatment: cleanMedications || cleanNotes,
        notes: cleanNotes,
        createdAt: new Date().toISOString(),
      });

      await loadAppointmentsForDoctor(doctor, false);
      setSelectedApt(null);
      setRxDiagnosis('');
      setRxMedications('');
      setRxNotes('');
      setStatusMsg({
        text: 'Prescription and visit record sent to the patient and marked as completed.',
        type: 'info',
      });
    } catch (err) {
      setStatusMsg({
        text: (err && err.message) || 'Could not send prescription.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (catalogLoading && !doctor) {
    return (
      <main className="docdash-page">
        <div className="docdash-container">
          <div className="docdash-card">
            <p>Loading doctor workspace...</p>
          </div>
        </div>
      </main>
    );
  }

  if (!doctor) {
    return (
      <main className="docdash-page">
        <div className="docdash-container">
          <div className="docdash-card">
            <h1>Doctor Workspace</h1>
            <p>Your doctor profile is still being linked or awaiting clinic/admin setup.</p>
          </div>
        </div>
      </main>
    );
  }

  const publicProfilePath = profileUrl({ ...doctor, profileId: doctor.id });
  const isPending = doctor.approved === false;

  return (
    <main className="docdash-page">
      <div className="docdash-container">
        <div className="docdash-top-bar">
          <div>
            <h1>Doctor Dashboard</h1>
            <p>Manage your appointments, prescriptions, schedule, and professional profile.</p>
          </div>
          <Link to={publicProfilePath} className="docdash-public-link">
            <span>View Public Profile</span>
            <ExternalLink size={15} />
          </Link>
        </div>

        {isPending ? (
          <div className="docdash-banner">
            <Clock size={16} />
            <span>
              Pending Admin Approval: Your profile is under review and will appear in patient search
              once approved.
            </span>
          </div>
        ) : null}

        <div className="docdash-stats-grid">
          <div className="docdash-stat-card">
            <span className="docdash-stat-label">Today</span>
            <strong className="docdash-stat-count">{appointmentsStats.today} Appointments</strong>
            <span className="docdash-stat-amount">{formatEGP(earnings.today)}</span>
          </div>
          <div className="docdash-stat-card">
            <span className="docdash-stat-label">Upcoming</span>
            <strong className="docdash-stat-count">{appointmentsStats.upcoming} Appointments</strong>
            <span className="docdash-stat-amount">{formatEGP(earnings.upcoming)}</span>
          </div>
          <div className="docdash-stat-card">
            <span className="docdash-stat-label">Completed</span>
            <strong className="docdash-stat-count">{appointmentsStats.completed} Visits</strong>
            <span className="docdash-stat-amount">{formatEGP(earnings.completed)}</span>
          </div>
          <div className="docdash-stat-card">
            <span className="docdash-stat-label">Cancelled</span>
            <strong className="docdash-stat-count">{appointmentsStats.cancelled} Cancelled</strong>
          </div>
          <div className="docdash-stat-card is-total">
            <span className="docdash-stat-label">Total Earned EGP</span>
            <strong className="docdash-stat-amount">{formatEGP(earnings.total)}</strong>
          </div>
        </div>

        <div className="docdash-main-grid">
          <aside className="docdash-card docdash-profile-card">
            <div className="docdash-profile-head">
              <DoctorAvatar doctor={doctor} className="docdash-avatar" rounded={false} />
              <div>
                <span className={`docdash-badge ${isPending ? 'is-pending' : 'is-verified'}`}>
                  {isPending ? <Clock size={13} /> : <CircleCheck size={13} />}
                  {isPending ? 'Pending Approval' : 'Verified'}
                </span>
                <h2>{doctor.name}</h2>
              </div>
            </div>

            <div className="docdash-meta-list">
              <p>
                <Stethoscope size={15} /> {doctor.title ? `${doctor.title} • ` : ''}
                {doctor.specialty || 'Specialist'}
              </p>
              <p>
                <Building2 size={15} /> {doctor.clinic || 'Clinic'}
              </p>
              <p>
                <MapPin size={15} /> {doctor.city || 'Cairo'}
              </p>
              <p>
                <Briefcase size={15} /> {Number(doctor.experience) || 5}+ years experience
              </p>
              <p>
                <GraduationCap size={15} /> Board Certified {doctor.title || doctor.specialty}
              </p>
              {scheduleSummary.daysLabel || scheduleSummary.hoursRangeLabel ? (
                <p>
                  <Calendar size={15} />{' '}
                  {[scheduleSummary.daysLabel, scheduleSummary.hoursRangeLabel]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              ) : null}
            </div>

            <div className="docdash-sidebar-nav">
              <button
                type="button"
                className={activeTab === 'appointments' ? 'is-active' : ''}
                onClick={() => {
                  setActiveTab('appointments');
                  setStatusMsg(null);
                }}
              >
                <ClipboardList size={16} />
                <span>Appointments &amp; Prescriptions</span>
              </button>
              <button
                type="button"
                className={activeTab === 'schedule' ? 'is-active' : ''}
                onClick={() => {
                  setActiveTab('schedule');
                  setStatusMsg(null);
                }}
              >
                <CalendarClock size={16} />
                <span>Schedule &amp; Fees</span>
              </button>
              <button
                type="button"
                className={activeTab === 'profile' ? 'is-active' : ''}
                onClick={() => {
                  setActiveTab('profile');
                  setStatusMsg(null);
                }}
              >
                <UserPen size={16} />
                <span>Edit Profile Details</span>
              </button>
            </div>
          </aside>

          <section className="docdash-card">
            {statusMsg ? (
              <p
                className={`docdash-alert ${
                  statusMsg.type === 'error' ? 'is-error' : 'is-info'
                }`}
              >
                {statusMsg.text}
              </p>
            ) : null}

            {activeTab === 'appointments' ? (
              <div>
                <div className="docdash-section-head">
                  <h2>Patient Appointments &amp; Prescriptions</h2>
                  <p>
                    Review patient visits, update visit statuses, and send prescriptions directly to
                    the patient&apos;s medical records.
                  </p>
                </div>

                {selectedApt ? (
                  <form className="docdash-rx-box" onSubmit={handleSendPrescription}>
                    <div className="docdash-rx-header">
                      <div>
                        <h3>
                          <FilePlus2 size={17} /> Send Prescription &amp; Visit Summary
                        </h3>
                        <p>
                          Patient: <strong>{selectedApt.patientName || 'Patient'}</strong> •{' '}
                          {selectedApt.dayLabel || selectedApt.dateISO} at{' '}
                          {selectedApt.timeSlot || selectedApt.time}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="docdash-ghost-btn"
                        onClick={() => setSelectedApt(null)}
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="docdash-field">
                      <label>Diagnosis / Condition</label>
                      <input
                        type="text"
                        value={rxDiagnosis}
                        onChange={(e) => setRxDiagnosis(e.target.value)}
                        placeholder="e.g. Acute Dermatitis / Seasonal Allergy"
                      />
                    </div>

                    <div className="docdash-field">
                      <label>Prescribed Medications &amp; Dosage</label>
                      <textarea
                        rows={3}
                        value={rxMedications}
                        onChange={(e) => setRxMedications(e.target.value)}
                        placeholder="e.g. 1) Cetirizine 10mg - once daily for 7 days&#10;2) Hydrocortisone cream 1% - twice daily"
                      />
                    </div>

                    <div className="docdash-field">
                      <label>Medical Advice &amp; Follow-up Notes</label>
                      <textarea
                        rows={2}
                        value={rxNotes}
                        onChange={(e) => setRxNotes(e.target.value)}
                        placeholder="e.g. Avoid direct sun exposure and follow up in 2 weeks."
                      />
                    </div>

                    <button type="submit" className="docdash-primary-btn" disabled={submitting}>
                      {submitting ? 'Sending...' : 'Send Prescription & Complete Visit'}
                    </button>
                  </form>
                ) : null}

                {appointmentsLoading ? (
                  <p className="docdash-empty">Loading appointments...</p>
                ) : appointmentsList.length === 0 ? (
                  <div className="docdash-empty-box">
                    <p>No patient appointments booked yet.</p>
                  </div>
                ) : (
                  <div className="docdash-apt-list">
                    {appointmentsList.map((apt) => {
                      const st = (apt.status || 'upcoming').toLowerCase();
                      return (
                        <div key={apt.id} className="docdash-apt-item">
                          <div className="docdash-apt-info">
                            <div className="docdash-apt-top">
                              <strong>{apt.patientName || 'Patient'}</strong>
                              <span className={`docdash-status-pill is-${st}`}>{st}</span>
                            </div>
                            <p className="docdash-apt-date">
                              {apt.dayLabel || apt.dateISO} • {apt.timeSlot || apt.time}
                            </p>
                            {apt.notes ? (
                              <p className="docdash-apt-notes">
                                <strong>Record / Notes:</strong> {apt.notes}
                              </p>
                            ) : null}
                          </div>

                          <div className="docdash-apt-actions">
                            <button
                              type="button"
                              className="docdash-rx-btn"
                              onClick={() => openPrescriptionComposer(apt)}
                              disabled={submitting}
                            >
                              <FilePlus2 size={14} />
                              <span>Write Prescription</span>
                            </button>

                            {st !== 'completed' ? (
                              <button
                                type="button"
                                className="docdash-secondary-btn"
                                onClick={() => handleQuickStatusChange(apt.id, 'completed')}
                                disabled={submitting}
                              >
                                Complete
                              </button>
                            ) : null}

                            {st !== 'cancelled' && st !== 'completed' ? (
                              <button
                                type="button"
                                className="docdash-danger-btn"
                                onClick={() => handleQuickStatusChange(apt.id, 'cancelled')}
                                disabled={submitting}
                              >
                                Cancel
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {activeTab === 'schedule' ? (
              <div>
                <div className="docdash-section-head">
                  <h2>Schedule &amp; Consultation Settings</h2>
                  <p>Set your active clinic days, shift hours, slot duration, and consultation fee.</p>
                </div>

                <div className="docdash-field">
                  <label>Working Days</label>
                  <div className="docdash-days-group">
                    {DAYS.map((day) => {
                      const active = workingDaysList.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          className={`docdash-day-chip ${active ? 'is-selected' : ''}`}
                          onClick={() => toggleDay(day)}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="docdash-form-grid">
                  <div className="docdash-field">
                    <label>Working Hours</label>
                    <input
                      type="text"
                      value={workingHours}
                      onChange={(e) => setWorkingHours(e.target.value)}
                      placeholder="09:00 AM - 05:00 PM"
                    />
                  </div>

                  <div className="docdash-field">
                    <label>Consultation Duration (minutes)</label>
                    <input
                      type="number"
                      min={15}
                      max={120}
                      value={consultationDuration}
                      onChange={(e) => setConsultationDuration(e.target.value)}
                    />
                  </div>

                  <div className="docdash-field">
                    <label>Consultation Fee (EGP)</label>
                    <input
                      type="number"
                      min={0}
                      value={consultationFee}
                      onChange={(e) => setConsultationFee(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="docdash-primary-btn"
                  onClick={handleSaveSchedule}
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : 'Save Schedule Settings'}
                </button>
              </div>
            ) : null}

            {activeTab === 'profile' ? (
              <form onSubmit={handleSaveProfileDetails}>
                <div className="docdash-section-head">
                  <h2>Edit Profile Details</h2>
                  <p>Update how patients see your profile, expertise, and bio on DocFinder.</p>
                </div>

                <div className="docdash-photo-row">
                  <DoctorAvatar
                    doctor={{ ...doctor, image: editImage, name: editName || doctor.name }}
                    className="docdash-edit-avatar"
                  />
                  <div>
                    <label className="docdash-upload-btn" htmlFor="docDashAvatarInput">
                      Change Profile Photo
                    </label>
                    <input
                      id="docDashAvatarInput"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      hidden
                      onChange={handlePhotoChange}
                    />
                    <p className="docdash-hint">PNG, JPG, or WEBP recommended.</p>
                  </div>
                </div>

                <div className="docdash-form-grid">
                  <div className="docdash-field">
                    <label>Full Name</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Dr. Youssef Adel"
                    />
                  </div>

                  <div className="docdash-field">
                    <label>Professional Title</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="e.g. Consultant Dermatologist"
                    />
                  </div>

                  <div className="docdash-field">
                    <label>Specialty</label>
                    <input
                      type="text"
                      value={editSpecialty}
                      onChange={(e) => setEditSpecialty(e.target.value)}
                      placeholder="e.g. Dermatology"
                    />
                  </div>

                  <div className="docdash-field">
                    <label>Years of Experience</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={editExperience}
                      onChange={(e) => setEditExperience(e.target.value)}
                    />
                  </div>
                </div>

                <div className="docdash-field">
                  <label>Spoken Languages</label>
                  <div className="docdash-days-group">
                    {LANGUAGES.map((lang) => {
                      const active = editLanguages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          className={`docdash-day-chip ${active ? 'is-selected' : ''}`}
                          onClick={() => toggleLanguage(lang)}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="docdash-field">
                  <label>Services / Conditions Treated (comma separated)</label>
                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    placeholder="e.g. Acne, Eczema, Skin Care"
                  />
                </div>

                <div className="docdash-field">
                  <label>About &amp; Bio</label>
                  <textarea
                    rows={4}
                    maxLength={600}
                    value={editAbout}
                    onChange={(e) => setEditAbout(e.target.value)}
                    placeholder="Describe your experience and approach to patient care..."
                  />
                </div>

                <button type="submit" className="docdash-primary-btn" disabled={submitting}>
                  {submitting ? 'Saving Changes...' : 'Save Profile Changes'}
                </button>
              </form>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}