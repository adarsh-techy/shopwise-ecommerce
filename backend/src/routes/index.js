const router = require('express').Router();

router.use(require('./system.routes'));
router.use(require('./auth.routes'));
router.use(require('./user.routes'));
router.use(require('./category.routes'));
router.use(require('./product.routes'));
router.use(require('./cart.routes'));
router.use(require('./order.routes'));
router.use(require('./admin.routes'));

module.exports = router;
