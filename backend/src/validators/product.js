const { Joi, objectId } = require('./common');

const product = {
  create: Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    sku: Joi.string().trim().min(2).max(50).required(),
    description: Joi.string().trim().max(5000).allow(''),
    price: Joi.number().min(0).required(),
    salePrice: Joi.number().min(0).allow(null),
    stock: Joi.number().integer().min(0).default(0),
    category: objectId.required(),
    image: Joi.string().trim().max(500).allow(''),
    images: Joi.array().items(Joi.string().trim().min(1).max(500)).max(10),
    status: Joi.string().valid('active', 'inactive'),
  }),
  update: Joi.object({
    name: Joi.string().trim().min(1).max(200),
    sku: Joi.string().trim().min(2).max(50),
    description: Joi.string().trim().max(5000).allow(''),
    price: Joi.number().min(0),
    salePrice: Joi.number().min(0).allow(null),
    stock: Joi.number().integer().min(0),
    expectedStock: Joi.number().integer().min(0),
    category: objectId,
    image: Joi.string().trim().max(500).allow(''),
    images: Joi.array().items(Joi.string().trim().min(1).max(500)).max(10),
    status: Joi.string().valid('active', 'inactive'),
  }).min(1),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    search: Joi.string().trim().max(100),
    category: objectId,
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
    sort: Joi.string().valid('price_asc', 'price_desc', 'newest', 'oldest', 'name_asc', 'name_desc', 'discount_desc'),
    status: Joi.string().valid('active', 'inactive'),
    inStock: Joi.boolean(),
    onSale: Joi.boolean(),
  }),
};

module.exports = product;
