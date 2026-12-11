const User = require('../models/users/User');

async function findUserByEmail(email) {
  if (!email) return null;
  return User.findOne({ email: email.toLowerCase().trim() }).lean();
}

async function findUserByEmailWithPassword(email) {
  if (!email) return null;
  return User.findOne({ email: email.toLowerCase().trim() }).select('+password');
}

async function findUserById(id) {
  if (!id) return null;
  return User.findById(id).lean();
}

async function createUser(userData) {
  return User.create(userData);
}

async function updateUserById(id, updates) {
  return User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  }).lean();
}

async function getAllUsers() {
  return User.find({}).sort({ createdAt: -1 }).lean();
}

async function findAdmins() {
  return User.find({ role: 'admin' }).sort({ createdAt: 1 }).lean();
}

async function deleteUserById(id) {
  if (!id) return null;
  return User.findByIdAndDelete(id).lean();
}

module.exports = {
  findUserByEmail,
  findUserByEmailWithPassword,
  findUserById,
  createUser,
  updateUserById,
  getAllUsers,
  findAdmins,
  deleteUserById,
};