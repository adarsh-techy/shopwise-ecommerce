const mongoose = require('mongoose');
const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimit');
const s = require('../validators/schemas');

const auth = require('../controllers/authController');
const users = require('../controllers/userController');
const categories = require('../controllers/categoryController');
const products = require('../controllers/productController');
const orders = require('../controllers/orderController');
const cart = require('../controllers/cartController');
const uploads = require('../controllers/uploadController');
const notifications = require('../controllers/notificationController');
const audit = require('../controllers/auditController');
const dashboard = require('../controllers/dashboardController');
const clients = require('../controllers/clientController');
const { uploadImage } = require('../middleware/upload');

const adminOnly = [authenticate, authorize('admin')];
const idParam = validate(s.idParam, 'params');

const AUTH_ERRORS = new Set(['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError']);
const optionalAuth = (req, res, next) => {
  if (!req.headers.authorization) return next();
  authenticate(req, res, (err) => {
    if (!err) return next();
    if (AUTH_ERRORS.has(err.name) || err.statusCode === 401 || err.statusCode === 403) {
      req.user = undefined;
      return next();
    }
    next(err);
  });
};

router.get('/health', (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ success: dbUp, status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'up' : 'down', uptime: Math.round(process.uptime()) });
});

router.get('/config', auth.publicConfig);

router.post('/auth/register', authLimiter, validate(s.auth.register), auth.register);
router.post('/auth/login', authLimiter, validate(s.auth.login), auth.login);
router.post('/auth/refresh', auth.refresh);
router.post('/auth/logout', auth.logout);
router.post('/auth/forgot-password', authLimiter, validate(s.auth.forgot), auth.forgotPassword);
router.post('/auth/reset-password', authLimiter, validate(s.auth.reset), auth.resetPassword);
router.get('/users/me', authenticate, auth.getProfile);
router.patch('/users/me', authenticate, validate(s.auth.updateProfile), auth.updateProfile);

router.get('/users', ...adminOnly, validate(s.user.list, 'query'), users.list);
router.post('/users', ...adminOnly, validate(s.user.create), users.create);
router.get('/users/:id', ...adminOnly, idParam, users.getOne);
router.patch('/users/:id/status', ...adminOnly, idParam, validate(s.user.setStatus), users.setStatus);
router.patch('/users/:id/role', ...adminOnly, idParam, validate(s.user.setRole), users.setRole);
router.post('/users/:id/temp-password', ...adminOnly, idParam, validate(s.user.tempPassword), users.setTempPassword);

router.get('/categories/tree', optionalAuth, categories.tree);
router.get('/categories', optionalAuth, validate(s.category.list, 'query'), categories.list);
router.get('/categories/:id', optionalAuth, idParam, categories.getOne);
router.post('/categories', ...adminOnly, validate(s.category.create), categories.create);
router.put('/categories/:id', ...adminOnly, idParam, validate(s.category.update), categories.update);
router.delete('/categories/:id', ...adminOnly, idParam, categories.remove);

router.get('/products', optionalAuth, validate(s.product.list, 'query'), products.list);
router.get('/products/:id', optionalAuth, idParam, products.getOne);
router.post('/products', ...adminOnly, validate(s.product.create), products.create);
router.put('/products/:id', ...adminOnly, idParam, validate(s.product.update), products.update);
router.delete('/products/:id', ...adminOnly, idParam, products.remove);

router.post('/uploads', ...adminOnly, uploadImage, uploads.image);

router.get('/cart', authenticate, authorize('customer'), cart.getMine);
router.put('/cart', authenticate, authorize('customer'), validate(s.cart.save), cart.saveMine);
router.get('/carts', ...adminOnly, validate(s.cart.list, 'query'), cart.list);
router.get('/carts/:id', ...adminOnly, idParam, cart.getForUser);

router.post('/orders', authenticate, authorize('customer'), validate(s.order.create), orders.create);
router.get('/orders', authenticate, validate(s.order.list, 'query'), orders.list);
router.get('/orders/summary', ...adminOnly, validate(s.order.summary, 'query'), orders.summary);
router.get('/orders/:id', authenticate, idParam, orders.getOne);
router.post('/orders/:id/pay', authenticate, authorize('customer'), idParam, orders.pay);
router.post('/orders/:id/pay/verify', authenticate, authorize('customer'), idParam, validate(s.order.verifyPayment), orders.verifyPayment);
router.post('/payments/razorpay/webhook', orders.razorpayWebhook);
router.patch('/orders/:id/cancel', authenticate, authorize('customer'), idParam, orders.cancel);
router.patch('/orders/:id/status', ...adminOnly, idParam, validate(s.order.updateStatus), orders.updateStatus);

router.get('/clients', ...adminOnly, validate(s.client.list, 'query'), clients.list);
router.get('/clients/:id', ...adminOnly, idParam, clients.getOne);

router.get('/dashboard', ...adminOnly, validate(s.dashboard.summary, 'query'), dashboard.summary);

router.get('/notifications', ...adminOnly, validate(s.notification.list, 'query'), notifications.list);
router.patch('/notifications/read-all', ...adminOnly, notifications.markAllRead);
router.patch('/notifications/:id/read', ...adminOnly, idParam, notifications.markRead);

router.get('/audit', ...adminOnly, validate(s.audit.list, 'query'), audit.list);

module.exports = router;
