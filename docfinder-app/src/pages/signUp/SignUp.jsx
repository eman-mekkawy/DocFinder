import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { UserRound, Stethoscope, Hospital, Image as ImageIcon, FileCheck, Heart, ArrowLeft } from 'lucide-react';
import DoctorAvatar from '../../components/doctorAvatar/DoctorAvatar';
import { readImage, profileUrl } from '../../services/docfinderAuth';
import { apiRegister } from '../../services/authApi';
import { fetchClinics, getLocalCatalogFallback } from '../../services/catalogApi';
import { normalizeRole } from '../../utils/patientAuth';
import { getDocFinderData } from '../data/docfinderData';
import '../auth/Auth.css';

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const LANGUAGES = ['Arabic', 'English', 'French', 'German'];
const DURATIONS = ['15', '20', '30', '45', '60'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function to12h(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value || '');
  if (!m) return '';
  let h = Number(m[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m[2]} ${suffix}`;
}

function resolveSignupTarget(user, searchParams) {
  const next = searchParams.get('next');
  if (
    next &&
    /^[a-zA-Z0-9 .\-_?=&%#/]+$/.test(next) &&
    !next.startsWith('http') &&
    !next.startsWith('//')
  ) {
    return next;
  }
  const role = normalizeRole(user?.role, 'patient');
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'patient') return '/patient-dashboard';
  if (role === 'doctor') return '/doctor/dashboard';
  return profileUrl(user);
}

export default function SignUp() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const dfData = useMemo(() => getDocFinderData(), []);
  const [clinics, setClinics] = useState([]);
  const [clinicsLoading, setClinicsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchClinics()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setClinics(list);
        }
      })
      .catch(() => {
        if (active) {
          setClinics(getLocalCatalogFallback().clinics);
        }
      })
      .finally(() => {
        if (active) setClinicsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const initialType = (() => {
    const wanted = (searchParams.get('type') || location.state?.type || '').toLowerCase();
    return { patient: 'Patient', doctor: 'Doctor', clinic: 'Clinic' }[wanted] || null;
  })();
  const [typeStep, setTypeStep] = useState(!initialType);
  const [accountType, setAccountType] = useState(initialType);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const [photos, setPhotos] = useState({ Patient: '', Doctor: '', Clinic: '', DoctorProof: '', ClinicProof: '' });
  const [photoPreviews, setPhotoPreviews] = useState({});

  const [pName, setPName] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pPassword, setPPassword] = useState('');

  const [dName, setDName] = useState('');
  const [dEmail, setDEmail] = useState('');
  const [dPassword, setDPassword] = useState('');
  const [dSpecialty, setDSpecialty] = useState('');
  const [dGender, setDGender] = useState('');
  const [dClinic, setDClinic] = useState('');
  const [dExperience, setDExperience] = useState('');
  const [dPrice, setDPrice] = useState('');
  const [dDuration, setDDuration] = useState('');
  const [dWorkingDays, setDWorkingDays] = useState(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu']);
  const [dStartTime, setDStartTime] = useState('09:00');
  const [dEndTime, setDEndTime] = useState('17:00');
  const [dLanguages, setDLanguages] = useState(['Arabic']);
  const [dTags, setDTags] = useState('');
  const [dAbout, setDAbout] = useState('');
  const [showDPassword, setShowDPassword] = useState(false);
  const [showPPassword, setShowPPassword] = useState(false);
  const [showCPassword, setShowCPassword] = useState(false);

  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPassword, setCPassword] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cArea, setCArea] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cFromDay, setCFromDay] = useState('Sat');
  const [cToDay, setCToDay] = useState('Thu');
  const [cOpen, setCOpen] = useState('09:00');
  const [cClose, setCClose] = useState('21:00');
  const [cMap, setCMap] = useState('');
  const [cCity, setCCity] = useState('');

  const showType = (type) => {
    setAccountType(type);
    setTypeStep(false);
    setMessage(null);
    const next = searchParams.get('next');
    const query = next
      ? `?type=${type.toLowerCase()}&next=${encodeURIComponent(next)}`
      : `?type=${type.toLowerCase()}`;
    navigate(`/signup${query}`, { replace: true });
    window.scrollTo(0, 0);
  };

  const showChooser = () => {
    setAccountType(null);
    setTypeStep(true);
    setMessage(null);
    const next = searchParams.get('next');
    navigate(next ? `/signup?next=${encodeURIComponent(next)}` : '/signup', { replace: true });
  };

  const hideMessage = () => setMessage(null);
  const showMessage = (text, type) => {
    setMessage({ text, type });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const wirePhoto = (key, previewKey) => (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    readImage(file, (dataUrl, error) => {
      if (error) {
        setPhotos((prev) => ({ ...prev, [key]: '' }));
        e.target.value = '';
        showMessage(error, 'error');
        return;
      }
      setPhotos((prev) => ({ ...prev, [key]: dataUrl }));
      setPhotoPreviews((prev) => ({ ...prev, [previewKey]: dataUrl }));
      hideMessage();
    });
  };

  const buildHours = () => {
    const open = to12h(cOpen);
    const close = to12h(cClose);
    if (!open || !close) return '';
    if (cOpen === cClose) return '';
    const days =
      cFromDay === cToDay
        ? cFromDay
        : cFromDay === 'Sat' && cToDay === 'Fri'
          ? 'Daily'
          : `${cFromDay} - ${cToDay}`;
    return `${days}: ${open} - ${close}`;
  };

  const buildWorkingDays = () => {
    const fromIdx = DAYS.indexOf(cFromDay);
    const toIdx = DAYS.indexOf(cToDay);
    if (fromIdx === -1 || toIdx === -1) return [];
    const days = [];
    let index = fromIdx;
    while (true) {
      days.push(DAYS[index]);
      if (index === toIdx || days.length >= DAYS.length) break;
      index = (index + 1) % DAYS.length;
    }
    return days;
  };

  const handleFormKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
    }
  };

  const onPatientSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    const cleanName = pName.trim().replace(/\s+/g, ' ');
    const cleanEmail = pEmail.trim();

    let isValid = true;
    let firstInvalid = null;

    if (!cleanName) {
      isValid = false;
      firstInvalid = 'pName';
    } else if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      isValid = false;
      firstInvalid = 'pEmail';
    } else if (!pPassword || pPassword.length < 6) {
      isValid = false;
      firstInvalid = 'pPassword';
    }

    if (!isValid) {
      showMessage('Please enter a valid name, email address, and password (at least 6 characters).', 'error');
      setTimeout(() => {
        const fieldMap = {
          pName: () => document.getElementById('pName')?.focus(),
          pEmail: () => document.getElementById('pEmail')?.focus(),
          pPassword: () => document.getElementById('pPassword')?.focus(),
        };
        const focuser = fieldMap[firstInvalid];
        if (focuser) focuser();
      }, 100);
      return;
    }

    setBusy(true);
    try {
      const data = await apiRegister({
        name: cleanName,
        email: cleanEmail,
        password: pPassword,
        role: 'patient',
        ...(photos.Patient ? { avatar: photos.Patient } : {}),
      });
      showMessage('Your patient account is ready. Redirecting to your dashboard...', 'success');
      navigate(resolveSignupTarget(data?.user, searchParams), { replace: true });
    } catch (err) {
      showMessage(err?.message || 'Could not create your patient account.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const onDoctorSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    const cleanName = dName.trim().replace(/\s+/g, ' ');
    const cleanEmail = dEmail.trim();

    const hasSpecialty = Boolean(dSpecialty && dSpecialty.trim());
    const hasGender = Boolean(dGender && dGender.trim());
    const hasClinic = Boolean(dClinic && String(dClinic).trim());
    const hasExperience = dExperience !== '' && Number(dExperience) > 0;
    const hasFee = dPrice !== '' && Number(dPrice) >= 1;
    const hasDuration = Boolean(dDuration && dDuration.trim());
    const hasWorkingDays = Array.isArray(dWorkingDays) && dWorkingDays.length > 0;
    const hasStartTime = Boolean(dStartTime && dStartTime.trim());
    const hasEndTime = Boolean(dEndTime && dEndTime.trim());
    const hasLanguages = Array.isArray(dLanguages) && dLanguages.length > 0;
    const hasTags = Boolean(dTags && dTags.trim());
    const aboutLength = dAbout ? dAbout.trim().length : 0;
    const hasAbout = aboutLength >= 40 && aboutLength <= 600;
    const hasDoctorProof = Boolean(photos.DoctorProof);

    let isValid = true;
    let firstInvalid = null;

    if (!cleanName) {
      isValid = false;
      firstInvalid = 'dName';
    } else if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      isValid = false;
      firstInvalid = 'dEmail';
    } else if (!dPassword || dPassword.length < 6) {
      isValid = false;
      firstInvalid = 'dPassword';
    } else if (!hasSpecialty) {
      isValid = false;
      firstInvalid = 'dSpecialty';
    } else if (!hasGender) {
      isValid = false;
      firstInvalid = 'dGender';
    } else if (!hasClinic) {
      isValid = false;
      firstInvalid = 'dClinic';
    } else if (!hasExperience) {
      isValid = false;
      firstInvalid = 'dExperience';
    } else if (!hasFee) {
      isValid = false;
      firstInvalid = 'dPrice';
    } else if (!hasDuration) {
      isValid = false;
      firstInvalid = 'dDuration';
    } else if (!hasWorkingDays) {
      isValid = false;
      firstInvalid = 'dWorkingDays';
    } else if (!hasStartTime) {
      isValid = false;
      firstInvalid = 'dStartTime';
    } else if (!hasEndTime) {
      isValid = false;
      firstInvalid = 'dEndTime';
    } else if (!hasLanguages) {
      isValid = false;
      firstInvalid = 'dLanguages';
    } else if (!hasTags) {
      isValid = false;
      firstInvalid = 'dTags';
    } else if (!hasAbout) {
      isValid = false;
      firstInvalid = 'dAbout';
    } else if (!hasDoctorProof) {
      isValid = false;
      firstInvalid = 'dProof';
    }

    if (!isValid) {
      showMessage('Please fill in all required doctor fields with valid values.', 'error');
      setTimeout(() => {
        const fieldMap = {
          dName: () => document.getElementById('dName')?.focus(),
          dEmail: () => document.getElementById('dEmail')?.focus(),
          dPassword: () => document.getElementById('dPassword')?.focus(),
          dSpecialty: () => document.getElementById('dSpecialty')?.focus(),
          dGender: () => document.getElementById('dGender')?.focus(),
          dClinic: () => document.getElementById('dClinic')?.focus(),
          dExperience: () => document.getElementById('dExperience')?.focus(),
          dPrice: () => document.getElementById('dPrice')?.focus(),
          dDuration: () => document.getElementById('dDuration')?.focus(),
          dWorkingDays: () => {
            const first = document.querySelector('.form-check-input');
            if (first) first.focus();
          },
          dStartTime: () => document.getElementById('dStartTime')?.focus(),
          dEndTime: () => document.getElementById('dEndTime')?.focus(),
          dLanguages: () => {
            const first = document.querySelector('.chip-group .chip input');
            if (first) first.focus();
          },
          dTags: () => document.getElementById('dTags')?.focus(),
          dAbout: () => document.getElementById('dAbout')?.focus(),
          dProof: () => document.querySelector('.photo-upload-wide input')?.focus(),
        };
        const focuser = fieldMap[firstInvalid];
        if (focuser) focuser();
      }, 100);
      return;
    }

    const selectedClinic = clinics.find((c) => String(c.id) === String(dClinic));
    const displayName = /^dr\.?\s/i.test(cleanName)
      ? cleanName.replace(/^dr\.?\s*/i, 'Dr. ')
      : `Dr. ${cleanName}`;

    setBusy(true);
    try {
      const data = await apiRegister({
        name: displayName,
        email: cleanEmail,
        password: dPassword,
        role: 'doctor',
        specialty: dSpecialty,
        clinicName: selectedClinic ? selectedClinic.name : '',
        clinicId: selectedClinic ? selectedClinic.id : null,
        location: selectedClinic ? selectedClinic.city : '',
        area: selectedClinic ? selectedClinic.area : '',
        gender: dGender,
        experienceYears: Number(dExperience) || 0,
        consultationFee: Number(dPrice) || 0,
        duration: Number(dDuration) || 30,
        workingDays: dWorkingDays,
        startTime: dStartTime,
        endTime: dEndTime,
        languages: dLanguages,
        tags: dTags,
        about: dAbout.trim(),
        ...(photos.Doctor ? { avatar: photos.Doctor } : {}),
        ...(photos.DoctorProof ? { proof: photos.DoctorProof } : {}),
      });
      showMessage('Your doctor profile is ready. Redirecting...', 'success');
      navigate(resolveSignupTarget(data?.user, searchParams), { replace: true });
    } catch (err) {
      showMessage(err?.message || 'Could not create your doctor profile.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const onClinicSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    const cleanName = cName.trim().replace(/\s+/g, ' ');
    const cleanEmail = cEmail.trim();

    const hasCity = Boolean(cCity && cCity.trim());
    const hasArea = Boolean(cArea && cArea.trim());
    const hasAddress = Boolean(cAddress && cAddress.trim());
    const hasPhone = Boolean(cPhone && cPhone.trim());
    const hasFromDay = Boolean(cFromDay && cFromDay.trim());
    const hasToDay = Boolean(cToDay && cToDay.trim());
    const hasOpenTime = Boolean(cOpen && cOpen.trim());
    const hasCloseTime = Boolean(cClose && cClose.trim());
    const hasMapUrl = Boolean(cMap && cMap.trim());
    const hasClinicPhoto = Boolean(photos.Clinic);
    const hasClinicProof = Boolean(photos.ClinicProof);

    let isValid = true;
    let firstInvalid = null;

    if (!cleanName) {
      isValid = false;
      firstInvalid = 'cName';
    } else if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      isValid = false;
      firstInvalid = 'cEmail';
    } else if (!cPassword || cPassword.length < 6) {
      isValid = false;
      firstInvalid = 'cPassword';
    } else if (!hasCity) {
      isValid = false;
      firstInvalid = 'cCity';
    } else if (!hasArea) {
      isValid = false;
      firstInvalid = 'cArea';
    } else if (!hasAddress) {
      isValid = false;
      firstInvalid = 'cAddress';
    } else if (!hasPhone) {
      isValid = false;
      firstInvalid = 'cPhone';
    } else if (!hasFromDay) {
      isValid = false;
      firstInvalid = 'cFromDay';
    } else if (!hasToDay) {
      isValid = false;
      firstInvalid = 'cToDay';
    } else if (!hasOpenTime) {
      isValid = false;
      firstInvalid = 'cOpen';
    } else if (!hasCloseTime) {
      isValid = false;
      firstInvalid = 'cClose';
    } else if (!hasMapUrl) {
      isValid = false;
      firstInvalid = 'cMap';
    } else if (!hasClinicPhoto) {
      isValid = false;
      firstInvalid = 'clinicPhoto';
    } else if (!hasClinicProof) {
      isValid = false;
      firstInvalid = 'clinicProof';
    }

    if (!isValid) {
      showMessage('Please fill in all required clinic fields with valid values.', 'error');
      setTimeout(() => {
        const fieldMap = {
          cName: () => document.getElementById('cName')?.focus(),
          cEmail: () => document.getElementById('cEmail')?.focus(),
          cPassword: () => document.getElementById('cPassword')?.focus(),
          cCity: () => document.getElementById('cCity')?.focus(),
          cArea: () => document.getElementById('cArea')?.focus(),
          cAddress: () => document.getElementById('cAddress')?.focus(),
          cPhone: () => document.getElementById('cPhone')?.focus(),
          cFromDay: () => document.getElementById('cFromDay')?.focus(),
          cToDay: () => document.getElementById('cToDay')?.focus(),
          cOpen: () => document.getElementById('cOpen')?.focus(),
          cClose: () => document.getElementById('cClose')?.focus(),
          cMap: () => document.getElementById('cMap')?.focus(),
        };
        const focuser = fieldMap[firstInvalid];
        if (focuser) focuser();
      }, 100);
      return;
    }

    const hours = buildHours();
    if (!hours) {
      showMessage('Please set valid opening and closing times.', 'error');
      return;
    }

    setBusy(true);
    try {
      const data = await apiRegister({
        name: cleanName,
        email: cleanEmail,
        password: cPassword,
        role: 'clinic_manager',
        phone: cPhone.trim(),
        clinicName: cleanName,
        location: cCity.trim(),
        area: cArea.trim(),
        address: cAddress.trim(),
        workingHours: hours,
        workingDays: buildWorkingDays(),
        mapUrl: cMap.trim(),
        ...(photos.Clinic ? { avatar: photos.Clinic, image: photos.Clinic } : {}),
        ...(photos.ClinicProof ? { proof: photos.ClinicProof } : {}),
      });
      showMessage('Your clinic is ready. Redirecting to the clinic dashboard...', 'success');
      navigate(resolveSignupTarget(data?.user, searchParams), { replace: true });
    } catch (err) {
      showMessage(err?.message || 'Could not add your clinic.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleLanguage = (lang) => {
    setDLanguages((prev) => (prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]));
  };

  return (
    <section className="auth-page">
      <div className="auth-container">
        <div className="auth-left">
          <Link to="/" className="auth-logo"><Heart size={18} /> DocFinder</Link>

          <div className="auth-intro">
            <span className="secure-label">&bull; Secure Healthcare Portal</span>

            <h1>Join DocFinder<br /> Today</h1>

            <p>Create your account and enjoy easy access to trusted healthcare services.</p>

            <div className="expert-box">
              <span><Heart size={23} /></span>
              <h3>Your Health Matters</h3>
              <p>Find the right care whenever you need it.</p>
            </div>
          </div>

          <small>&copy; 2025 DocFinder. All rights reserved.</small>
        </div>

        <div className="auth-right">
          <button type="button" className="back-btn" onClick={() => navigate('/')}> <ArrowLeft size={12} /> Back to Home</button>

          <div className="auth-form-box" id="signupRoot">
            <div className="auth-tabs">
              <Link to="/login">Sign In</Link>
              <Link to="/signup" className="selected">Sign Up</Link>
            </div>

            {typeStep ? (
              <div>
                <h2>Create an Account</h2>
                <p className="form-description">Choose the type of account you want to create</p>

                <div className="type-grid">
                  <button type="button" className="type-card" onClick={() => showType('Patient')}>
                    <UserRound size={30} />
                    <strong>Patient</strong>
                    <span>Find doctors and book appointments</span>
                  </button>

                  <button type="button" className="type-card" onClick={() => showType('Doctor')}>
                    <Stethoscope size={30} />
                    <strong>Doctor</strong>
                    <span>Create your professional profile</span>
                  </button>

                  <button type="button" className="type-card type-card-wide" onClick={() => showType('Clinic')}>
                    <Hospital size={30} />
                    <strong>Clinic</strong>
                    <span>Add your clinic to DocFinder</span>
                  </button>
                </div>

                <p className="auth-bottom">
                  Already have an account? <Link to="/login">Sign In</Link>
                </p>
              </div>
            ) : (
              <div>
                <button type="button" className="change-type" onClick={showChooser}> <ArrowLeft size={12} /> Change account type</button>

                {message ? <p className={`auth-message is-${message.type}`}>{message.text}</p> : null}

                {accountType === 'Patient' ? (
                  <form onSubmit={onPatientSubmit} onKeyDown={handleFormKeyDown} noValidate>
                    <h2>Patient Account</h2>
                    <p className="form-description">Just the basics. You can add more later from your profile.</p>

                    <label htmlFor="pName">Full Name</label>
                    <input type="text" id="pName" placeholder="First and father's name" autoComplete="name" value={pName} onChange={(e) => setPName(e.target.value)} required />

                    <label htmlFor="pEmail">Email Address</label>
                    <input type="email" id="pEmail" placeholder="name@example.com" autoComplete="email" value={pEmail} onChange={(e) => setPEmail(e.target.value)} required />

                    <label htmlFor="pPassword">Password</label>
                    <div className="password-input">
                      <input type={showPPassword ? 'text' : 'password'} id="pPassword" placeholder="At least 6 characters" autoComplete="new-password" value={pPassword} onChange={(e) => setPPassword(e.target.value)} required />
                      <button type="button" onClick={() => setShowPPassword((p) => !p)} aria-label="Show or hide password">&#9673;</button>
                    </div>

                    <label>Photo <span className="optional">(optional)</span></label>
                    <div className="photo-upload">
                      <div className="photo-preview">
                        {photoPreviews.patient ? <img src={photoPreviews.patient} alt="Selected photo" /> : <UserRound size={28} />}
                      </div>
                      <label className="photo-btn" htmlFor="pPhoto">Choose photo</label>
                      <input type="file" id="pPhoto" accept="image/png,image/jpeg,image/webp" hidden onChange={wirePhoto('Patient', 'patient')} />
                    </div>

                    <button type="submit" className="auth-submit" disabled={busy}>
                      {busy ? 'Creating Account...' : 'Create Patient Account →'}
                    </button>
                  </form>
                ) : null}

                {accountType === 'Doctor' ? (
                  <form onSubmit={onDoctorSubmit} onKeyDown={handleFormKeyDown} noValidate>
                    <h2>Doctor Account</h2>
                    <p className="form-description">Fill in everything below. Your profile will appear in patient search once an admin approves it.</p>

                    <h3 className="form-section">Account</h3>

                    <label htmlFor="dName">Full Name</label>
                    <input type="text" id="dName" placeholder="e.g. Ahmed Hassan" autoComplete="name" value={dName} onChange={(e) => setDName(e.target.value)} required />

                    <label htmlFor="dEmail">Email Address</label>
                    <input type="email" id="dEmail" placeholder="name@example.com" autoComplete="email" value={dEmail} onChange={(e) => setDEmail(e.target.value)} required />

                    <label htmlFor="dPassword">Password</label>
                    <div className="password-input">
                      <input type={showDPassword ? 'text' : 'password'} id="dPassword" placeholder="At least 6 characters" autoComplete="new-password" value={dPassword} onChange={(e) => setDPassword(e.target.value)} required />
                      <button type="button" onClick={() => setShowDPassword((p) => !p)} aria-label="Show or hide password">&#9673;</button>
                    </div>

                    <h3 className="form-section">Professional Profile</h3>

                    <div className="form-row">
                      <div>
                        <label htmlFor="dSpecialty">Specialty</label>
                        <select id="dSpecialty" value={dSpecialty} onChange={(e) => setDSpecialty(e.target.value)} required>
                          <option value="">Select your specialty</option>
                          {dfData.specialties.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="dGender">Gender</label>
                        <select id="dGender" value={dGender} onChange={(e) => setDGender(e.target.value)} required>
                          <option value="">Select gender</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </div>
                    </div>

                    <label htmlFor="dClinic">Clinic</label>
                    <select id="dClinic" value={dClinic} onChange={(e) => setDClinic(e.target.value)} required>
                      <option value="" disabled>{clinicsLoading ? 'Loading clinics...' : 'Select your clinic'}</option>
                      {clinics.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.area ? `${c.name} - ${c.area}` : `${c.name} - ${c.city}`}
                        </option>
                      ))}
                    </select>

                    <div className="form-row">
                      <div>
                        <label htmlFor="dExperience">Years of Experience</label>
                        <input type="number" id="dExperience" min="0" max="60" step="1" placeholder="e.g. 8" value={dExperience} onChange={(e) => setDExperience(e.target.value)} required />
                      </div>
                      <div>
                        <label htmlFor="dPrice">Consultation Fee (EGP)</label>
                        <input type="number" id="dPrice" min="1" step="1" placeholder="e.g. 300" value={dPrice} onChange={(e) => setDPrice(e.target.value)} required />
                      </div>
                    </div>

                    <label htmlFor="dDuration">Consultation Duration</label>
                    <select id="dDuration" value={dDuration} onChange={(e) => setDDuration(e.target.value)} required>
                      <option value="">Select duration</option>
                      {DURATIONS.map((d) => <option key={d} value={d}>{d} minutes</option>)}
                    </select>

                    <label htmlFor="dWorkingDays">Working Days</label>
                    <div className="form-row">
                      {DAYS.map((day) => (
                        <div key={day} className="form-check">
                          <input
                            type="checkbox"
                            id={`dWorkingDay-${day}`}
                            className="form-check-input"
                            checked={dWorkingDays.includes(day)}
                            onChange={() => setDWorkingDays((prev) => prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day])}
                          />
                          <label className="form-check-label" htmlFor={`dWorkingDay-${day}`}>{day}</label>
                        </div>
                      ))}
                    </div>

                    <label htmlFor="dStartTime">Shift Start</label>
                    <input
                      type="text"
                      id="dStartTime"
                      value={dStartTime}
                      onChange={(e) => setDStartTime(e.target.value)}
                      placeholder="e.g. 09:00"
                      className="form-control"
                      required
                    />

                    <label htmlFor="dEndTime">Shift End</label>
                    <input
                      type="text"
                      id="dEndTime"
                      value={dEndTime}
                      onChange={(e) => setDEndTime(e.target.value)}
                      placeholder="e.g. 17:00"
                      className="form-control"
                      required
                    />

                    <label>Languages</label>
                    <div className="chip-group">
                      {LANGUAGES.map((lang) => (
                        <label className="chip" key={lang}>
                          <input type="checkbox" value={lang} checked={dLanguages.includes(lang)} onChange={() => toggleLanguage(lang)} />
                          <span>{lang}</span>
                        </label>
                      ))}
                    </div>

                    <label htmlFor="dTags">Services / Conditions You Treat</label>
                    <input type="text" id="dTags" placeholder="e.g. Migraine, Epilepsy, Stroke (comma separated)" value={dTags} onChange={(e) => setDTags(e.target.value)} required />

                    <label htmlFor="dAbout">About You</label>
                    <textarea id="dAbout" rows="4" maxLength={600} placeholder="Tell patients about your experience and how you work (40 to 600 characters)" value={dAbout} onChange={(e) => setDAbout(e.target.value)} required></textarea>
                    <div className="field-count">{dAbout.length}/600</div>

                    <label>Photo</label>
                    <div className="photo-upload">
                      <DoctorAvatar
                        doctor={{ image: photoPreviews.doctor, gender: dGender, name: dName || 'Doctor' }}
                        className="photo-preview"
                      />
                      <label className="photo-btn" htmlFor="dPhoto">Choose photo</label>
                      <input type="file" id="dPhoto" accept="image/png,image/jpeg,image/webp" hidden onChange={wirePhoto('Doctor', 'doctor')} />
                    </div>
                    {!photoPreviews.doctor && (
                      <p className="field-hint">No photo yet? We'll use a clean doctor avatar that matches the gender you select.</p>
                    )}

                    <label>Graduation Certificate (proof of qualification)</label>
                    <p className="field-hint">Required. Upload a clear image of your graduation certificate or any proof of your qualification.</p>
                    <div className="photo-upload photo-upload-wide">
                      <div className="photo-preview">
                        {photoPreviews.doctorProof ? <img src={photoPreviews.doctorProof} alt="Selected photo" /> : <FileCheck size={28} />}
                      </div>
                      <label className="photo-btn" htmlFor="dProof">Choose image</label>
                      <input type="file" id="dProof" accept="image/png,image/jpeg,image/webp" hidden onChange={wirePhoto('DoctorProof', 'doctorProof')} />
                    </div>

                    <button type="submit" className="auth-submit" disabled={busy}>
                      {busy ? 'Creating Profile...' : 'Create Doctor Profile →'}
                    </button>
                  </form>
                ) : null}

                {accountType === 'Clinic' ? (
                  <form onSubmit={onClinicSubmit} onKeyDown={handleFormKeyDown} noValidate>
                    <h2>Clinic Account</h2>
                    <p className="form-description">Submit your clinic for verification. A Super Admin reviews it before it appears on DocFinder and becomes available to doctors.</p>

                    <h3 className="form-section">Account</h3>

                    <label htmlFor="cName">Clinic Name</label>
                    <input type="text" id="cName" placeholder="e.g. Green Valley Clinic" value={cName} onChange={(e) => setCName(e.target.value)} required />

                    <label htmlFor="cEmail">Email Address</label>
                    <input type="email" id="cEmail" placeholder="clinic@example.com" autoComplete="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} required />

                    <label htmlFor="cPassword">Password</label>
                    <div className="password-input">
                      <input type={showCPassword ? 'text' : 'password'} id="cPassword" placeholder="At least 6 characters" autoComplete="new-password" value={cPassword} onChange={(e) => setCPassword(e.target.value)} required />
                      <button type="button" onClick={() => setShowCPassword((p) => !p)} aria-label="Show or hide password">&#9673;</button>
                    </div>

                    <h3 className="form-section">Clinic Details</h3>

                    <label htmlFor="cAddress">Address</label>
                    <input type="text" id="cAddress" placeholder="Street and building number" value={cAddress} onChange={(e) => setCAddress(e.target.value)} required />

                    <div className="form-row">
                      <div>
                        <label htmlFor="cArea">Area</label>
                        <input type="text" id="cArea" placeholder="e.g. Nasr City" value={cArea} onChange={(e) => setCArea(e.target.value)} required />
                      </div>
                      <div>
                        <label htmlFor="cCity">City</label>
                        <input type="text" id="cCity" placeholder="e.g. Cairo" value={cCity} onChange={(e) => setCCity(e.target.value)} required />
                      </div>
                    </div>

                    <label htmlFor="cPhone">Phone</label>
                    <input type="tel" id="cPhone" placeholder="e.g. +20 100 123 4567" autoComplete="tel" value={cPhone} onChange={(e) => setCPhone(e.target.value)} required />

                    <label>Working Hours</label>
                    <div className="form-row">
                      <div>
                        <label className="sub-label" htmlFor="cFromDay">From day</label>
                        <select id="cFromDay" value={cFromDay} onChange={(e) => setCFromDay(e.target.value)}>
                          {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="sub-label" htmlFor="cToDay">To day</label>
                        <select id="cToDay" value={cToDay} onChange={(e) => setCToDay(e.target.value)}>
                          {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="form-row">
                      <div>
                        <label className="sub-label" htmlFor="cOpen">Opens at</label>
                        <input type="time" id="cOpen" value={cOpen} onChange={(e) => setCOpen(e.target.value)} required />
                      </div>
                      <div>
                        <label className="sub-label" htmlFor="cClose">Closes at</label>
                        <input type="time" id="cClose" value={cClose} onChange={(e) => setCClose(e.target.value)} required />
                      </div>
                    </div>

                    <label htmlFor="cMap">Google Maps Link</label>
                    <input type="url" id="cMap" placeholder="https://maps.app.goo.gl/..." value={cMap} onChange={(e) => setCMap(e.target.value)} required />

                    <label>Clinic Photo</label>
                    <div className="photo-upload photo-upload-wide">
                      <div className="photo-preview">
                        {photoPreviews.clinic ? <img src={photoPreviews.clinic} alt="Selected photo" /> : <ImageIcon size={28} />}
                      </div>
                      <label className="photo-btn" htmlFor="cPhoto">Choose photo</label>
                      <input type="file" id="cPhoto" accept="image/png,image/jpeg,image/webp" hidden onChange={wirePhoto('Clinic', 'clinic')} />
                    </div>

                    <label>Proof the Clinic Exists</label>
                    <p className="field-hint">Required. Upload an image of any proof that the clinic exists (license, commercial register, tax card, etc.).</p>
                    <div className="photo-upload photo-upload-wide">
                      <div className="photo-preview">
                        {photoPreviews.clinicProof ? <img src={photoPreviews.clinicProof} alt="Selected photo" /> : <FileCheck size={28} />}
                      </div>
                      <label className="photo-btn" htmlFor="cProof">Choose image</label>
                      <input type="file" id="cProof" accept="image/png,image/jpeg,image/webp" hidden onChange={wirePhoto('ClinicProof', 'clinicProof')} />
                    </div>

                    <button type="submit" className="auth-submit" disabled={busy}>
                      {busy ? 'Adding Clinic...' : 'Add My Clinic →'}
                    </button>
                  </form>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}