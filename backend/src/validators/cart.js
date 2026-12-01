const { Joi, objectId } = require('./common');

const cart = {
  save: Joi.object({
    items: Joi.array()
      .items(
        Joi.object({
          productId: objectId.required(),
          quantity: Joi.number().integer().min(1).max(1000).required(),
        })
      )
      .max(100)
      .required(),
  }),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    search: Joi.string().trim().allow('').max(100),
    sort: Joi.string().valid('recent', 'oldest', 'value_desc', 'items_desc'),
  }),
};

module.exports = cart;
