const app = require('./app');
const { connectDb } = require('./config/db');
const { port } = require('./config/env');

async function start() {
  await connectDb();
  console.log('MongoDB connected');
  const server = app.listen(port, () => console.log(`API listening on :${port}`));

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
