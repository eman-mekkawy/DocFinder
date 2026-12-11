import { SPECIALTIES, CLINICS, TITLES, readRegistry, writeRegistry } from '../pages/data/docfinderData';
import {
  saveAuthSession,
  normalizeRole,
  clearAuthSession,
  getStoredUser,
} from '../utils/patientAuth';

const USERS_KEY = 'docfinder_users';
const SESSION_KEY = 'docfinder_session';
const BOOKINGS_KEY = 'docfinder_bookings';
const PROFILE_PAGE = '/patient-profile';

const TEXT_BAD = /[<>"]/;
const ROLES = ['Patient', 'Doctor', 'Clinic'];
const COLORS = ['blue', 'green', 'purple', 'red'];

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function getUsers() {
  const users = readJSON(USERS_KEY, []);
  return Array.isArray(users) ? users : [];
}

function saveUsers(users) {
  return writeJSON(USERS_KEY, users);
}

function findUser(email) {
  const target = (email || '').trim().toLowerCase();
  return getUsers().find((u) => (u.email || '').toLowerCase() === target) || null;
}

function publicUser(user) {
  return {
    name: user.name,
    email: user.email,
    role: normalizeRole(user.role, 'patient'),
    phone: user.phone || '',
    avatar: user.avatar || '',
    profileId: user.profileId != null ? user.profileId : null,
    createdAt: user.createdAt || '',
  };
}

function checkAccount(name, email, password, nameLabel) {
  if (!name || !email || !password) return 'Please fill in all fields.';
  if (TEXT_BAD.test(name)) return `${nameLabel} cannot contain the characters < > or quotes.`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (findUser(email)) return 'This email is already registered. Please sign in instead.';
  return '';
}

function createUser(user) {
  const users = getUsers();
  users.push(user);
  if (!saveUsers(users)) {
    return { ok: false, error: 'Could not save your account. Your browser storage may be full.' };
  }
  syncAppSession(user);
  return { ok: true, user: publicUser(user) };
}

function syncAppSession(user) {
  const role = normalizeRole(user.role, 'patient');
  saveAuthSession({
    user: {
      name: user.name,
      email: user.email,
      role,
      phone: user.phone || '',
      avatar: user.avatar || '',
      createdAt: user.createdAt || '',
      profileId: user.profileId != null ? user.profileId : null,
    },
  });
}

export function signup(data) {
  const name = (data.name || '').trim().replace(/\s+/g, ' ');
  const email = (data.email || '').trim();
  const password = data.password || '';

  const problem = checkAccount(name, email, password, 'Name');
  if (problem) return { ok: false, error: problem };
  if (name.split(' ').length < 2) {
    return { ok: false, error: "Please enter your full name (first and father's name)." };
  }

  return createUser({
    name,
    email,
    password,
    role: 'Patient',
    phone: '',
    avatar: data.avatar || '',
    createdAt: new Date().toISOString(),
  });
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function isMapsUrl(value) {
  if (!isHttpsUrl(value)) return false;
  const host = new URL(value).hostname.toLowerCase();
  return /(^|\.)google\.[a-z.]+$/.test(host) || /(^|\.)goo\.gl$/.test(host) || /(^|\.)maps\.app\.goo\.gl$/.test(host);
}

function validPhone(value) {
  const digits = String(value || '').replace(/[\s\-()]/g, '');
  return /^\+?\d{8,15}$/.test(digits);
}

export function registerDoctor(data, clinics, specialties) {
  const D = {
    clinics: clinics || CLINICS,
    specialties: specialties || SPECIALTIES,
    doctors: [...(readRegistry().doctors || [])],
  };

  const name = (data.name || '').trim().replace(/\s+/g, ' ');
  const email = (data.email || '').trim();
  const password = data.password || '';

  const problem = checkAccount(name, email, password, 'Name');
  if (problem) return { ok: false, error: problem };
  if (name.replace(/^dr\.?\s*/i, '').split(' ').length < 2) {
    return { ok: false, error: 'Please enter your full name (first and last name).' };
  }

  const specialty = data.specialty || '';
  const spec = D.specialties.filter((s) => s.name === specialty)[0];
  if (!spec) return { ok: false, error: 'Please choose your specialty.' };

  const clinic = D.clinics.filter((c) => String(c.id) === String(data.clinicId))[0];
  if (!clinic) return { ok: false, error: 'Please choose the clinic you work in.' };

  if (data.gender !== 'male' && data.gender !== 'female') {
    return { ok: false, error: 'Please choose your gender.' };
  }

  const experience = Number(data.experience);
  if (data.experience === '' || !isFinite(experience) || experience < 0 || experience > 60 || Math.floor(experience) !== experience) {
    return { ok: false, error: 'Years of experience must be a whole number between 0 and 60.' };
  }

  const price = Number(data.price);
  if (data.price === '' || !isFinite(price) || price < 1 || price > 100000 || Math.floor(price) !== price) {
    return { ok: false, error: 'Consultation fee must be a whole number in EGP (for example 300).' };
  }

  const duration = Number(data.duration);
  if (!isFinite(duration) || duration < 10 || duration > 180) {
    return { ok: false, error: 'Please choose the consultation duration.' };
  }

  const languages = Array.isArray(data.languages) ? data.languages : [];
  if (!languages.length) return { ok: false, error: 'Please choose at least one language you speak.' };

  const tags = String(data.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  if (!tags.length) return { ok: false, error: 'Please add at least one service or condition you treat (comma separated).' };
  if (tags.length > 6) return { ok: false, error: 'Please add no more than 6 services.' };
  if (tags.some((t) => TEXT_BAD.test(t) || t.length > 30)) {
    return { ok: false, error: 'Each service must be under 30 characters, without < > or quotes.' };
  }

  const about = String(data.about || '').trim().replace(/\s+/g, ' ');
  if (about.length < 40) return { ok: false, error: 'Please write at least 40 characters in the About section.' };
  if (about.length > 600) return { ok: false, error: 'The About section must be 600 characters or less.' };
  if (TEXT_BAD.test(about)) return { ok: false, error: 'The About section cannot contain the characters < > or quotes.' };

  if (!data.photo) return { ok: false, error: 'Please upload your photo.' };
  if (!data.proof) return { ok: false, error: 'Please upload an image of your graduation certificate.' };

  const displayName = /^dr\.?\s/i.test(name) ? name.replace(/^dr\.?\s*/i, 'Dr. ') : `Dr. ${name}`;

  const reg = readRegistry();
  const existingIds = [...CLINICS.map((c) => c.id), ...reg.doctors.map((d) => d.id)];
  let maxId = -1;
  existingIds.forEach((id) => { if (Number(id) > maxId) maxId = Number(id); });

  const doctor = {
    id: maxId + 1,
    name: displayName,
    specialty,
    title: TITLES[specialty] || specialty,
    gender: data.gender,
    clinic: clinic.name,
    clinicId: clinic.id,
    city: clinic.city || 'Cairo',
    rating: 0,
    reviews: 0,
    experience,
    price,
    duration,
    tags,
    slots: ['today', 'week', 'next'],
    image: data.photo,
    languages,
    about,
    proof: data.proof,
    ownerEmail: email.toLowerCase(),
  };

  reg.doctors.push(doctor);
  if (!writeRegistry(reg)) {
    return { ok: false, error: 'Could not save your profile. Try smaller images.' };
  }

  const res = createUser({
    name: displayName,
    email,
    password,
    role: 'Doctor',
    phone: '',
    avatar: data.photo,
    profileId: doctor.id,
    createdAt: new Date().toISOString(),
  });

  if (!res.ok) {
    reg.doctors.pop();
    writeRegistry(reg);
    return res;
  }

  return res;
}

export function registerClinic(data, clinics) {
  const allClinics = clinics || CLINICS;

  const name = (data.name || '').trim().replace(/\s+/g, ' ');
  const email = (data.email || '').trim();
  const password = data.password || '';

  const problem = checkAccount(name, email, password, 'Clinic name');
  if (problem) return { ok: false, error: problem };
  if (name.length < 3) return { ok: false, error: 'Please enter the full clinic name.' };
  if (allClinics.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: 'A clinic with this name already exists on DocFinder.' };
  }

  const address = String(data.address || '').trim().replace(/\s+/g, ' ');
  const area = String(data.area || '').trim().replace(/\s+/g, ' ');
  if (address.length < 5) return { ok: false, error: "Please enter the clinic's street address." };
  if (area.length < 2) return { ok: false, error: "Please enter the clinic's area (for example Nasr City)." };
  if (TEXT_BAD.test(address) || TEXT_BAD.test(area)) {
    return { ok: false, error: 'Address and area cannot contain the characters < > or quotes.' };
  }
  if (!validPhone(data.phone)) return { ok: false, error: 'Please enter a valid phone number.' };
  if (!data.hours) return { ok: false, error: 'Please set the working hours.' };
  if (!data.photo) return { ok: false, error: 'Please upload a photo of the clinic.' };
  if (!data.proof) return { ok: false, error: 'Please upload an image that proves the clinic exists.' };
  if (!isMapsUrl(String(data.mapUrl || '').trim())) {
    return { ok: false, error: 'Please paste a valid Google Maps link (it must start with https://).' };
  }

  const reg = readRegistry();
  let maxId = -1;
  [...allClinics.map((c) => c.id), ...reg.clinics.map((c) => c.id)].forEach((id) => { if (Number(id) > maxId) maxId = Number(id); });

  const clinic = {
    id: maxId + 1,
    name,
    city: 'Cairo',
    area,
    address,
    rating: 0,
    reviews: 0,
    image: data.photo,
    color: COLORS[(allClinics.length + reg.clinics.length) % COLORS.length],
    phone: String(data.phone).trim(),
    hours: data.hours,
    mapUrl: String(data.mapUrl).trim(),
    proof: data.proof,
    ownerEmail: email.toLowerCase(),
  };

  reg.clinics.push(clinic);
  if (!writeRegistry(reg)) {
    return { ok: false, error: 'Could not save the clinic. Try smaller images.' };
  }

  const res = createUser({
    name,
    email,
    password,
    role: 'Clinic',
    phone: clinic.phone,
    avatar: data.photo,
    profileId: clinic.id,
    createdAt: new Date().toISOString(),
  });

  if (!res.ok) {
    reg.clinics.pop();
    writeRegistry(reg);
    return res;
  }

  return res;
}

export function profileUrl(user) {
  const role = normalizeRole(user && user.role, '');
  if (role === 'doctor' && user.profileId != null) return `/doctors/${user.profileId}`;
  if (role === 'clinic') return '/clinic/dashboard';
  return PROFILE_PAGE;
}

export function readImage(file, callback) {
  if (!file) { callback('', ''); return; }
  if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)) {
    callback('', 'Please choose a JPG, PNG or WebP image.');
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    callback('', 'The image is too large (max 8 MB).');
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => callback('', 'Could not read this image.');
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => callback('', 'Could not read this image.');
    img.onload = () => {
      const max = 640;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.82), '');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export function login(email, password, role) {
  const cleanEmail = (email || '').trim();
  if (!cleanEmail || !password) return { ok: false, error: 'Please fill in all fields.' };
  const user = findUser(cleanEmail);
  if (!user) return { ok: false, error: 'No account found with this email. Please sign up first.' };
  if (user.password !== password) return { ok: false, error: 'Incorrect password. Please try again.' };
  if (role && normalizeRole(user.role, 'patient') !== normalizeRole(role, 'patient')) {
    return { ok: false, error: `This email is registered as a ${user.role} account. Please select ${user.role} to sign in.` };
  }
  syncAppSession(user);
  return { ok: true, user: publicUser(user) };
}

export function logout() {
  clearAuthSession();
}

export function getSession() {
  // API-authenticated users live in the shared session; fall back to the
  // legacy local registry for accounts created by docfinderAuth itself.
  const storedUser = getStoredUser();
  if (storedUser) return storedUser;

  const session = readJSON(SESSION_KEY, null);
  if (!session || !session.email) return null;
  const user = findUser(session.email);
  if (!user) {
    logout();
    return null;
  }
  return publicUser(user);
}

export function updateProfile(email, patch) {
  const users = getUsers();
  const target = (email || '').toLowerCase();
  for (let i = 0; i < users.length; i++) {
    if ((users[i].email || '').toLowerCase() === target) {
      if (patch.name != null) users[i].name = String(patch.name).trim() || users[i].name;
      if (patch.phone != null) users[i].phone = String(patch.phone).trim();
      if (patch.avatar != null) users[i].avatar = patch.avatar;
      saveUsers(users);
      syncAppSession(users[i]);
      return { ok: true, user: publicUser(users[i]) };
    }
  }
  return { ok: false, error: 'User not found.' };
}

export function getBookings(email) {
  let all = readJSON(BOOKINGS_KEY, []);
  if (!Array.isArray(all)) all = [];
  if (!email) return all;
  const target = email.toLowerCase();
  return all.filter((b) => (b.userEmail || '').toLowerCase() === target);
}

export function addBooking(booking) {
  const all = getBookings();
  const record = {
    ...booking,
    id: `bk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: 'Upcoming',
    createdAt: new Date().toISOString(),
  };
  all.push(record);
  writeJSON(BOOKINGS_KEY, all);
  return record;
}

export function cancelBooking(id, email) {
  const all = getBookings();
  for (let i = 0; i < all.length; i++) {
    if (all[i].id === id && (all[i].userEmail || '').toLowerCase() === (email || '').toLowerCase()) {
      all[i].status = 'Cancelled';
      writeJSON(BOOKINGS_KEY, all);
      return true;
    }
  }
  return false;
}

export function initialsOf(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0].charAt(0);
  const second = parts.length > 1 ? parts[1].charAt(0) : '';
  return (first + second).toUpperCase();
}

export const ROLE_OPTIONS = ROLES;

