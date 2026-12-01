const mongoose = require('mongoose');
const router = require('express').Router();
const auth = require('../controllers/authController');

router.get('/health', (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ success: dbUp, status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'up' : 'down', uptime: Math.round(process.uptime()) });
});
router.get('/config', auth.publicConfig);

module.exports = router;
