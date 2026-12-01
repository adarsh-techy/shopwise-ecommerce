const router = require('express').Router();
const { validate, s } = require('./guards');
const { authLimiter } = require('../middleware/rateLimit');
const auth = require('../controllers/authController');

router.post('/auth/register', authLimiter, validate(s.auth.register), auth.register);
router.post('/auth/login', authLimiter, validate(s.auth.login), auth.login);
router.post('/auth/refresh', auth.refresh);
router.post('/auth/logout', auth.logout);
router.post('/auth/forgot-password', authLimiter, validate(s.auth.forgot), auth.forgotPassword);
router.post('/auth/reset-password', authLimiter, validate(s.auth.reset), auth.resetPassword);

module.exports = router;
