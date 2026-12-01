const { Joi, objectId } = require('./common');

const category = {
  create: Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    description: Joi.string().trim().max(500).allow(''),
    image: Joi.string().trim().max(500).allow(''),
    parent: objectId.allow(null),
    isActive: Joi.boolean(),
  }),
  update: Joi.object({
    name: Joi.string().trim().min(1).max(100),
    description: Joi.string().trim().max(500).allow(''),
    image: Joi.string().trim().max(500).allow(''),
    parent: objectId.allow(null),
    isActive: Joi.boolean(),
  }).min(1),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    parent: Joi.alternatives(objectId, Joi.string().valid('null')),
    search: Joi.string().trim().max(100),
  }),
};

module.exports = category;
