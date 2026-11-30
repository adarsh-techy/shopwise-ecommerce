const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const roleService = require('../services/roleService');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, jwtSecret, { expiresIn: jwtExpiresIn });

async function present(user) {
  return { ...user.toJSON(), permissions: await roleService.permissionsFor(user.role) };
}

async function register(data) {
  const exists = await User.exists({ email: data.email.toLowerCase() });
  if (exists) throw new AppError('Email is already registered', 409);

  const user = await User.create({ ...data, role: 'customer' });
  return { user: await present(user), token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) throw new AppError('Account is deactivated', 403);
  return { user: await present(user), token: signToken(user) };
}

const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

async function forgotPassword(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !user.isActive) return null;
  const token = crypto.randomBytes(32).toString('hex');
  user.resetTokenHash = hashToken(token);
  user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();
  return token;
}

async function resetPassword(token, password) {
  const user = await User.findOne({
    resetTokenHash: hashToken(token),
    resetTokenExpires: { $gt: new Date() },
  }).select('+resetTokenHash +resetTokenExpires');
  if (!user) throw new AppError('Reset link is invalid or has expired', 400);
  user.password = password;
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
}

async function changePassword(userId, currentPassword, password) {
  const user = await User.findById(userId).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect', 400);
  }
  user.password = password;
  await user.save();
}

module.exports = { register, login, present, forgotPassword, resetPassword, changePassword };
