const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateProfile,
} = require('../controllers/authController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.patch('/profile', protect, updateProfile);

router.get('/admin-check', protect, authorizeRoles('admin'), (req, res) => {
  res.status(200).json({ message: 'Admin access verified', admin: req.user });
});

module.exports = router;