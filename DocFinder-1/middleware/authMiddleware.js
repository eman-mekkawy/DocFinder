const jwt = require('jsonwebtoken');
const User = require('../models/users/User');
const { hasAdminPermission } = require('../utils/permissions');

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Not authorized, token missing' });
    }

    const token = authHeader.split(' ')[1];
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ error: 'JWT_SECRET is missing in .env' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).lean();

    if (!user) {
      return res.status(401).json({ error: 'User no longer exists' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

async function optionalProtect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ') || !process.env.JWT_SECRET) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).lean();
    if (user) {
      req.user = user;
    }
  } catch (err) {
    // Public routes proceed anonymously when no valid token is supplied.
  }
  next();
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Access denied for your role',
      });
    }
    next();
  };
}

/**
 * Restricts an admin route to accounts with a specific granular permission.
 * Super admins always pass. Non-admin roles are rejected so this middleware
 * cannot accidentally grant access to patients/doctors/managers.
 */
function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authorized' });
    }
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied for your role' });
    }
    if (!hasAdminPermission(req.user, permission)) {
      return res.status(403).json({
        error: `Access denied: ${permission} permission required`,
      });
    }
    next();
  };
}

module.exports = { protect, optionalProtect, authorizeRoles, requirePermission };