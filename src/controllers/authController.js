const authService = require('../services/authService');
const User = require('../models/User');
const { env } = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');

exports.register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.register(req.body);
  res.status(201).json({ success: true, data: { user, token } });
});

exports.login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);
  res.json({ success: true, data: { user, token } });
});

exports.getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await authService.present(req.user) });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { currentPassword, password, ...fields } = req.body;
  if (password) await authService.changePassword(req.user._id, currentPassword, password);
  const user = await User.findById(req.user._id);
  Object.assign(user, fields);
  await user.save();
  res.json({ success: true, data: await authService.present(user) });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const token = await authService.forgotPassword(req.body.email);
  const body = { success: true, message: 'If that email is registered, a reset link has been prepared' };
  if (token && env !== 'production') {
    if (env === 'development') console.log(`Password reset token for ${req.body.email}: ${token}`);
    body.data = { resetToken: token };
  }
  res.json(body);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body.token, req.body.password);
  res.json({ success: true, message: 'Password updated. You can log in now' });
});
