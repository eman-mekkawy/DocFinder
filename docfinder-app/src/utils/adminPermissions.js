// Keep in sync with DocFinder-1/utils/permissions.js. The frontend uses these
// values to hide sections a sub-admin cannot use; the API still enforces every
// permission server-side, so this is a UX layer only.
export const ADMIN_PERMISSIONS = [
  'manage_doctors',
  'manage_clinics',
  'manage_appointments',
  'view_analytics',
  'manage_admins',
];

export const PERMISSION_LABELS = {
  manage_doctors: 'Doctors & approvals',
  manage_clinics: 'Clinics',
  manage_appointments: 'Appointments',
  view_analytics: 'Analytics & revenue',
  manage_admins: 'Admin team',
};

export function hasAdminPermission(user, permission) {
  if (!user || user.role !== 'admin') return false;
  if (user.isSuperAdmin) return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}
