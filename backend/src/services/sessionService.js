const crypto = require('crypto');
const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { refreshDays } = require('../config/env');
const { signToken, present } = require('./authService');

const DAY_MS = 24 * 60 * 60 * 1000;
const REUSE_GRACE_MS = 60 * 1000;
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const expired = () => new AppError('Your session has ended. Please log in again', 401);

async function issue(user, { family, userAgent = '', ip = '' } = {}) {
  const raw = crypto.randomBytes(48).toString('base64url');
  await RefreshToken.create({
    user: user._id,
    hash: hash(raw),
    family: family || crypto.randomUUID(),
    tokenVersion: user.tokenVersion || 0,
    expiresAt: new Date(Date.now() + refreshDays * DAY_MS),
    userAgent: String(userAgent).slice(0, 300),
    ip,
  });
  return raw;
}

async function start(user, meta) {
  return { user: present(user), token: signToken(user), refreshToken: await issue(user, meta) };
}

async function rotate(raw, meta) {
  if (!raw) throw expired();
  const row = await RefreshToken.findOneAndUpdate(
    { hash: hash(raw), revokedAt: null, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date(), rotatedAt: new Date() }
  );
  if (!row) {
    const reused = await RefreshToken.findOne({ hash: hash(raw) });
    const justRotated = reused?.rotatedAt && Date.now() - reused.rotatedAt.getTime() < REUSE_GRACE_MS;
    if (reused?.revokedAt && !justRotated) {
      await RefreshToken.updateMany({ family: reused.family, revokedAt: null }, { revokedAt: new Date() });
    }
    throw expired();
  }

  const user = await User.findById(row.user);
  if (!user || !user.isActive || (user.tokenVersion || 0) !== row.tokenVersion) {
    await RefreshToken.updateMany({ family: row.family, revokedAt: null }, { revokedAt: new Date() });
    throw expired();
  }
  return { user: present(user), token: signToken(user), refreshToken: await issue(user, { ...meta, family: row.family }) };
}

async function end(raw) {
  if (!raw) return;
  const row = await RefreshToken.findOne({ hash: hash(raw) });
  if (!row) return null;
  await RefreshToken.updateMany({ family: row.family, revokedAt: null }, { revokedAt: new Date() });
  return row.user;
}

async function endAll(userId) {
  await RefreshToken.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() });
}

module.exports = { start, rotate, end, endAll };
