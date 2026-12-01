const router = require('express').Router();
const { validate, s, adminOnly, idParam, optionalAuth } = require('./guards');
const { uploadImage } = require('../middleware/upload');
const products = require('../controllers/productController');
const uploads = require('../controllers/uploadController');

router.get('/products', optionalAuth, validate(s.product.list, 'query'), products.list);
router.get('/products/:id', optionalAuth, idParam, products.getOne);
router.post('/products', ...adminOnly, validate(s.product.create), products.create);
router.put('/products/:id', ...adminOnly, idParam, validate(s.product.update), products.update);
router.delete('/products/:id', ...adminOnly, idParam, products.remove);
router.post('/uploads', ...adminOnly, uploadImage, uploads.image);

module.exports = router;
