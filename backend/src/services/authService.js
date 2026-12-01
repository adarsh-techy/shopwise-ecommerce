const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role, v: user.tokenVersion || 0 }, jwtSecret, {
    algorithm: 'HS256',
    expiresIn: jwtExpiresIn,
  });

function present(user) {
  return user.toJSON();
}

async function register(data) {
  const exists = await User.exists({ email: data.email.toLowerCase() });
  if (exists) throw new AppError('Email is already registered', 409);

  return User.create({ ...data, role: 'customer' });
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) throw new AppError('Account is deactivated', 403);
  return user;
}

const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

async function forgotPassword(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !user.isActive) return null;
  const token = crypto.randomBytes(32).toString('hex');
  user.resetTokenHash = hashToken(token);
  user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();
  return { token, user };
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
  return user._id;
}

async function updateProfile(userId, { currentPassword, password, email, ...fields }) {
  const user = await User.findById(userId).select('+password');
  if (!user) throw new AppError('User no longer exists', 401);

  if (user.mustChangePassword && !password) {
    throw new AppError('Set your own password before changing anything else', 403);
  }
  const newEmail = email && email.toLowerCase() !== user.email ? email.toLowerCase() : null;
  if (password || newEmail) {
    if (!currentPassword) {
      throw new AppError('Enter your current password to change your email or password', 400);
    }
    if (!(await user.comparePassword(currentPassword))) {
      throw new AppError('Current password is incorrect', 400);
    }
  }
  if (newEmail) {
    if (await User.exists({ email: newEmail, _id: { $ne: user._id } })) {
      throw new AppError('Email is already registered', 409);
    }
    user.email = newEmail;
  }
  if (password) {
    if (password === currentPassword) throw new AppError('Choose a new password, different from the current one', 400);
    user.password = password;
    user.mustChangePassword = false;
  }
  Object.assign(user, fields);
  await user.save();
  return { user, passwordChanged: Boolean(password) };
}

module.exports = { register, login, present, signToken, forgotPassword, resetPassword, updateProfile };
