const path = require('path');
require('dotenv').config({ quiet: true });

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

if (env !== 'test') {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing env vars: ${missing.join(', ')}`);
}

if (isProd && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

const flag = (name) => process.env[name] === 'true';

const bcryptRounds = Number(process.env.BCRYPT_ROUNDS) || 10;
if (isProd && bcryptRounds < 10) throw new Error('BCRYPT_ROUNDS must be 10 or more in production');

const exposeResetToken = flag('EXPOSE_RESET_TOKEN');
if (isProd && exposeResetToken) throw new Error('EXPOSE_RESET_TOKEN cannot be used in production');

const mail = {
  resendApiKey: process.env.RESEND_API_KEY || '',
  from: process.env.MAIL_FROM || '',
  appUrl: (process.env.APP_URL || '').replace(/\/+$/, ''),
};
mail.enabled = Boolean(mail.resendApiKey && mail.from && mail.appUrl);
if (mail.resendApiKey && !mail.enabled) {
  throw new Error('RESEND_API_KEY is set, so MAIL_FROM and APP_URL must be set too');
}

const refreshDays = Number(process.env.REFRESH_TOKEN_DAYS) || 30;
const cookieSameSite = (process.env.COOKIE_SAMESITE || 'strict').toLowerCase();
if (!['strict', 'lax', 'none'].includes(cookieSameSite)) throw new Error('COOKIE_SAMESITE must be strict, lax or none');

const razorpay = {
  keyId: process.env.RAZORPAY_KEY_ID || '',
  keySecret: process.env.RAZORPAY_KEY_SECRET || '',
  webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  timeoutMinutes: Number(process.env.PAYMENT_TIMEOUT_MINUTES) || 30,
};
razorpay.enabled = Boolean(razorpay.keyId && razorpay.keySecret);
if (Boolean(razorpay.keyId) !== Boolean(razorpay.keySecret)) {
  throw new Error('Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or neither');
}

const corsOrigin = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

module.exports = {
  env,
  isProd,
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  refreshDays,
  cookieSameSite,
  cookieSecure: isProd || cookieSameSite === 'none',
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads'),
  bcryptRounds,
  exposeResetToken,
  mail,
  razorpay,
  corsOrigin: corsOrigin.length ? corsOrigin : !isProd,
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY : false,
};
