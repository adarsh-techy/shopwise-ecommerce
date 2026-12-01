const { Joi } = require('./common');

const notification = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
    unread: Joi.boolean(),
    type: Joi.string().valid('order_placed', 'order_cancelled'),
    counts: Joi.boolean(),
  }),
};

module.exports = notification;
