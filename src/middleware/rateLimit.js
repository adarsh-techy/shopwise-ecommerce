const rateLimit = require('express-rate-limit');

const limitMessage = { success: false, message: 'Too many requests, try again later' };
const isTest = process.env.NODE_ENV === 'test';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage,
  skip: () => isTest,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage,
  skip: () => isTest,
});

module.exports = { apiLimiter, authLimiter };
