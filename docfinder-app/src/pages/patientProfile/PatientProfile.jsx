import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CircleCheck,
  Camera,
  Pencil,
  CalendarPlus,
  UserRoundPen,
  CalendarCheck,
  CalendarX,
  ArrowRight,
  Stethoscope,
  MapPin,
  CalendarDays,
  Clock,
  Phone,
  Calendar,
} from 'lucide-react';
import { updateProfile, getBookings, cancelBooking, initialsOf, profileUrl } from '../../services/docfinderAuth';
import {
  fetchMyAppointments,
  cancelAppointmentApi,
  isBackendAppointmentId,
} from '../../services/appointmentsApi';
import { getCurrentSession, saveAuthSession } from '../../utils/patientAuth';
import {
  bookingConfirmationText,
  clearBookingConfirmation,
  mergeBookings,
  readBookingConfirmation,
} from '../../utils/bookingFlow';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import './PatientProfile.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMemberSince(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function downscaleToDataURL(img, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function toProfileBooking(appointment) {
  const status =
    appointment.statusGroup === 'cancelled'
      ? 'Cancelled'
      : appointment.statusGroup === 'past'
        ? 'Completed'
        : 'Upcoming';

  return {
    id: appointment.id,
    doctorId: appointment.doctorId,
    doctorName: appointment.doctorName,
    title: appointment.title,
    specialty: appointment.specialty,
    clinic: appointment.clinic,
    image: appointment.doctorImage,
    gender: appointment.doctorGender,
    dateISO: appointment.dateISO,
    dayLabel: appointment.dayLabel,
    time: appointment.timeSlot,
    price: appointment.price,
    status,
    queueNumber: appointment.queueNumber,
    estimatedWaitMinutes: appointment.estimatedWaitMinutes,
    backend: true,
  };
}

export default function PatientProfile() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const avatarInputRef = useRef(null);
  const [showAvatarError, setShowAvatarError] = useState(false);

  const [session, setSession] = useState(() => getCurrentSession());
  const [version, setVersion] = useState(0);
  const [remoteBookings, setRemoteBookings] = useState([]);
  const [pinnedBookingId, setPinnedBookingId] = useState('');
  const [banner, setBanner] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editMsg, setEditMsg] = useState(null);

  useEffect(() => {
    const current = getCurrentSession();
    if (!current) {
      navigate(`/login?next=${encodeURIComponent('/patient-profile')}`);
      return;
    }
    if ((current.role || '').toLowerCase() !== 'patient') {
      navigate(profileUrl(current), { replace: true });
      return;
    }

    const hasBookedFlag = searchParams.get('booked') === '1';
    const flash = readBookingConfirmation();

    queueMicrotask(() => {
      setSession(current);
      if (flash) {
        setBanner(bookingConfirmationText(flash));
        setPinnedBookingId(flash.id || '');
        clearBookingConfirmation();
      } else if (hasBookedFlag) {
        setBanner('Your booking is confirmed! You can see it below in My Bookings.');
      }
    });
  }, [navigate, searchParams]);

  useEffect(() => {
    if (!session || (session.role || '').toLowerCase() !== 'patient') return undefined;

    let active = true;

    async function loadRemoteBookings() {
      try {
        const list = await fetchMyAppointments();
        if (active) setRemoteBookings(list.map(toProfileBooking));
      } catch {
        return;
      }
    }

    loadRemoteBookings();

    return () => {
      active = false;
    };
  }, [session, version]);

  const bookings = (() => {
    if (!session) return [];
    return mergeBookings(remoteBookings, getBookings(session.email), pinnedBookingId);
  })();

  useEffect(() => {
    if (searchParams.get('booked') !== '1' || bookings.length === 0) return undefined;

    const timer = window.setTimeout(() => {
      const target = document.getElementById('bookings');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 200);

    return () => window.clearTimeout(timer);
  }, [searchParams, bookings.length]);

  const upcoming = bookings.filter(
    (booking) => String(booking.status || '').toLowerCase() === 'upcoming'
  ).length;

  if (!session) {
    return <main className="profile-page"><div className="profile-container" /></main>;
  }

  const onEditOpen = () => {
    setEditName(session.name);
    setEditPhone(session.phone || '');
    setEditOpen(true);
    setEditMsg(null);
  };

  const onEditSubmit = (e) => {
    e.preventDefault();
    const name = editName.trim();
    const phone = editPhone.trim();

    if (name.split(/\s+/).filter(Boolean).length < 2) {
      setEditMsg({ text: "Please enter your full name (first and father's name).", type: 'error' });
      return;
    }

    const result = updateProfile(session.email, { name, phone });
    if (result.ok) {
      setSession(result.user);
      saveAuthSession({ user: result.user });
      setEditMsg({ text: 'Your details were saved.', type: 'success' });
    } else {
      const updatedUser = { ...session, name, phone };
      setSession(updatedUser);
      saveAuthSession({ user: updatedUser });
      setEditMsg({ text: 'Your details were saved.', type: 'success' });
    }
  };

  const onAvatarChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const dataUrl = downscaleToDataURL(img, 160);
        const result = updateProfile(session.email, { avatar: dataUrl });
        const updatedUser = result.ok ? result.user : { ...session, avatar: dataUrl };
        setSession(updatedUser);
        saveAuthSession({ user: updatedUser });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const onCancelBooking = async (booking) => {
    if (booking.backend && isBackendAppointmentId(booking.id)) {
      try {
        await cancelAppointmentApi(booking.id);
      } catch (err) {
        if (!(err && err.isNetworkError)) return;
      }
      setRemoteBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id ? { ...item, status: 'Cancelled' } : item
        )
      );
      setVersion((v) => v + 1);
      return;
    }

    if (cancelBooking(booking.id, session.email)) {
      setVersion((v) => v + 1);
    }
  };

  return (
    <main className="profile-page">
      <div className="profile-container">
        {banner ? (
          <div className="profile-banner is-success">
            <CircleCheck size={17} /> {banner}
          </div>
        ) : null}

        <section className="profile-card">
          <div className="profile-avatar-col">
            <div className="profile-avatar-wrap">
              <span className="profile-avatar">
                {session.avatar ? (
                  <img
                    src={session.avatar}
                    alt={session.name ? initialsOf(session.name) : ''}
                    onError={() => setShowAvatarError(true)}
                    style={{
                      display: showAvatarError ? 'none' : 'block',
                    }}
                  />
                ) : (
                  <span className="profile-avatar-initials">{initialsOf(session.name)}</span>
                )}
                {showAvatarError && session.name ? (
                  <span className="profile-avatar-initials">{initialsOf(session.name)}</span>
                ) : null}
              </span>
              <button type="button" className="profile-avatar-edit" aria-label="Change profile photo" onClick={() => avatarInputRef.current && avatarInputRef.current.click()}>
                <Camera size={14} />
              </button>
              <input type="file" ref={avatarInputRef} accept="image/*" hidden onChange={onAvatarChange} />
            </div>
          </div>

          <div className="profile-main-col">
            <div className="profile-name-row">
              <h1>{session.name}</h1>
              <span className="profile-role-badge">{session.role}</span>
            </div>
            <p className="profile-email">{session.email}</p>
            <p className="profile-meta-line">
              <span><Phone size={13} /> {session.phone || 'No phone added'}</span>
              <span><Calendar size={13} /> Member since {formatMemberSince(session.createdAt)}</span>
            </p>
            <div className="profile-actions-row">
              <button type="button" className="profile-edit-btn" onClick={() => (editOpen ? setEditOpen(false) : onEditOpen())}>
                <Pencil size={14} /> Edit Profile
              </button>
              <Link to="/doctors" className="profile-booknew-btn">
                <CalendarPlus size={14} /> Book a New Appointment
              </Link>
            </div>
          </div>

          <div className="profile-stats">
            <div className="profile-stat">
              <strong>{upcoming}</strong>
              <span>Upcoming</span>
            </div>
            <div className="profile-stat">
              <strong>{bookings.length}</strong>
              <span>Total Bookings</span>
            </div>
          </div>
        </section>

        {editOpen ? (
          <section className="profile-edit-card">
            <h2><UserRoundPen size={17} /> Edit your details</h2>
            <form onSubmit={onEditSubmit}>
              <div className="profile-edit-grid">
                <div>
                  <label htmlFor="editName">Full Name</label>
                  <input type="text" id="editName" value={editName} onChange={(e) => setEditName(e.target.value)} required />
                </div>
                <div>
                  <label htmlFor="editPhone">Phone Number</label>
                  <input type="tel" id="editPhone" placeholder="+20 ..." value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                </div>
              </div>
              <div className="profile-edit-actions">
                <button type="submit" className="profile-save-btn">Save Changes</button>
                <button type="button" className="profile-cancel-btn" onClick={() => { setEditOpen(false); setEditMsg(null); }}>Cancel</button>
              </div>
              {editMsg ? <p className={`profile-edit-msg is-${editMsg.type}`}>{editMsg.text}</p> : null}
            </form>
          </section>
        ) : null}

        <section className="profile-bookings" id="bookings">
          <div className="profile-bookings-head">
            <h2><CalendarCheck size={18} /> My Bookings</h2>
          </div>

          {bookings.length === 0 ? (
            <div className="profile-empty">
              <CalendarX size={40} />
              <h3>No bookings yet</h3>
              <p>Find your doctor and book your first appointment in less than a minute.</p>
              <Link to="/doctors" className="profile-empty-cta">Find a Doctor <ArrowRight size={14} /></Link>
            </div>
          ) : (
            bookings.map((b) => (
              <article className={`booking-item ${b.status === 'Cancelled' ? 'is-cancelled' : ''}`} key={b.id}>
                <DoctorAvatar doctor={{ image: b.image, gender: b.gender, name: b.doctorName }} className="booking-item-photo" rounded={false} />

                <div className="booking-item-info">
                  <h3>{b.doctorName}</h3>
                  <p className="booking-item-specialty">{b.title || b.specialty || ''}</p>
                  <p className="booking-item-clinic"><MapPin size={12} /> {b.clinic || ''}</p>
                  <p className="booking-item-when">
                    <CalendarDays size={12} /> {b.dayLabel || ''} &bull; <Clock size={12} /> {b.time || ''}
                  </p>
                </div>

                <div className="booking-item-side">
                  <span className="booking-item-status">{b.status}</span>
                  <span className="booking-item-price">{b.price ? `${b.price} EGP` : ''}</span>
                  {b.status === 'Upcoming' ? (
                    <button type="button" className="booking-item-cancel" onClick={() => onCancelBooking(b)}>Cancel</button>
                  ) : null}
                </div>
              </article>
            ))
          )}

          {(session.role || '').toLowerCase() !== 'patient' ? (
            <div className="profile-empty">
              <Stethoscope size={40} />
              <h3>Your {session.role.toLowerCase()} workspace is on its way</h3>
              <p>Your account is ready. The {session.role} dashboard will be connected automatically.</p>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}