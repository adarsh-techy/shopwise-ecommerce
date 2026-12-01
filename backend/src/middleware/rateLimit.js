const jwt = require('jsonwebtoken');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { jwtSecret } = require('../config/env');

const limitMessage = { success: false, message: 'Too many requests, try again later' };

const skipInTests = () => process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_IN_TESTS !== 'true';

const WINDOW_MS = 15 * 60 * 1000;
const GUEST_LIMIT = 300;
const SIGNED_IN_LIMIT = 3000;

function signedInUser(req) {
  if (req.rateLimitUser !== undefined) return req.rateLimitUser;
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  let sub = null;
  if (scheme === 'Bearer' && token) {
    try {
      sub = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }).sub || null;
    } catch {
      sub = null;
    }
  }
  req.rateLimitUser = sub;
  return sub;
}

const apiLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: (req) => (signedInUser(req) ? SIGNED_IN_LIMIT : GUEST_LIMIT),
  keyGenerator: (req) => (signedInUser(req) ? `user:${signedInUser(req)}` : ipKeyGenerator(req.ip)),
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage,
  skip: (req) => skipInTests() || req.path === '/health',
});

const authLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage,
  skip: skipInTests,
});

module.exports = { apiLimiter, authLimiter, GUEST_LIMIT, SIGNED_IN_LIMIT };
