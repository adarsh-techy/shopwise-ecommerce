const router = require('express').Router();
const { validate, s, adminOnly, idParam } = require('./guards');
const notifications = require('../controllers/notificationController');
const audit = require('../controllers/auditController');
const dashboard = require('../controllers/dashboardController');
const clients = require('../controllers/clientController');

router.get('/clients', ...adminOnly, validate(s.client.list, 'query'), clients.list);
router.get('/clients/:id', ...adminOnly, idParam, clients.getOne);
router.get('/dashboard', ...adminOnly, validate(s.dashboard.summary, 'query'), dashboard.summary);
router.get('/notifications', ...adminOnly, validate(s.notification.list, 'query'), notifications.list);
router.patch('/notifications/read-all', ...adminOnly, notifications.markAllRead);
router.patch('/notifications/:id/read', ...adminOnly, idParam, notifications.markRead);
router.get('/audit', ...adminOnly, validate(s.audit.list, 'query'), audit.list);

module.exports = router;
