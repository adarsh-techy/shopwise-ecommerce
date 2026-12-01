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
  }),
};

module.exports = cart;
