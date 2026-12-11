const TOKEN_STORAGE_KEY = 'docfinder_token';
const COMPAT_TOKEN_KEY = 'token';
const USER_STORAGE_KEY = 'docfinder_user';
const PATIENT_STORAGE_KEY = 'docfinder_patient';
const SESSION_STORAGE_KEY = 'docfinder_session';

const EXTRA_SESSION_KEYS = ['docfinder_auth_token', 'auth_token'];

export const AUTH_SESSION_KEYS = [
  TOKEN_STORAGE_KEY,
  COMPAT_TOKEN_KEY,
  USER_STORAGE_KEY,
  PATIENT_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  ...EXTRA_SESSION_KEYS,
];

function notifyAuthChange() {
  window.dispatchEvent(new Event('storage'));
  window.dispatchEvent(new Event('docfinder_auth_change'));
}

/**
 * Canonical role used everywhere in the UI.
 * Backend keeps `clinic_manager`; the frontend treats it as `clinic`.
 */
export function normalizeRole(role, fallback = 'patient') {
  const value = String(role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  if (!value) return fallback;
  if (value === 'clinic' || value === 'clinic_manager' || value === 'clinicmanager') {
    return 'clinic';
  }
  return value;
}

function normalizeUser(user) {
  if (!user || typeof user !== 'object') return null;
  const normalized = { ...user, role: normalizeRole(user.role, 'patient') };

  // Sessions stored before multi-admin RBAC shipped have no permission fields.
  // Treat those legacy admin sessions as super admins so the existing admin is
  // not locked out; the next login refreshes the real values from the API.
  if (normalized.role === 'admin') {
    if (typeof normalized.isSuperAdmin !== 'boolean') {
      normalized.isSuperAdmin = true;
    }
    if (!Array.isArray(normalized.permissions)) {
      normalized.permissions = normalized.isSuperAdmin
        ? ['manage_doctors', 'manage_clinics', 'manage_appointments', 'view_analytics', 'manage_admins']
        : [];
    }
  }

  return normalized;
}

export function getAuthToken() {
  try {
    return (
      localStorage.getItem(TOKEN_STORAGE_KEY) ||
      localStorage.getItem(COMPAT_TOKEN_KEY) ||
      localStorage.getItem('docfinder_auth_token') ||
      localStorage.getItem('auth_token') ||
      ''
    );
  } catch {
    return '';
  }
}

export function getStoredUser() {
  try {
    const rawUser =
      localStorage.getItem(USER_STORAGE_KEY) ||
      localStorage.getItem(PATIENT_STORAGE_KEY);
    return rawUser ? normalizeUser(JSON.parse(rawUser)) : null;
  } catch {
    return null;
  }
}

export function getCurrentSession() {
  return getStoredUser();
}

export function saveAuthSession({ user, token } = {}) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.setItem(COMPAT_TOKEN_KEY, token);
    }

    if (user && typeof user === 'object') {
      const normalizedUser = normalizeUser(user);
      const serialized = JSON.stringify(normalizedUser);

      localStorage.setItem(USER_STORAGE_KEY, serialized);

      if (normalizedUser.email) {
        localStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify({
            email: normalizedUser.email,
            role: normalizedUser.role,
          })
        );
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }

      if (normalizedUser.role === 'patient') {
        localStorage.setItem(PATIENT_STORAGE_KEY, serialized);
      } else {
        localStorage.removeItem(PATIENT_STORAGE_KEY);
      }
    }

    notifyAuthChange();
  } catch {
    return;
  }
}

export function isPatientLoggedIn() {
  const user = getStoredUser();
  if (!user) {
    return false;
  }
  return normalizeRole(user.role, 'patient') === 'patient';
}

export function getStoredPatient() {
  const user = getStoredUser();
  if (!user) {
    return null;
  }
  return normalizeRole(user.role, 'patient') === 'patient' ? user : null;
}

export function clearAuthSession() {
  try {
    AUTH_SESSION_KEYS.forEach((key) => localStorage.removeItem(key));
    notifyAuthChange();
  } catch {
    return;
  }
}

// Backwards-compatible alias used by existing pages.
export function clearPatientSession() {
  clearAuthSession();
}

export function requirePatientLogin(navigate, targetPath, extraState = null) {
  if (isPatientLoggedIn()) {
    return true;
  }

  navigate('/login', {
    state: {
      from: targetPath,
      bookingData: extraState,
      authMessage: 'Please sign in or create a patient account to continue.',
    },
  });
  return false;
}
