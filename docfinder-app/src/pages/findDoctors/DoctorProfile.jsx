import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  Stethoscope,
  MapPin,
  Briefcase,
  GraduationCap,
  Clock,
  Phone,
  Building2,
  UserRoundX,
  Lock,
  CircleCheck,
  Calendar,
} from 'lucide-react';
import BookingCalendar from '../../components/bookingCalendar/BookingCalendar';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { normalizeDoctor } from '../../services/catalogApi';
import { createAppointment, fetchMyAppointments } from '../../services/appointmentsApi';
import { API_BASE_URL } from '../../services/apiConfig';
import { fetchDoctorReviews, normalizeDoctorReview } from '../../services/doctorReviewsApi';
import { getSession, addBooking } from '../../services/docfinderAuth';
import { getAuthToken } from '../../utils/patientAuth';
import { BOOKINGS_ROUTE, rememberBookingConfirmation } from '../../utils/bookingFlow';
import { useCatalog } from '../../hooks/useCatalog';
import {
  formatDateToISO,
  getDoctorScheduleSummary,
  getDoctorUpcomingAvailability,
  useDoctorAvailability,
} from '../../hooks/useDoctorAvailability';
import './DoctorBr.css';
import './DoctorProfile.css';

function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (!(mins >= 1)) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

function formatEGP(amount) {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
}

function formatDayLabelFromEntry(entry) {
  if (!entry) return '';
  if (entry.isToday) return `Today (${entry.dateISO})`;
  return `${entry.weekday} (${entry.dateISO})`;
}

function resolveViewStartISO(next, todayISO) {
  if (!next || typeof next !== 'object') return null;

  const yearRaw = next.year ?? next.viewYear ?? next.selectedYear;
  const monthRaw = next.month ?? next.viewMonth ?? next.selectedMonth;

  if (yearRaw != null && monthRaw != null) {
    const yearNum = Number(yearRaw);
    let monthNum = Number(monthRaw);
    if (!Number.isNaN(yearNum) && !Number.isNaN(monthNum)) {
      if (monthNum >= 0 && monthNum <= 11 && typeof monthRaw !== 'string') {
        monthNum += 1;
      }
      if (monthNum >= 1 && monthNum <= 12) {
        const monthStart = `${yearNum}-${String(monthNum).padStart(2, '0')}-01`;
        const todayYM = todayISO.slice(0, 7);
        const targetYM = `${yearNum}-${String(monthNum).padStart(2, '0')}`;
        return targetYM === todayYM ? todayISO : monthStart;
      }
    }
  }

  if (typeof next.viewMonthISO === 'string' && /^\d{4}-\d{2}$/.test(next.viewMonthISO)) {
    const targetYM = next.viewMonthISO;
    return targetYM === todayISO.slice(0, 7) ? todayISO : `${targetYM}-01`;
  }

  if (typeof next.nextAvailableDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(next.nextAvailableDate)) {
    return next.nextAvailableDate >= todayISO ? next.nextAvailableDate : todayISO;
  }

  return null;
}

function appointmentsFromResponse(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.appointments)) return data.appointments;
  return [];
}

function appointmentDoctorId(appointment) {
  return appointment?.doctorId ?? appointment?.doctor_id ?? appointment?.doctor?.id;
}

export default function DoctorProfile() {
  const { id: routeId } = useParams();
  const [searchParams] = useSearchParams();
  const routeLocation = useLocation();
  const navigate = useNavigate();

  const { catalog, setCatalog, loading: catalogLoading } = useCatalog();
  const [doctor, setDoctor] = useState(null);
  const [isPendingApproval, setIsPendingApproval] = useState(false);

  const doctorIdRaw =
    routeId ??
    searchParams.get('id') ??
    routeLocation.state?.doctor?.id ??
    routeLocation.state?.doctor?._id;
  const effectiveRouteId = Number(doctorIdRaw) || 0;
  const doctorId = effectiveRouteId || Number(doctor?.id) || Number(doctor?._id) || 0;

  const [tab, setTab] = useState('overview');
  const [selection, setSelection] = useState({
    dateISO: null,
    dayLabel: null,
    time: null,
    nextAvailableDate: null,
    viewStartISO: null,
  });
  const [bookingMsg, setBookingMsg] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackNote, setFeedbackNote] = useState(null);

  const [earnings, setEarnings] = useState({ today: 0, upcoming: 0, completed: 0, total: 0 });
  const [appointmentsStats, setAppointmentsStats] = useState({
    today: 0,
    upcoming: 0,
    completed: 0,
    cancelled: 0,
  });
  const [consultationNotes, setConsultationNotes] = useState('');

  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  const [workingDays, setWorkingDays] = useState('');
  const [workingHours, setWorkingHours] = useState('');
  const [consultationDuration, setConsultationDuration] = useState(30);
  const [consultationFee, setConsultationFee] = useState(0);

  const [doctorReviews, setDoctorReviews] = useState([]);
  const [canReview, setCanReview] = useState(false);
  const [activeSession, setActiveSession] = useState(() => getSession());

  useEffect(() => {
    const syncSession = () => setActiveSession(getSession());
    window.addEventListener('storage', syncSession);
    window.addEventListener('docfinder_auth_change', syncSession);
    return () => {
      window.removeEventListener('storage', syncSession);
      window.removeEventListener('docfinder_auth_change', syncSession);
    };
  }, []);

  const session = getSession();
  const isDoctorSession = Boolean(session && (session.role || '').toLowerCase() === 'doctor');

  const {
    bookedTimes,
    availableTimes,
    isClosed,
    slotsLoading,
    resetAvailability,
    markSlotBooked,
  } = useDoctorAvailability(
    doctor ? Number(doctor.id) : 0,
    selection.dateISO,
    Boolean(doctor && !isPendingApproval && !isDoctorSession),
    doctor
  );

  const todayISO = useMemo(() => formatDateToISO(new Date()), []);

  const anchorDateISO = useMemo(() => {
    if (selection.viewStartISO) return selection.viewStartISO;
    if (selection.dateISO && selection.dateISO >= todayISO) return selection.dateISO;
    if (selection.nextAvailableDate && selection.nextAvailableDate >= todayISO) {
      return selection.nextAvailableDate;
    }
    return todayISO;
  }, [selection.viewStartISO, selection.dateISO, selection.nextAvailableDate, todayISO]);

  const upcomingSchedule = useMemo(() => {
    if (!doctor || isPendingApproval) return null;
    return getDoctorUpcomingAvailability(doctor, anchorDateISO, {}, 21);
  }, [doctor, isPendingApproval, anchorDateISO]);

  const scheduleSummary = useMemo(() => {
    if (!doctor) return { daysLabel: '', hoursRangeLabel: '' };
    const baseSummary = getDoctorScheduleSummary(doctor, upcomingSchedule);
    const activeDays =
      workingDays.trim() ||
      baseSummary.daysLabel ||
      (Array.isArray(doctor.workingDays) ? doctor.workingDays.join(', ') : doctor.workingDays || '');
    const activeHours =
      workingHours.trim() ||
      baseSummary.hoursRangeLabel ||
      doctor.workingHours ||
      doctor.hours ||
      '';
    return {
      daysLabel: activeDays,
      hoursRangeLabel: activeHours,
    };
  }, [doctor, upcomingSchedule, workingDays, workingHours]);

  const previewDayEntries = useMemo(() => {
    const baseEntries = Array.isArray(upcomingSchedule?.dayEntries)
      ? upcomingSchedule.dayEntries
      : [];

    const activeYM = anchorDateISO ? anchorDateISO.slice(0, 7) : '';
    const monthScopedEntries = activeYM
      ? baseEntries.filter((entry) => entry.dateISO.startsWith(activeYM))
      : baseEntries;

    const effectiveList = monthScopedEntries.length > 0 ? monthScopedEntries : baseEntries;

    if (
      selection.dateISO &&
      Array.isArray(availableTimes) &&
      (!activeYM || selection.dateISO.startsWith(activeYM))
    ) {
      const weekday = new Date(`${selection.dateISO}T00:00:00`).toLocaleDateString('en-US', {
        weekday: 'long',
      });
      const selectedDaySlots = !isClosed ? availableTimes : [];
      const existingIdx = effectiveList.findIndex((item) => item.dateISO === selection.dateISO);
      const selectedEntry = {
        dateISO: selection.dateISO,
        weekday,
        isToday: selection.dateISO === todayISO,
        slots: selectedDaySlots,
      };

      if (existingIdx >= 0) {
        const updated = [...effectiveList];
        updated[existingIdx] = selectedEntry;
        return updated.slice(0, 3);
      }

      return [selectedEntry, ...effectiveList].slice(0, 3);
    }

    return effectiveList.slice(0, 3);
  }, [upcomingSchedule, anchorDateISO, selection.dateISO, availableTimes, isClosed, todayISO]);

  const refreshDoctorData = useCallback(
    async (targetDoctor) => {
      const activeDoc = targetDoctor || doctor;
      if (!activeDoc) return;

      if (!getAuthToken()) return;

      const currentSession = getSession();
      const userRole = currentSession ? (currentSession.role || '').toLowerCase() : '';
      let appointments;

      try {
        const data = await fetchMyAppointments();
        const rawList = appointmentsFromResponse(data);
        appointments =
          userRole === 'doctor'
            ? rawList
            : rawList.filter(
                (a) => Number(appointmentDoctorId(a)) === Number(activeDoc.id)
              );
      } catch {
        appointments = [];
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const price = Number(activeDoc.price || activeDoc.consultationFee || 0) || 0;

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
    },
    [doctor]
  );

  useEffect(() => {
    if (catalogLoading) return;

    const doctorsList = Array.isArray(catalog?.doctors) ? catalog.doctors : [];
    const found =
      doctorsList.find(
        (d) => Number(d.id) === effectiveRouteId || String(d._id) === String(doctorIdRaw)
      ) || null;

    queueMicrotask(() => {
      setDoctor(found);
      setIsPendingApproval(Boolean(found && found.approved === false));
    });

    if (found) {
      queueMicrotask(() => {
        setWorkingDays(
          Array.isArray(found.workingDays)
            ? found.workingDays.join(', ')
            : found.workingDays ||
                (found.schedule && Array.isArray(found.schedule.workingDays)
                  ? found.schedule.workingDays.join(', ')
                  : '')
        );
        setWorkingHours(
          found.workingHours ||
            found.hours ||
            (found.schedule && found.schedule.startTime && found.schedule.endTime
              ? `${found.schedule.startTime} - ${found.schedule.endTime}`
              : '')
        );
        setConsultationDuration(
          Number(
            found.consultationDuration || found.schedule?.consultationDuration || found.duration
          ) || 30
        );
        setConsultationFee(Number(found.consultationFee || found.price) || 0);
        refreshDoctorData(found);
      });
    }
  }, [effectiveRouteId, doctorIdRaw, catalogLoading, catalog?.doctors, refreshDoctorData]);

  useEffect(() => {
    if (doctor?.name) {
      document.title = `${doctor.name} - DocFinder`;
    }
  }, [doctor]);

  useEffect(() => {
    if (!doctor) {
      queueMicrotask(() => {
        setDoctorReviews([]);
        setCanReview(false);
      });
      return undefined;
    }

    let active = true;

    fetchDoctorReviews(doctor.id)
      .then((reviews) => {
        if (active) setDoctorReviews(reviews);
      })
      .catch(() => {
        if (active) setDoctorReviews([]);
      });

    return () => {
      active = false;
    };
  }, [doctor]);

  useEffect(() => {
    if (!doctor) {
      queueMicrotask(() => setCanReview(false));
      return undefined;
    }

    const user = activeSession;
    if (!user) {
      queueMicrotask(() => setCanReview(false));
      return undefined;
    }

    const userRole = (user.role || '').toLowerCase();
    if (userRole !== 'patient') {
      queueMicrotask(() => setCanReview(false));
      return undefined;
    }

    const token = getAuthToken();
    if (!token) {
      queueMicrotask(() => setCanReview(false));
      return undefined;
    }

    let active = true;

    fetchMyAppointments()
      .then((data) => {
        if (!active) return;
        const appointments = appointmentsFromResponse(data);
        const hasCompleted = appointments.some(
          (apt) =>
            String(appointmentDoctorId(apt)) === String(doctor.id) &&
            (apt.status || '').toLowerCase() === 'completed'
        );
        setCanReview(hasCompleted);
      })
      .catch(() => {
        if (active) setCanReview(false);
      });

    return () => {
      active = false;
    };
  }, [doctor, activeSession]);

  const onCalendarSelect = useCallback(
    (next) => {
      const nextViewStart = resolveViewStartISO(next, todayISO);
      setSelection((prev) => {
        if (next.dateISO && next.dateISO !== prev.dateISO) {
          resetAvailability();
        }
        return {
          ...prev,
          ...next,
          viewStartISO: nextViewStart ?? (next.dateISO ? next.dateISO : prev.viewStartISO),
        };
      });
      setBookingMsg(null);
    },
    [resetAvailability, todayISO]
  );

  const handleQuickSlotPick = useCallback(
    (dayEntry, slotTime) => {
      if (!dayEntry || !slotTime) return;
      const label = formatDayLabelFromEntry(dayEntry);
      setSelection((prev) => {
        if (dayEntry.dateISO !== prev.dateISO) {
          resetAvailability();
        }
        return {
          ...prev,
          dateISO: dayEntry.dateISO,
          dayLabel: label,
          time: slotTime,
          nextAvailableDate: dayEntry.dateISO,
          viewStartISO: dayEntry.dateISO,
        };
      });
      setBookingMsg({
        text: `Selected ${label} at ${slotTime}. Click Confirm Booking to reserve.`,
        type: 'info',
      });
    },
    [resetAvailability]
  );

  if (catalogLoading && !doctor) {
    return (
      <main className="docprofile-page">
        <div className="docprofile-container">
          <Link to="/doctors" className="docprofile-back">
            <ArrowLeft size={14} /> Back to search
          </Link>
          <div className="docprofile-header-card">
            <p>Loading doctor profile...</p>
          </div>
        </div>
      </main>
    );
  }

  if (!doctor) {
    return (
      <main className="docprofile-page">
        <div className="docprofile-container">
          <Link to="/doctors" className="docprofile-back">
            <ArrowLeft size={14} /> Back to search
          </Link>
          <div className="docprofile-header-card">
            <div className="docprofile-info-main">
              <UserRoundX size={32} />
              <div className="docprofile-main-text">
                <h1>Doctor not found</h1>
                <p>The doctor profile you requested is unavailable or has been removed.</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const safeName = doctor.name || 'Doctor';
  const safeTitle = doctor.title || '';
  const safeSpecialty = doctor.specialty || 'Specialist';
  const safeClinic = doctor.clinic || 'Clinic';
  const safeCity = doctor.city || 'Cairo';
  const safeExperience = Number(doctor.experience) || 5;
  const safeFee = Number(consultationFee) || Number(doctor.price || doctor.consultationFee) || 0;

  const firstNameToken = safeName.split(/\s+/)[0] || 'Dr.';
  const secondNameToken = safeName.split(/\s+/)[1] || 'Dr.';
  const shortDoctorName = firstNameToken === 'Dr.' ? secondNameToken : safeName;

  const aboutText = doctor.about
    ? doctor.about
    : `${safeName} is a trusted ${String(safeTitle || safeSpecialty).toLowerCase()} at ${safeClinic} with over ${safeExperience} years of experience in ${String(safeSpecialty).toLowerCase()} care. Patients choose ${shortDoctorName} for clear explanations, accurate diagnosis and a treatment plan that fits each case.`;

  const clinicsList = Array.isArray(catalog?.clinics) ? catalog.clinics : [];
  const linkedClinics = clinicsList.filter((c) => {
    const matchesId = doctor.clinicId != null && String(c.id) === String(doctor.clinicId);
    const matchesName =
      Boolean(doctor.clinic) &&
      Boolean(c.name) &&
      c.name.trim().toLowerCase() === doctor.clinic.trim().toLowerCase();
    return matchesId || matchesName;
  });

  const fallbackMapHref = doctor.mapUrl
    ? doctor.mapUrl
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${safeClinic}, ${safeCity}, Egypt`
      )}`;

  const addLocalBooking = (current) => {
    const record = addBooking({
      userEmail: current.email,
      doctorId: doctor.id,
      doctorName: safeName,
      specialty: safeSpecialty,
      title: safeTitle,
      clinic: safeClinic,
      image: doctor.image || '',
      gender: doctor.gender || '',
      price: Number(consultationFee) || safeFee,
      duration: Number(consultationDuration) || doctor.duration || 30,
      dateISO: selection.dateISO,
      dayLabel: selection.dayLabel,
      time: selection.time,
    });

    rememberBookingConfirmation(record);

    try {
      sessionStorage.removeItem('docfinder_pending_booking');
    } catch {
      navigate(BOOKINGS_ROUTE);
      return;
    }

    navigate(BOOKINGS_ROUTE);
  };

  const onBook = async () => {
    const sel = selection;

    if (submitting) return;

    if (isPendingApproval) {
      setBookingMsg({
        text: 'This profile is pending admin approval and cannot accept bookings yet.',
        type: 'error',
      });
      return;
    }

    if (!sel.dateISO || !sel.time) {
      setBookingMsg({ text: 'Please choose a day and a time first.', type: 'error' });
      return;
    }

    const current = getSession();

    if (!current) {
      try {
        sessionStorage.setItem(
          'docfinder_pending_booking',
          JSON.stringify({
            doctorId: doctor.id,
            dateISO: sel.dateISO,
            time: sel.time,
          })
        );
      } catch {
        navigate(`/login?next=${encodeURIComponent(`/doctors/${doctorId}`)}`);
        return;
      }
      navigate(`/login?next=${encodeURIComponent(`/doctors/${doctorId}`)}`);
      return;
    }

    const role = (current.role || '').toLowerCase();
    if (role !== 'patient' && role !== 'doctor') {
      setBookingMsg({
        text: 'Only patient or doctor accounts can book appointments.',
        type: 'error',
      });
      return;
    }

    const token = getAuthToken();
    if (!token) {
      addLocalBooking(current);
      return;
    }

    setSubmitting(true);
    setBookingMsg(null);
    try {
      const created = await createAppointment({
        doctorId: doctor.id,
        date: sel.dateISO,
        timeSlot: sel.time,
      });

      rememberBookingConfirmation(created);

      try {
        sessionStorage.removeItem('docfinder_pending_booking');
      } catch {
        navigate(BOOKINGS_ROUTE);
        return;
      }

      navigate(BOOKINGS_ROUTE);
    } catch (err) {
      if (err && err.status === 409) {
        setBookingMsg({
          text: 'That time slot was just booked. Please choose another time.',
          type: 'error',
        });
        markSlotBooked(sel.time);
        setSelection((prev) => ({ ...prev, time: null }));
      } else if (err && err.status === 401) {
        setBookingMsg({
          text: 'Your session expired. Please sign in again to book.',
          type: 'error',
        });
      } else if (err && err.isNetworkError) {
        addLocalBooking(current);
      } else {
        setBookingMsg({
          text: (err && err.message) || 'Could not confirm the booking. Please try again.',
          type: 'error',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmitFeedback = async () => {
    const current = getSession();

    if (!current || (current.role || '').toLowerCase() !== 'patient') {
      setFeedbackNote({
        text: current
          ? 'Only patient accounts can leave feedback.'
          : 'Please sign in as a patient to leave feedback.',
        error: true,
      });
      return;
    }

    if (!canReview) {
      setFeedbackNote({
        text: 'You can only leave a review after a completed appointment with this doctor.',
        error: true,
      });
      return;
    }

    if (!feedbackRating) {
      setFeedbackNote({ text: 'Please choose a star rating first.', error: true });
      return;
    }

    const text = feedbackText.trim().replace(/\s+/g, ' ');

    if (text.length < 5) {
      setFeedbackNote({ text: 'Please write a few words about your visit.', error: true });
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setFeedbackNote({ text: 'Could not authenticate. Please sign in again.', error: true });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users/me`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          doctorId: doctor.id,
          doctorName: safeName,
          rating: feedbackRating,
          text,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit feedback');
      }

      const savedReview = normalizeDoctorReview({
        ...(data.review || {}),
        doctorId: doctor.id,
        patientName: current.name || 'Patient',
        patientAvatar: current.avatar || '',
      });

      setDoctorReviews((prev) => [savedReview, ...prev]);

      setFeedbackText('');
      setFeedbackRating(0);
      setSubmitting(false);
      setFeedbackNote({
        text: 'Thank you! Your feedback was added to the reviews.',
        error: false,
      });
    } catch (err) {
      setSubmitting(false);
      setFeedbackNote({
        text: (err && err.message) || 'Could not save your feedback. Try again.',
        error: true,
      });
    }
  };

  const handleStatusUpdateClick = async () => {
    if (!isDoctorSession || !selectedAppointmentId) return;
    if (!selectedStatus) {
      setBookingMsg({ text: 'Please select a status before updating.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const apiRes = await fetch(`${API_BASE_URL}/appointments/${selectedAppointmentId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: selectedStatus }),
      });

      if (!apiRes.ok) {
        const errData = await apiRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update appointment status');
      }

      await refreshDoctorData(doctor);
      setBookingMsg({ text: `Status updated to ${selectedStatus}.`, type: 'info' });
    } catch (err) {
      setBookingMsg({
        text: (err && err.message) || 'Failed to update appointment status.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleNotesSaveClick = async () => {
    if (!isDoctorSession || !selectedAppointmentId) return;
    const cleanNotes = consultationNotes.trim();
    if (!cleanNotes) {
      setBookingMsg({ text: 'Please enter consultation notes before saving.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const apiRes = await fetch(`${API_BASE_URL}/appointments/${selectedAppointmentId}/notes`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ notes: cleanNotes }),
      });

      if (!apiRes.ok) {
        const errData = await apiRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save notes');
      }

      await refreshDoctorData(doctor);
      setConsultationNotes('');
      setBookingMsg({ text: 'Consultation notes saved.', type: 'info' });
    } catch (err) {
      setBookingMsg({
        text: (err && err.message) || 'Failed to save notes.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!doctor || submitting) return;

    const nextDaysList = workingDays
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const nextDuration = Math.min(120, Math.max(15, Number(consultationDuration) || 30));
    const nextFee = Math.max(0, Number(consultationFee) || 0);
    const nextHours = workingHours.trim();

    if (!nextDaysList.length) {
      setBookingMsg({ text: 'Add at least one working day before saving.', type: 'error' });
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
          workingDays: nextDaysList,
          workingHours: nextHours,
          consultationDuration: nextDuration,
          consultationFee: nextFee,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update profile settings');
      }

      const data = await response.json().catch(() => ({}));
      const updatedDoctor = data?.doctor
        ? normalizeDoctor(data.doctor)
        : normalizeDoctor({
            ...doctor,
            workingDays: nextDaysList,
            workingHours: nextHours,
            hours: nextHours,
            consultationDuration: nextDuration,
            duration: nextDuration,
            consultationFee: nextFee,
            price: nextFee,
          });

      setDoctor(updatedDoctor);
      setWorkingDays(
        Array.isArray(updatedDoctor.workingDays)
          ? updatedDoctor.workingDays.join(', ')
          : updatedDoctor.workingDays || nextDaysList.join(', ')
      );
      setWorkingHours(updatedDoctor.workingHours || updatedDoctor.hours || nextHours);
      setConsultationDuration(
        Number(updatedDoctor.consultationDuration || updatedDoctor.duration) || nextDuration
      );
      setConsultationFee(Number(updatedDoctor.consultationFee || updatedDoctor.price) || nextFee);

      setCatalog((prev) => ({
        ...prev,
        doctors: Array.isArray(prev?.doctors)
          ? prev.doctors.map((d) =>
              Number(d.id) === Number(doctor.id) ? updatedDoctor : d
            )
          : [updatedDoctor],
      }));

      setBookingMsg({ text: 'Profile and schedule settings updated.', type: 'info' });
    } catch (err) {
      setBookingMsg({
        text: (err && err.message) || 'Failed to update profile settings.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="docprofile-page">
      <div className="docprofile-container">
        <Link to="/doctors" className="docprofile-back">
          <ArrowLeft size={14} /> Back to search
        </Link>

        {isPendingApproval ? (
          <div className="docprofile-pending-banner">
            <Clock size={16} />
            <span>
              Pending Admin Approval: Your profile is under review and will appear in patient search
              and booking once approved.
            </span>
          </div>
        ) : null}

        {isDoctorSession ? (
          <div className="docprofile-earnings-summary">
            <div className="docprofile-summary-grid">
              <div className="docprofile-summary-item">
                <div className="docprofile-summary-label">Today</div>
                <div className="docprofile-summary-value">
                  <span>{appointmentsStats.today} Appointments</span>
                  <span className="docprofile-egp">{formatEGP(earnings.today)}</span>
                </div>
              </div>
              <div className="docprofile-summary-item">
                <div className="docprofile-summary-label">Upcoming</div>
                <div className="docprofile-summary-value">
                  <span>{appointmentsStats.upcoming} Appointments</span>
                  <span className="docprofile-egp">{formatEGP(earnings.upcoming)}</span>
                </div>
              </div>
              <div className="docprofile-summary-item">
                <div className="docprofile-summary-label">Completed</div>
                <div className="docprofile-summary-value">
                  <span>{appointmentsStats.completed} Visits</span>
                  <span className="docprofile-egp">{formatEGP(earnings.completed)}</span>
                </div>
              </div>
              <div className="docprofile-summary-item">
                <div className="docprofile-summary-label">Cancelled</div>
                <div className="docprofile-summary-value">
                  <span>{appointmentsStats.cancelled} Cancelled</span>
                </div>
              </div>
              <div className="docprofile-summary-item total">
                <div className="docprofile-summary-label">Total Earned EGP</div>
                <div className="docprofile-summary-value">
                  <span>{formatEGP(earnings.total)}</span>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="docprofile-header-card">
          <div className="docprofile-info-main">
            <DoctorAvatar doctor={doctor} className="docprofile-img" rounded={false} />
            <div className="docprofile-main-text">
              {isPendingApproval ? (
                <span className="docprofile-pending">
                  <Clock size={13} /> Pending Approval
                </span>
              ) : (
                <span className="docprofile-verified">
                  <CircleCheck size={13} /> Verified
                </span>
              )}
              <h1>
                {safeName}{' '}
                <span className="docprofile-rating">
                  <Star size={14} fill="currentColor" /> {doctor.rating || 0}{' '}
                  <small>({Number(doctor.reviews) || 0} reviews)</small>
                </span>
              </h1>
              <p className="docprofile-specialty">
                <Stethoscope size={14} /> {safeTitle ? `${safeTitle} • ` : ''}
                {safeSpecialty}
              </p>
              <p className="docprofile-location">
                <MapPin size={14} /> {safeClinic}, {safeCity}
              </p>
              <p className="docprofile-exp">
                <Briefcase size={14} /> {safeExperience}+ years experience
              </p>
              <p className="docprofile-degree">
                <GraduationCap size={14} /> Board Certified {safeTitle || safeSpecialty}
              </p>
              {scheduleSummary.daysLabel || scheduleSummary.hoursRangeLabel ? (
                <p className="docprofile-schedule-line">
                  <Calendar size={14} />{' '}
                  {[scheduleSummary.daysLabel, scheduleSummary.hoursRangeLabel]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              ) : null}
            </div>
          </div>

          <div className="docprofile-clinic-sidebar">
            <h3>Clinic Information</h3>
            {linkedClinics.length > 0 ? (
              linkedClinics.map((c) => {
                const cCity = c.city || safeCity;
                const dispLocation = c.area ? `${c.area}, ${cCity}` : cCity;
                const cMapHref = c.mapUrl
                  ? c.mapUrl
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${dispLocation}, Egypt`
                    )}`;
                return (
                  <div key={c.id} className="docprofile-clinic-item">
                    <h4>
                      <Building2 size={14} /> {c.name}
                    </h4>
                    <p>{dispLocation}, Egypt</p>
                    {c.image ? (
                      <img src={c.image} alt={c.name} className="docprofile-clinic-img" />
                    ) : null}
                    {c.phone ? (
                      <p>
                        <Phone size={13} /> {c.phone}
                      </p>
                    ) : null}
                    {c.hours ? (
                      <p>
                        <Clock size={13} /> {c.hours}
                      </p>
                    ) : null}
                    <a
                      href={cMapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="docprofile-map-link"
                    >
                      View on map
                    </a>
                  </div>
                );
              })
            ) : (
              <div className="docprofile-clinic-item">
                <h4>
                  <Building2 size={14} /> {safeClinic}
                </h4>
                <p>{safeCity}, Egypt</p>
                {doctor.image ? (
                  <img src={doctor.image} alt={safeClinic} className="docprofile-clinic-img" />
                ) : null}
                {doctor.phone ? (
                  <p>
                    <Phone size={13} /> {doctor.phone}
                  </p>
                ) : null}
                {doctor.hours ? (
                  <p>
                    <Clock size={13} /> {doctor.hours}
                  </p>
                ) : null}
                <a
                  href={fallbackMapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="docprofile-map-link"
                >
                  View on map
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="docprofile-tabs-nav">
          <button
            className={`docprofile-tab-btn ${tab === 'overview' ? 'active' : ''}`}
            type="button"
            onClick={() => setTab('overview')}
          >
            Overview
          </button>
          <button
            className={`docprofile-tab-btn ${tab === 'reviews' ? 'active' : ''}`}
            type="button"
            onClick={() => setTab('reviews')}
          >
            Reviews
          </button>
        </div>

        <div className="docprofile-grid-content">
          <div className="docprofile-dynamic-area">
            {tab === 'overview' ? (
              <div className="tab-pane active-pane">
                <div className="docprofile-about-box">
                  <h2>About {safeName}</h2>
                  <p>{aboutText}</p>

                  {!isPendingApproval ? (
                    <div className="docprofile-schedule-box">
                      <h3>Available Appointments</h3>
                      {previewDayEntries.length > 0 ? (
                        <div className="docprofile-schedule-days">
                          {previewDayEntries.map((dayEntry) => (
                            <div key={dayEntry.dateISO} className="docprofile-schedule-day-row">
                              <div className="docprofile-schedule-day-label">
                                <Calendar size={14} />
                                <span>{formatDayLabelFromEntry(dayEntry)}</span>
                              </div>
                              <div className="docprofile-schedule-slots">
                                {dayEntry.slots.length > 0 ? (
                                  dayEntry.slots.slice(0, 5).map((slotTime) => {
                                    const isPicked =
                                      selection.dateISO === dayEntry.dateISO &&
                                      selection.time === slotTime;
                                    return (
                                      <button
                                        key={`${dayEntry.dateISO}-${slotTime}`}
                                        type="button"
                                        className={`docprofile-slot-chip ${isPicked ? 'is-selected' : ''}`}
                                        onClick={() => handleQuickSlotPick(dayEntry, slotTime)}
                                      >
                                        {slotTime}
                                      </button>
                                    );
                                  })
                                ) : (
                                  <span className="docprofile-no-slots">
                                    No open time slots on this day
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="docprofile-no-slots">
                          No open time slots found for the upcoming days.
                        </p>
                      )}
                    </div>
                  ) : null}

                  <h3>Languages</h3>
                  <div className="docprofile-langs">
                    {Array.isArray(doctor.languages) && doctor.languages.length > 0 ? (
                      doctor.languages.map((l) => <span key={l}>{l}</span>)
                    ) : (
                      <span>Not specified</span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="tab-pane active-pane">
                <div className="docprofile-reviews-wrapper">
                  <div className="docprofile-reviews-list">
                    <h2>Reviews &amp; Feedback ({Number(doctor.reviews) || 0} reviews)</h2>
                    {doctorReviews.map((r, idx) => (
                      <div className="docprofile-review-item" key={r.id || idx.toString()}>
                        <div className="rev-user-info">
                          {r.avatar ? (
                            <img src={r.avatar} alt={r.name || 'Patient'} />
                          ) : (
                            <span className="rev-initial">
                              {(r.name || 'P').trim().charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <h4>
                              {r.name || 'Patient'}{' '}
                              <span className="rev-patient-tag">Patient</span>
                            </h4>
                            <small>{timeAgo(r.dateISO)}</small>
                          </div>
                        </div>
                        <div className="rev-stars">
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star
                              key={i}
                              size={14}
                              fill={i < (Number(r.rating) || 0) ? 'currentColor' : 'none'}
                            />
                          ))}
                        </div>
                        <p>{r.text}</p>
                      </div>
                    ))}
                    {doctorReviews.length === 0 && !canReview ? (
                      <p className="docprofile-no-reviews">
                        Be the first patient to leave feedback.
                      </p>
                    ) : null}
                  </div>

                  {!isDoctorSession ? (
                    <div className="docprofile-feedback-box">
                      <h3>Write your feedback</h3>
                      <div className="feedback-stars-input" onMouseLeave={() => setHoverRating(0)}>
                        {Array.from({ length: 5 }, (_, i) => (
                          <button
                            type="button"
                            key={i}
                            className="feedback-star-btn"
                            aria-label={`Rate ${i + 1} stars`}
                            onMouseEnter={() => setHoverRating(i + 1)}
                            onClick={() => setFeedbackRating(i + 1)}
                          >
                            <Star
                              size={18}
                              fill={(hoverRating || feedbackRating) > i ? 'currentColor' : 'none'}
                            />
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows="4"
                        maxLength={500}
                        placeholder={`Share your experience with ${safeName}...`}
                        value={feedbackText}
                        onChange={(e) => setFeedbackText(e.target.value)}
                      />
                      <div className="char-count">{feedbackText.length}/500</div>
                      <button
                        className="submit-feedback-btn"
                        type="button"
                        onClick={onSubmitFeedback}
                        disabled={submitting}
                      >
                        Submit Feedback
                      </button>
                      {feedbackNote ? (
                        <p
                          className={`feedback-lock-note ${
                            feedbackNote.error ? 'is-error' : 'is-success'
                          }`}
                        >
                          {canReview ? null : <Lock size={11} />} {feedbackNote.text}
                        </p>
                      ) : canReview ? null : (
                        <p className="feedback-lock-note">
                          <Lock size={11} /> Sign in as a patient to leave feedback.
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </div>

          {!isDoctorSession ? (
            <aside className="docprofile-booking-card">
              <h3>Book Appointment</h3>
              <p className="docprofile-fee">
                Consultation Fee: <strong>{formatEGP(safeFee)}</strong>
              </p>
              <BookingCalendar
                doctor={doctor}
                selection={selection}
                onSelect={onCalendarSelect}
                bookedTimes={bookedTimes}
                availableTimes={availableTimes}
                isClosed={isClosed}
                slotsLoading={slotsLoading}
              />
              {bookingMsg ? (
                <p
                  className={`docprofile-booking-msg ${
                    bookingMsg.type === 'error' ? 'is-error' : 'is-info'
                  }`}
                >
                  {bookingMsg.text}
                </p>
              ) : null}
              <button
                type="button"
                className="docprofile-book-btn"
                onClick={onBook}
                disabled={submitting || isPendingApproval}
              >
                {submitting ? 'Booking...' : 'Confirm Booking'}
              </button>
            </aside>
          ) : null}
        </div>

        {isDoctorSession ? (
          <div className="docprofile-profile-settings">
            <h3>Profile &amp; Working Schedule</h3>
            {bookingMsg ? (
              <p
                className={`docprofile-booking-msg ${
                  bookingMsg.type === 'error' ? 'is-error' : 'is-info'
                }`}
              >
                {bookingMsg.text}
              </p>
            ) : null}
            <div className="docprofile-settings-grid">
              <div className="docprofile-settings-field">
                <label>Working Days</label>
                <input
                  type="text"
                  value={workingDays}
                  onChange={(e) => setWorkingDays(e.target.value)}
                  placeholder={scheduleSummary.daysLabel || 'Sun, Mon, Tue, Wed, Thu'}
                />
              </div>
              <div className="docprofile-settings-field">
                <label>Working Hours</label>
                <input
                  type="text"
                  value={workingHours}
                  onChange={(e) => setWorkingHours(e.target.value)}
                  placeholder={scheduleSummary.hoursRangeLabel || '09:00 AM - 05:00 PM'}
                />
              </div>
              <div className="docprofile-settings-field">
                <label>Consultation Duration (minutes)</label>
                <input
                  type="number"
                  value={consultationDuration}
                  onChange={(e) => setConsultationDuration(e.target.value)}
                  min={15}
                  max={120}
                />
              </div>
              <div className="docprofile-settings-field">
                <label>Consultation Fee (EGP)</label>
                <input
                  type="number"
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(e.target.value)}
                  min={0}
                />
              </div>
            </div>
            <button
              type="button"
              className="docprofile-save-settings-btn"
              onClick={handleSaveProfile}
              disabled={submitting}
            >
              Save Schedule Settings
            </button>

            <div className="docprofile-appointment-actions">
              <input
                type="text"
                value={selectedAppointmentId}
                onChange={(e) => setSelectedAppointmentId(e.target.value)}
                placeholder="Appointment ID"
              />
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="">Select status</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <button
                type="button"
                onClick={handleStatusUpdateClick}
                disabled={submitting}
              >
                Update Status
              </button>
              <input
                type="text"
                value={consultationNotes}
                onChange={(e) => setConsultationNotes(e.target.value)}
                placeholder="Consultation notes"
              />
              <button
                type="button"
                onClick={handleNotesSaveClick}
                disabled={submitting}
              >
                Save Notes
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}