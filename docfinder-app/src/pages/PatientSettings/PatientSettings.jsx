import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  PieChart,
  CalendarDays,
  FileText,
  Heart,
  Star,
  Settings,
  SlidersHorizontal,
  Lock,
  Check,
  LogOut,
  AlertCircle,
  Stethoscope,
  Droplets,
  Activity,
  ArrowUpRight,
  Eye,
  EyeOff,
  Camera,
  RotateCcw,
} from 'lucide-react';
import '../../styles/style.css';
import { resolveImageSrc } from '../../services/catalogApi';
import {
  getStoredPatient,
  saveAuthSession,
  clearAuthSession,
} from '../../utils/patientAuth';
import { PATIENT_AVATAR_FALLBACK } from '../../utils/patientView';

const sidebarLinks = [
  { label: 'Dashboard', to: '/patient-dashboard', icon: PieChart },
  { label: 'My Appointments', to: '/patient-appointments', icon: CalendarDays },
  { label: 'Medical Records', to: '/medical-records', icon: FileText },
  { label: 'Favorite Doctors', to: '/favorites', icon: Heart },
  { label: 'Reviews', to: '/reviews-activity', icon: Star },
  {
    label: 'Health Preferences',
    to: '/settings?tab=preferences',
    icon: SlidersHorizontal,
    tab: 'preferences',
  },
  {
    label: 'Settings',
    to: '/settings?tab=account',
    icon: Settings,
    tab: 'account',
  },
];

const PREFERENCES_KEY = 'docfinder_patient_preferences';

function readStoredPreferences(email) {
  if (!email) return {};
  try {
    const all = JSON.parse(localStorage.getItem(PREFERENCES_KEY));
    if (all && typeof all === 'object' && !Array.isArray(all)) {
      return all[email] && typeof all[email] === 'object' ? all[email] : {};
    }
    return {};
  } catch {
    return {};
  }
}

function buildInitialPreferences(savedPatient) {
  const fromStorage = readStoredPreferences(savedPatient?.email);
  return {
    allergies: fromStorage.allergies ?? savedPatient?.allergies ?? '',
    preferredSpecialty:
      fromStorage.preferredSpecialty ?? savedPatient?.preferredSpecialty ?? '',
    bloodType: fromStorage.bloodType ?? savedPatient?.bloodType ?? '',
    chronicConditions:
      fromStorage.chronicConditions ?? savedPatient?.chronicConditions ?? '',
  };
}

function writePreferences(email, patch) {
  if (!email) return;
  try {
    const all = JSON.parse(localStorage.getItem(PREFERENCES_KEY));
    const map = all && typeof all === 'object' && !Array.isArray(all) ? all : {};
    map[email] = { ...(map[email] || {}), ...patch };
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(map));
  } catch {
    return;
  }
}

function notifyProfileUpdated() {
  try {
    window.dispatchEvent(new Event('docfinder:profile-updated'));
    window.dispatchEvent(new Event('storage'));
  } catch {
    return;
  }
}

export default function PatientSettings() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const savedPatient = getStoredPatient();
  const isAuthenticated = Boolean(savedPatient);

  const activeTab = searchParams.get('tab') === 'account' ? 'account' : 'preferences';

  const [profileData, setProfileData] = useState(() => ({
    name: savedPatient?.name || '',
    email: savedPatient?.email || '',
    phone: savedPatient?.phone || '',
    avatar: savedPatient?.avatar || '',
    ...buildInitialPreferences(savedPatient),
  }));

  const [editingField, setEditingField] = useState(null);
  const [draftValue, setDraftValue] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savedNotice, setSavedNotice] = useState(null);

  useEffect(() => {
    queueMicrotask(() => {
      setEditingField(null);
      setDraftValue('');
      setShowPassword(false);
      setSavedNotice(null);
    });
  }, [activeTab]);

  const startEdit = (fieldKey, currentVal) => {
    setEditingField(fieldKey);
    setDraftValue(currentVal || '');
    setShowPassword(false);
    setSavedNotice(null);
  };

  const cancelEdit = () => {
    setEditingField(null);
    setDraftValue('');
    setShowPassword(false);
    setSavedNotice(null);
  };

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setSavedNotice({
        type: 'error',
        text: 'Please choose a valid image file.',
      });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const nextAvatar = typeof reader.result === 'string' ? reader.result : '';
      const updated = { ...profileData, avatar: nextAvatar };
      setProfileData(updated);
      setSavedNotice({
        type: 'success',
        text: 'Profile photo updated.',
      });

      if (savedPatient) {
        saveAuthSession({ user: { ...savedPatient, ...updated } });
        notifyProfileUpdated();
      }
      e.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleResetAvatar = () => {
    const updated = { ...profileData, avatar: '' };
    setProfileData(updated);
    setSavedNotice({
      type: 'success',
      text: 'Default avatar restored.',
    });

    if (savedPatient) {
      saveAuthSession({ user: { ...savedPatient, avatar: '' } });
      notifyProfileUpdated();
    }
  };

  const saveEdit = (fieldKey) => {
    const value = draftValue.trim();

    if (fieldKey === 'password') {
      if (!value || value.length < 6) {
        setSavedNotice({
          type: 'error',
          text: 'Please enter a password with at least 6 characters.',
        });
        return;
      }
      setEditingField(null);
      setDraftValue('');
      setShowPassword(false);
      setSavedNotice({
        type: 'success',
        text: 'Password updated successfully.',
      });
      return;
    }

    if (fieldKey === 'name' && !value) {
      setSavedNotice({
        type: 'error',
        text: 'Please enter your name.',
      });
      return;
    }

    if (
      fieldKey === 'allergies' ||
      fieldKey === 'preferredSpecialty' ||
      fieldKey === 'bloodType' ||
      fieldKey === 'chronicConditions'
    ) {
      const updatedPrefs = { ...profileData, [fieldKey]: value };
      setProfileData(updatedPrefs);
      writePreferences(savedPatient?.email, { [fieldKey]: value });
      setEditingField(null);
      setDraftValue('');
      setSavedNotice({
        type: 'success',
        text: 'Health preference saved.',
      });

      if (savedPatient) {
        saveAuthSession({ user: { ...savedPatient, ...updatedPrefs } });
        notifyProfileUpdated();
      }
      return;
    }

    const updated = { ...profileData, [fieldKey]: value };
    setProfileData(updated);
    setEditingField(null);
    setDraftValue('');
    setSavedNotice({
      type: 'success',
      text: 'Changes saved.',
    });

    if (savedPatient) {
      saveAuthSession({ user: { ...savedPatient, ...updated } });
      notifyProfileUpdated();
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  const completedCount = [
    profileData.allergies,
    profileData.preferredSpecialty,
    profileData.bloodType,
    profileData.chronicConditions,
  ].filter((item) => Boolean(String(item || '').trim())).length;

  const preferenceFields = [
    {
      key: 'allergies',
      label: 'Known Allergies',
      placeholder: 'e.g. Penicillin, Peanuts, Dust',
      emptyLabel: 'Not provided',
      icon: AlertCircle,
    },
    {
      key: 'preferredSpecialty',
      label: 'Preferred Specialty',
      placeholder: 'e.g. Dental, Cardiology, Dermatology',
      emptyLabel: 'Not specified',
      icon: Stethoscope,
    },
    {
      key: 'bloodType',
      label: 'Blood Type',
      placeholder: 'e.g. A+, O-, AB+',
      emptyLabel: 'Not provided',
      icon: Droplets,
    },
    {
      key: 'chronicConditions',
      label: 'Chronic Conditions',
      placeholder: 'e.g. Diabetes, Hypertension, Asthma',
      emptyLabel: 'Not provided',
      icon: Activity,
    },
  ];

  const resolvedAvatar = resolveImageSrc(profileData.avatar, PATIENT_AVATAR_FALLBACK);

  if (!isAuthenticated) {
    return (
      <main className="ps-page">
        <div className="container py-5 pd-container-xl">
          <div className="card custom-card ps-auth-box p-4 p-md-5 text-center mx-auto">
            <div className="ps-auth-icon mx-auto mb-3">
              <Lock size={28} />
            </div>
            <h2 className="fw-bold ps-navy mb-2">Sign In to Manage Settings</h2>
            <p className="text-muted mb-4">
              You can browse doctors and clinics freely. Sign in to update your health
              preferences and account settings.
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Link
                to="/login"
                state={{ from: '/settings' }}
                className="btn btn-teal px-4 py-2"
              >
                Login
              </Link>
              <Link
                to="/signup"
                state={{ from: '/settings' }}
                className="btn btn-outline-secondary px-4 py-2"
              >
                Sign Up
              </Link>
              <Link
                to="/doctors"
                className="btn btn-link text-decoration-none ps-teal fw-semibold"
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
    <main className="ps-page">
      <div className="container py-4 pd-container-xl">
        <div className="row g-4">
          <div className="col-lg-3">
            <div className="card custom-card p-3 mb-4 text-center">
              <img
                src={resolvedAvatar}
                className="rounded-circle mx-auto mb-3 border shadow-sm"
                width="90"
                height="90"
                alt={profileData.name || 'Patient'}
                style={{ objectFit: 'cover' }}
              />
              <h5 className="fw-bold ps-navy mb-1">{profileData.name || 'Patient'}</h5>
              <p className="text-muted small mb-3">
                {profileData.email || 'DocFinder Patient'}
              </p>
              <hr className="text-muted opacity-25" />

              <div className="sidebar-nav text-start">
                {sidebarLinks.map((item) => {
                  const IconComp = item.icon;
                  const isActive = item.tab ? item.tab === activeTab : Boolean(item.active);
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      className={isActive ? 'active' : ''}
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
              <h2 className="fw-bold ps-navy mb-1">
                {activeTab === 'preferences' ? 'Health Preferences' : 'Account Settings'}
              </h2>
              <p className="text-muted small mb-0">
                {activeTab === 'preferences'
                  ? 'Manage your health information and preferences.'
                  : 'Manage your account details.'}
              </p>
            </div>

            <div className="d-flex gap-2 mb-4 flex-wrap">
              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'preferences' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => navigate('/settings?tab=preferences')}
              >
                Health Preferences
              </button>
              <button
                type="button"
                className={`btn px-4 py-2 ${
                  activeTab === 'account' ? 'btn-teal' : 'btn-outline-secondary'
                }`}
                onClick={() => navigate('/settings?tab=account')}
              >
                Account Settings
              </button>
            </div>

            {savedNotice && (
              <div className={`pa-notice is-${savedNotice.type} mb-3`} role="status">
                {savedNotice.type === 'success' ? (
                  <Check size={15} />
                ) : (
                  <AlertCircle size={15} />
                )}
                <span>{savedNotice.text}</span>
              </div>
            )}

            <div className="row g-4">
              <div className="col-lg-8">
                {activeTab === 'preferences' ? (
                  <div className="card custom-card p-4">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                      <h5 className="fw-bold ps-navy mb-0">Health Information</h5>
                      <span className="badge rounded-pill bg-light text-dark border px-3 py-2 fw-medium">
                        {completedCount}/4 Completed
                      </span>
                    </div>

                    {preferenceFields.map((field, index) => {
                      const FieldIcon = field.icon;
                      const currentVal = profileData[field.key] || '';
                      const isEditing = editingField === field.key;
                      const isLast = index === preferenceFields.length - 1;

                      return (
                        <div
                          key={field.key}
                          className={`mb-3 ${!isLast ? 'pb-3 border-bottom' : ''}`}
                        >
                          <div className="d-flex align-items-center gap-2 text-muted small mb-1">
                            <FieldIcon size={14} className="ps-teal" />
                            <span>{field.label}</span>
                          </div>

                          {isEditing ? (
                            <div className="d-flex gap-2 flex-wrap">
                              <input
                                type="text"
                                className="form-control form-control-sm flex-grow-1"
                                value={draftValue}
                                placeholder={field.placeholder}
                                onChange={(e) => setDraftValue(e.target.value)}
                              />
                              <button
                                type="button"
                                className="btn btn-teal btn-sm px-3"
                                onClick={() => saveEdit(field.key)}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm px-3"
                                onClick={cancelEdit}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="d-flex justify-content-between align-items-center gap-2">
                              <div>
                                <span className="fw-semibold ps-navy d-block">
                                  {currentVal || field.emptyLabel}
                                </span>
                                {field.key === 'preferredSpecialty' && currentVal && (
                                  <Link
                                    to={`/doctors?specialty=${encodeURIComponent(currentVal)}`}
                                    className="small ps-teal text-decoration-none d-inline-flex align-items-center gap-1 mt-1"
                                  >
                                    <span>Browse {currentVal} Doctors</span>
                                    <ArrowUpRight size={13} />
                                  </Link>
                                )}
                              </div>
                              <button
                                type="button"
                                className="ps-edit-link"
                                onClick={() => startEdit(field.key, currentVal)}
                              >
                                Edit
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="card custom-card p-4">
                    <h5 className="fw-bold ps-navy mb-3">Account Settings</h5>

                    <div className="mb-3 pb-3 border-bottom">
                      <span className="text-muted small d-block mb-2">Profile Photo</span>
                      <div className="d-flex align-items-center gap-3 flex-wrap">
                        <img
                          src={resolvedAvatar}
                          width="64"
                          height="64"
                          className="rounded-circle border shadow-sm"
                          alt={profileData.name || 'Patient'}
                          style={{ objectFit: 'cover' }}
                        />
                        <div className="d-flex gap-2 flex-wrap">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="d-none"
                            onChange={handleAvatarFileChange}
                          />
                          <button
                            type="button"
                            className="btn btn-teal btn-sm px-3 d-inline-flex align-items-center gap-1"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Camera size={14} />
                            <span>Change Photo</span>
                          </button>
                          {profileData.avatar && (
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm px-3 d-inline-flex align-items-center gap-1"
                              onClick={handleResetAvatar}
                            >
                              <RotateCcw size={14} />
                              <span>Use Avatar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mb-3 pb-3 border-bottom">
                      <span className="text-muted small d-block mb-1">Full Name</span>
                      {editingField === 'name' ? (
                        <div className="d-flex gap-2 flex-wrap">
                          <input
                            type="text"
                            className="form-control form-control-sm flex-grow-1"
                            value={draftValue}
                            placeholder="Enter your name"
                            onChange={(e) => setDraftValue(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-teal btn-sm px-3"
                            onClick={() => saveEdit('name')}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm px-3"
                            onClick={cancelEdit}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="fw-semibold ps-navy">
                            {profileData.name || 'Not provided'}
                          </span>
                          <button
                            type="button"
                            className="ps-edit-link"
                            onClick={() => startEdit('name', profileData.name)}
                          >
                            Edit
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mb-3 pb-3 border-bottom">
                      <span className="text-muted small d-block mb-1">Email Address</span>
                      <span className="fw-semibold ps-navy">
                        {profileData.email || 'Not provided'}
                      </span>
                    </div>

                    <div className="mb-2">
                      <span className="text-muted small d-block mb-1">Password</span>
                      {editingField === 'password' ? (
                        <div className="d-flex gap-2 flex-wrap align-items-center">
                          <div className="position-relative flex-grow-1">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              className="form-control form-control-sm pe-5"
                              placeholder="New password (min 6 chars)"
                              value={draftValue}
                              onChange={(e) => setDraftValue(e.target.value)}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              className="btn btn-link p-0 position-absolute top-50 end-0 translate-middle-y me-2 text-secondary d-inline-flex align-items-center"
                            >
                              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn-teal btn-sm px-3"
                            onClick={() => saveEdit('password')}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm px-3"
                            onClick={cancelEdit}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="fw-semibold ps-navy">&bull;&bull;&bull;&bull;&bull;&bull;&bull;</span>
                          <button
                            type="button"
                            className="ps-edit-link"
                            onClick={() => startEdit('password', '')}
                          >
                            Change
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}