const router = require('express').Router();
const { authenticate, authorize, requirePermission } = require('../middleware/auth');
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
const { uploadImage } = require('../middleware/upload');
const roles = require('../controllers/roleController');

const need = (...perms) => [authenticate, requirePermission(...perms)];
const idParam = validate(s.idParam, 'params');

const optionalAuth = (req, res, next) => (req.headers.authorization ? authenticate(req, res, next) : next());

router.get('/health', (_req, res) => res.json({ success: true, status: 'ok' }));

router.post('/auth/register', authLimiter, validate(s.auth.register), auth.register);
router.post('/auth/login', authLimiter, validate(s.auth.login), auth.login);
router.post('/auth/forgot-password', authLimiter, validate(s.auth.forgot), auth.forgotPassword);
router.post('/auth/reset-password', authLimiter, validate(s.auth.reset), auth.resetPassword);
router.get('/users/me', authenticate, auth.getProfile);
router.patch('/users/me', authenticate, validate(s.auth.updateProfile), auth.updateProfile);

router.get('/users', ...need('users.manage'), validate(s.user.list, 'query'), users.list);
router.post('/users', ...need('users.manage'), validate(s.user.create), users.create);
router.get('/users/:id', ...need('users.manage'), idParam, users.getOne);
router.patch('/users/:id/status', ...need('users.manage'), idParam, validate(s.user.setStatus), users.setStatus);
router.patch('/users/:id/role', ...need('users.manage'), idParam, validate(s.user.setRole), users.setRole);

router.get('/permissions', ...need('roles.manage', 'users.manage'), roles.permissions);
router.get('/roles', ...need('roles.manage', 'users.manage'), roles.list);
router.post('/roles', ...need('roles.manage'), validate(s.role.create), roles.create);
router.put('/roles/:name', ...need('roles.manage'), validate(s.role.update), roles.update);
router.delete('/roles/:name', ...need('roles.manage'), roles.remove);

router.get('/categories/tree', optionalAuth, categories.tree);
router.get('/categories', validate(s.category.list, 'query'), categories.list);
router.get('/categories/:id', idParam, categories.getOne);
router.post('/categories', ...need('categories.manage'), validate(s.category.create), categories.create);
router.put('/categories/:id', ...need('categories.manage'), idParam, validate(s.category.update), categories.update);
router.delete('/categories/:id', ...need('categories.manage'), idParam, categories.remove);

router.get('/products', optionalAuth, validate(s.product.list, 'query'), products.list);
router.get('/products/:id', optionalAuth, idParam, products.getOne);
router.post('/products', ...need('products.manage'), validate(s.product.create), products.create);
router.put('/products/:id', ...need('products.manage'), idParam, validate(s.product.update), products.update);
router.delete('/products/:id', ...need('products.manage'), idParam, products.remove);

router.post('/uploads', ...need('products.manage'), uploadImage, uploads.image);

router.get('/cart', authenticate, authorize('customer'), cart.getMine);
router.put('/cart', authenticate, authorize('customer'), validate(s.cart.save), cart.saveMine);
router.get('/carts', ...need('carts.view'), validate(s.cart.list, 'query'), cart.list);
router.get('/carts/:id', ...need('carts.view'), idParam, cart.getForUser);

router.post('/orders', authenticate, authorize('customer'), validate(s.order.create), orders.create);
router.get('/orders', authenticate, validate(s.order.list, 'query'), orders.list);
router.get('/orders/:id', authenticate, idParam, orders.getOne);
router.patch('/orders/:id/cancel', authenticate, authorize('customer'), idParam, orders.cancel);
router.patch('/orders/:id/status', ...need('orders.manage'), idParam, validate(s.order.updateStatus), orders.updateStatus);

module.exports = router;
