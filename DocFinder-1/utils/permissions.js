// Permissions that can be granted to non-super admin accounts. Super admins
// bypass this list entirely, so keeping it centralized avoids drift between the
// API, the seed script, and the admin team UI.
const ADMIN_PERMISSIONS = [
  'manage_doctors',
  'manage_clinics',
  'manage_appointments',
  'view_analytics',
  'manage_admins',
];

function normalizePermissions(value) {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(ADMIN_PERMISSIONS);
  return [
    ...new Set(
      value
        .map((permission) => String(permission || '').trim())
        .filter((permission) => allowed.has(permission))
    ),
  ];
}

function hasAdminPermission(user, permission) {
  if (!user || user.role !== 'admin') return false;
  if (user.isSuperAdmin) return true;
  return (
    Array.isArray(user.permissions) && user.permissions.includes(permission)
  );
}

module.exports = {
  ADMIN_PERMISSIONS,
  normalizePermissions,
  hasAdminPermission,
};
