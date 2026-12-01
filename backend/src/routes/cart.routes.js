const router = require('express').Router();
const { authenticate, authorize, validate, s, adminOnly, idParam } = require('./guards');
const cart = require('../controllers/cartController');

router.get('/cart', authenticate, authorize('customer'), cart.getMine);
router.put('/cart', authenticate, authorize('customer'), validate(s.cart.save), cart.saveMine);
router.get('/carts', ...adminOnly, validate(s.cart.list, 'query'), cart.list);
router.get('/carts/:id', ...adminOnly, idParam, cart.getForUser);

module.exports = router;
