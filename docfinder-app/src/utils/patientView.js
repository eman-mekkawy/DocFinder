import { resolveImageSrc } from '../services/catalogApi';

export const PATIENT_AVATAR_FALLBACK = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="64" fill="#E6F5F6"/><circle cx="64" cy="50" r="23" fill="#163452"/><path d="M18 128c0-25 21-42 46-42s46 17 46 42z" fill="#0D9488"/></svg>'
)}`;

export function resolvePatientId(user) {
  const raw = user?.profileId ?? user?.id ?? user?._id ?? user?.patientId;
  return raw == null ? '' : String(raw);
}

export function buildPatientView(user) {
  if (!user) return null;
  return {
    ...user,
    name: user.name || 'Patient',
    patientId: resolvePatientId(user),
    subtitle: user.email || 'DocFinder Patient',
    avatar: resolveImageSrc(user.avatar, PATIENT_AVATAR_FALLBACK),
  };
}
