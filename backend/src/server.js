const mongoose = require('mongoose');
const app = require('./app');
const { connectDb } = require('./config/db');
const { port } = require('./config/env');
const audit = require('./services/auditService');
const { expireUnpaid } = require('./services/orderService');

async function start() {
  await connectDb();
  console.log('MongoDB connected');
  const server = app.listen(port, () => console.log(`API listening on :${port}`));
  const sweep = setInterval(() => {
    expireUnpaid()
      .then((n) => n && console.log(`Cancelled ${n} unpaid online order(s)`))
      .catch((err) => console.error('Unpaid order sweep failed:', err.message));
  }, 60 * 1000);
  sweep.unref();

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await audit.flush();
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection:', err);
    shutdown('unhandledRejection');
  });
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
