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

const adminOnly = [authenticate, authorize('admin')];
const idParam = validate(s.idParam, 'params');

// optional auth: lets admins see inactive products/categories on the shared endpoints
const optionalAuth = (req, res, next) => (req.headers.authorization ? authenticate(req, res, next) : next());

router.get('/health', (_req, res) => res.json({ success: true, status: 'ok' }));

// auth + profile
router.post('/auth/register', authLimiter, validate(s.auth.register), auth.register);
router.post('/auth/login', authLimiter, validate(s.auth.login), auth.login);
router.get('/users/me', authenticate, auth.getProfile);
router.patch('/users/me', authenticate, validate(s.auth.updateProfile), auth.updateProfile);

// user management (admin)
router.get('/users', ...adminOnly, validate(s.user.list, 'query'), users.list);
router.get('/users/:id', ...adminOnly, idParam, users.getOne);
router.patch('/users/:id/status', ...adminOnly, idParam, validate(s.user.setStatus), users.setStatus);

// categories
router.get('/categories/tree', optionalAuth, categories.tree);
router.get('/categories', validate(s.category.list, 'query'), categories.list);
router.get('/categories/:id', idParam, categories.getOne);
router.post('/categories', ...adminOnly, validate(s.category.create), categories.create);
router.put('/categories/:id', ...adminOnly, idParam, validate(s.category.update), categories.update);
router.delete('/categories/:id', ...adminOnly, idParam, categories.remove);

// products
router.get('/products', optionalAuth, validate(s.product.list, 'query'), products.list);
router.get('/products/:id', optionalAuth, idParam, products.getOne);
router.post('/products', ...adminOnly, validate(s.product.create), products.create);
router.put('/products/:id', ...adminOnly, idParam, validate(s.product.update), products.update);
router.delete('/products/:id', ...adminOnly, idParam, products.remove);

// orders
router.post('/orders', authenticate, authorize('customer'), validate(s.order.create), orders.create);
router.get('/orders', authenticate, validate(s.order.list, 'query'), orders.list);
router.get('/orders/:id', authenticate, idParam, orders.getOne);
router.patch('/orders/:id/cancel', authenticate, authorize('customer'), idParam, orders.cancel);
router.patch('/orders/:id/status', ...adminOnly, idParam, validate(s.order.updateStatus), orders.updateStatus);

module.exports = router;
