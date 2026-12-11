import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Stethoscope,
  CalendarDays,
  ArrowRight,
  Lock,
  BadgeCheck,
  MapPin,
  Star,
  Banknote,
  Clock,
} from 'lucide-react';
import BookingCalendar from '../../components/bookingCalendar/BookingCalendar';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { rate } from '../data/docfinderData';
import {
  createAppointment,
  rescheduleAppointmentApi,
  isBackendAppointmentId,
} from '../../services/appointmentsApi';
import { getSession, addBooking, cancelBooking } from '../../services/docfinderAuth';
import { useCatalog } from '../../hooks/useCatalog';
import { useDoctorAvailability } from '../../hooks/useDoctorAvailability';
import { BOOKINGS_ROUTE, rememberBookingConfirmation } from '../../utils/bookingFlow';
import './Booking.css';

export default function Booking() {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const [searchParams] = useSearchParams();

  const { catalog, loading: catalogLoading } = useCatalog();

  const doctors = catalog.doctors;
  const clinicsById = useMemo(() => {
    const map = {};
    catalog.clinics.forEach((c) => {
      map[String(c.id)] = c;
      if (c.name) map[c.name.trim().toLowerCase()] = c;
    });
    return map;
  }, [catalog.clinics]);

  const initialId = Number(searchParams.get('id')) || (routeLocation.state?.doctor?.id ? Number(routeLocation.state.doctor.id) : 0);
  const rescheduleRaw = Number(searchParams.get('reschedule'));
  const rescheduleId = Number.isFinite(rescheduleRaw) && rescheduleRaw > 0 ? rescheduleRaw : null;
  const [doctorId, setDoctorId] = useState(initialId);
  const [selection, setSelection] = useState({ dateISO: null, dayLabel: null, time: null });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const doctor = useMemo(
    () => doctors.find((d) => Number(d.id) === Number(doctorId)) || null,
    [doctors, doctorId]
  );

  const specialtiesByName = useMemo(() => {
    const groups = {};
    doctors.forEach((d) => {
      if (!groups[d.specialty]) groups[d.specialty] = [];
      groups[d.specialty].push(d);
    });
    return groups;
  }, [doctors]);

  const {
    bookedTimes,
    availableTimes,
    isClosed,
    slotsLoading,
    resetAvailability,
    markSlotBooked,
  } = useDoctorAvailability(
    doctor ? doctor.id : 0,
    selection.dateISO,
    Boolean(doctor && doctor.approved !== false)
  );

  const showMessage = (text, type) => setMessage({ text, type });

  const onCalendarSelect = (next) => {
    if (next.dateISO !== selection.dateISO) {
      resetAvailability();
    }
    setSelection(next);
  };

  const addLocalBooking = (session) => {
    if (rescheduleId != null && !isBackendAppointmentId(rescheduleId)) {
      cancelBooking(rescheduleId, session.email);
    }

    const record = addBooking({
      userEmail: session.email,
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      title: doctor.title,
      clinic: doctor.clinic,
      image: doctor.image || '',
      gender: doctor.gender || '',
      price: doctor.price,
      duration: doctor.duration,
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

  const onConfirm = async () => {
    const sel = selection;

    if (submitting) return;

    if (!doctor || !sel.dateISO || !sel.time) {
      showMessage('Please choose a day and a time first.', 'error');
      return;
    }

    const session = getSession();

    if (!session) {
      try {
        sessionStorage.setItem('docfinder_pending_booking', JSON.stringify({
          doctorId: doctor.id,
          dateISO: sel.dateISO,
          time: sel.time,
          rescheduleId,
        }));
      } catch {
        const target = rescheduleId
          ? `/booking?id=${doctor.id}&reschedule=${rescheduleId}`
          : `/booking?id=${doctor.id}`;
        navigate(`/login?next=${encodeURIComponent(target)}`);
        return;
      }
      const nextUrl = rescheduleId
        ? `/booking?id=${doctor.id}&reschedule=${rescheduleId}`
        : `/booking?id=${doctor.id}`;
      navigate(`/login?next=${encodeURIComponent(nextUrl)}`);
      return;
    }

    const userRole = (session.role || '').toLowerCase();
    if (userRole !== 'patient' && userRole !== 'doctor') {
      showMessage('Only patient or doctor accounts can book appointments.', 'error');
      return;
    }

    if (userRole === 'doctor' && session.profileId != null && Number(session.profileId) === Number(doctor.id)) {
      showMessage('Doctors cannot book appointments with themselves.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const saved = rescheduleId
        ? await rescheduleAppointmentApi(rescheduleId, {
            date: sel.dateISO,
            timeSlot: sel.time,
          })
        : await createAppointment({
            doctorId: doctor.id,
            date: sel.dateISO,
            timeSlot: sel.time,
            reason: sel.reason || '',
          });

      rememberBookingConfirmation(saved);

      try {
        sessionStorage.removeItem('docfinder_pending_booking');
      } catch {
        navigate(BOOKINGS_ROUTE);
        return;
      }

      navigate(BOOKINGS_ROUTE);
    } catch (err) {
      if (err && err.status === 409) {
        showMessage('That time slot was just booked. Please choose another time.', 'error');
        markSlotBooked(sel.time);
        setSelection((prev) => ({ ...prev, time: null }));
      } else if (err && err.status === 401) {
        showMessage('Your session expired. Please sign in again to book.', 'error');
      } else if (err && err.isNetworkError) {
        if (rescheduleId) {
          showMessage('Could not reach the server to reschedule. Please try again.', 'error');
        } else {
          addLocalBooking(session);
        }
      } else {
        const errorMsg = err && err.message ? err.message : 'Could not confirm the booking';
        showMessage(errorMsg, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const clinic = doctor
    ? (doctor.clinicId != null ? clinicsById[String(doctor.clinicId)] : null) ||
      (doctor.clinic ? clinicsById[doctor.clinic.trim().toLowerCase()] : null) ||
      null
    : null;

  return (
    <main className="booking-page">
      <div className="booking-container">
        <nav className="booking-breadcrumb">
          <Link to="/doctors"><ArrowLeft size={15} /> Back to doctors</Link>
        </nav>

        <div className="booking-heading">
          <span className="booking-pill">Online Booking</span>
          <h1>Book an Appointment</h1>
          <p>Choose your doctor, pick any day from the calendar - any month, any year - and confirm your time.</p>
        </div>

        {message ? (
          <div className={`booking-message is-${message.type}`}>{message.text}</div>
        ) : null}

        {rescheduleId ? (
          <div className="booking-message is-success">
            Pick a new day and time below to reschedule appointment #{rescheduleId}.
          </div>
        ) : null}

        {!doctor && !catalogLoading ? (
          <div className="booking-picker-card">
            <h2><Stethoscope size={18} /> Choose your doctor</h2>
            <p>Pick a doctor first, then choose the day and time that suit you.</p>
            <select
              className="booking-picker-select"
              value={doctorId ? String(doctorId) : ''}
              onChange={(e) => setDoctorId(Number(e.target.value) || 0)}
            >
              <option value="">Select a doctor...</option>
              {Object.keys(specialtiesByName).sort().map((specialty) => (
                <optgroup key={specialty} label={specialty}>
                  {specialtiesByName[specialty].map((d) => (
                    <option key={d.id} value={d.id}>{d.name} - {d.clinic}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        ) : null}

        {doctor ? (
          <div className="booking-doctor-card">
            <DoctorAvatar doctor={doctor} className="booking-doctor-photo" rounded={false} />
            <div className="booking-doctor-info">
              <span className="booking-doctor-verified"><BadgeCheck size={13} /> Verified</span>
              <h2>{doctor.name}</h2>
              <p className="booking-doctor-specialty">{doctor.title} &bull; {doctor.specialty}</p>
              <p className="booking-doctor-clinic">
                <MapPin size={13} /> {doctor.clinic}
                {clinic && clinic.area ? ` \u2022 ${clinic.area}, ${clinic.city}` : ''}
              </p>
              <div className="booking-doctor-meta">
                <span><Star size={13} /> {rate(doctor.rating)} ({doctor.reviews} reviews)</span>
                <span><Banknote size={13} /> {doctor.price} EGP</span>
                <span><Clock size={13} /> {doctor.duration} min</span>
              </div>
            </div>
          </div>
        ) : null}

        <div className="booking-calendar-card">
          <h2><CalendarDays size={18} /> Pick your day and time</h2>
          <BookingCalendar
            doctorId={doctor ? doctor.id : 0}
            doctor={doctor}
            clinic={clinic}
            unavailableTimes={bookedTimes}
            availableTimes={availableTimes}
            isClosed={isClosed}
            isLoading={slotsLoading}
            onSelect={onCalendarSelect}
          />
        </div>

        <div className="booking-confirm-row">
          <button
            type="button"
            className="booking-confirm-btn"
            disabled={!(doctor && selection.dateISO && selection.time) || submitting || slotsLoading}
            onClick={onConfirm}
          >
            {submitting ? 'Booking...' : rescheduleId ? 'Confirm Reschedule' : 'Confirm Booking'}{' '}
            <ArrowRight size={17} />
          </button>
          <p className="booking-secure-note"><Lock size={13} /> Free cancellation from your profile page.</p>
        </div>
      </div>
    </main>
  );
}
