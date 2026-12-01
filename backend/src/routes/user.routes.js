const router = require('express').Router();
const { authenticate, validate, s, adminOnly, idParam } = require('./guards');
const auth = require('../controllers/authController');
const users = require('../controllers/userController');

router.get('/users/me', authenticate, auth.getProfile);
router.patch('/users/me', authenticate, validate(s.auth.updateProfile), auth.updateProfile);
router.get('/users', ...adminOnly, validate(s.user.list, 'query'), users.list);
router.post('/users', ...adminOnly, validate(s.user.create), users.create);
router.get('/users/:id', ...adminOnly, idParam, users.getOne);
router.patch('/users/:id/status', ...adminOnly, idParam, validate(s.user.setStatus), users.setStatus);
router.patch('/users/:id/role', ...adminOnly, idParam, validate(s.user.setRole), users.setRole);
router.post('/users/:id/temp-password', ...adminOnly, idParam, validate(s.user.tempPassword), users.setTempPassword);

module.exports = router;
