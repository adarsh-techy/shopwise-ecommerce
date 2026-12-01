const router = require('express').Router();
const { validate, s, adminOnly, idParam, optionalAuth } = require('./guards');
const categories = require('../controllers/categoryController');

router.get('/categories/tree', optionalAuth, categories.tree);
router.get('/categories', optionalAuth, validate(s.category.list, 'query'), categories.list);
router.get('/categories/:id', optionalAuth, idParam, categories.getOne);
router.post('/categories', ...adminOnly, validate(s.category.create), categories.create);
router.put('/categories/:id', ...adminOnly, idParam, validate(s.category.update), categories.update);
router.delete('/categories/:id', ...adminOnly, idParam, categories.remove);

module.exports = router;
