const authService = require('../services/authService');
const sessionService = require('../services/sessionService');
const mailService = require('../services/mailService');
const razorpay = require('../services/razorpayService');
const AppError = require('../utils/AppError');
const { exposeResetToken, refreshDays, cookieSameSite, cookieSecure } = require('../config/env');
const { readCookie } = require('../utils/cookies');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/auditService');

const userRef = (u) => ({ type: 'user', id: u._id, label: `${u.name} (${u.email})` });
const asActor = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

const REFRESH_COOKIE = 'sw_refresh';
const cookieOptions = { httpOnly: true, secure: cookieSecure, sameSite: cookieSameSite, path: '/api/auth' };
const meta = (req) => ({ userAgent: req.get('user-agent') || '', ip: req.ip || '' });

function sendSession(res, status, { user, token, refreshToken }) {
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: refreshDays * 24 * 60 * 60 * 1000 });
  res.status(status).json({ success: true, data: { user, token } });
}

exports.register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  sendSession(res, 201, await sessionService.start(user, meta(req)));
});

exports.login = asyncHandler(async (req, res) => {
  let user;
  try {
    user = await authService.login(req.body);
  } catch (err) {
    if (err.statusCode === 401 || err.statusCode === 403) {
      const email = String(req.body.email || '').toLowerCase().slice(0, 200);
      audit.record(req, { action: 'auth.login_failed', outcome: 'failure', entity: { type: 'user', label: email }, message: err.message });
    }
    throw err;
  }
  sendSession(res, 200, await sessionService.start(user, meta(req)));
  audit.record(req, { action: 'auth.login', actor: asActor(user), entity: userRef(user) });
});

exports.refresh = asyncHandler(async (req, res) => {
  try {
    sendSession(res, 200, await sessionService.rotate(readCookie(req, REFRESH_COOKIE), meta(req)));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    throw err;
  }
});

exports.logout = asyncHandler(async (req, res) => {
  const userId = await sessionService.end(readCookie(req, REFRESH_COOKIE));
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.json({ success: true });
  if (userId) audit.record(req, { action: 'auth.logout', actorId: userId });
});

exports.getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: authService.present(req.user) });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { user, passwordChanged } = await authService.updateProfile(req.user._id, req.body);
  if (!passwordChanged) return res.json({ success: true, data: authService.present(user) });
  audit.record(req, { action: 'auth.password_change', entity: userRef(req.user) });
  await sessionService.endAll(req.user._id);
  const session = await sessionService.start(user, meta(req));
  res.cookie(REFRESH_COOKIE, session.refreshToken, { ...cookieOptions, maxAge: refreshDays * 24 * 60 * 60 * 1000 });
  res.json({ success: true, data: session.user, token: session.token });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  if (!mailService.isEnabled() && !exposeResetToken) {
    throw new AppError('Password reset by email is not available yet. Please contact support.', 503);
  }
  const result = await authService.forgotPassword(req.body.email);
  const body = { success: true, message: 'If that email is registered, a reset link is on its way' };
  if (result && mailService.isEnabled()) {
    mailService
      .sendPasswordReset({ to: result.user.email, name: result.user.name, token: result.token })
      .catch((err) => console.error(`[${req.id}] password reset email failed:`, err.message));
  }
  if (result && exposeResetToken) body.data = { resetToken: result.token };
  res.json(body);
});

exports.publicConfig = (_req, res) => {
  res.json({ success: true, data: { passwordReset: mailService.isEnabled() || exposeResetToken, onlinePayment: razorpay.isEnabled() } });
};

exports.resetPassword = asyncHandler(async (req, res) => {
  const userId = await authService.resetPassword(req.body.token, req.body.password);
  await sessionService.endAll(userId);
  audit.record(req, { action: 'auth.password_reset', actorId: userId, entity: { type: 'user', id: userId, label: 'Password reset by email link' } });
  res.json({ success: true, message: 'Password updated. You can log in now' });
});
