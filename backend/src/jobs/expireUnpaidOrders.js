const { expireUnpaid } = require('../services/orderService');

const EVERY_MS = 60 * 1000;

function startExpireUnpaidOrders() {
  const timer = setInterval(() => {
    expireUnpaid()
      .then((n) => n && console.log(`Cancelled ${n} unpaid online order(s)`))
      .catch((err) => console.error('Unpaid order sweep failed:', err.message));
  }, EVERY_MS);
  timer.unref();
  return timer;
}

module.exports = { startExpireUnpaidOrders };
