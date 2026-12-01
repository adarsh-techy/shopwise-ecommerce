const router = require('express').Router();
const { authenticate, authorize, validate, s, adminOnly, idParam } = require('./guards');
const orders = require('../controllers/orderController');

router.post('/orders', authenticate, authorize('customer'), validate(s.order.create), orders.create);
router.get('/orders', authenticate, validate(s.order.list, 'query'), orders.list);
router.get('/orders/summary', ...adminOnly, validate(s.order.summary, 'query'), orders.summary);
router.get('/orders/:id', authenticate, idParam, orders.getOne);
router.post('/orders/:id/pay', authenticate, authorize('customer'), idParam, orders.pay);
router.post('/orders/:id/pay/verify', authenticate, authorize('customer'), idParam, validate(s.order.verifyPayment), orders.verifyPayment);
router.post('/payments/razorpay/webhook', orders.razorpayWebhook);
router.patch('/orders/:id/cancel', authenticate, authorize('customer'), idParam, orders.cancel);
router.patch('/orders/:id/status', ...adminOnly, idParam, validate(s.order.updateStatus), orders.updateStatus);

module.exports = router;
