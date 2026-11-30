const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, jwtSecret, { expiresIn: jwtExpiresIn });

async function register(data) {
  const exists = await User.exists({ email: data.email.toLowerCase() });
  if (exists) throw new AppError('Email is already registered', 409);

  // role is never taken from the request, public signups are always customers
  const user = await User.create({ ...data, role: 'customer' });
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  // same message for unknown email and wrong password
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) throw new AppError('Account is deactivated', 403);
  return { user, token: signToken(user) };
}

module.exports = { register, login };
