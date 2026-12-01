const { Joi } = require('./common');

const client = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    search: Joi.string().trim().max(100).allow(''),
    status: Joi.string().valid('active', 'inactive', ''),
    sort: Joi.string().valid('newest', 'oldest', 'name_asc', 'spent_desc', 'orders_desc', 'recent_order'),
  }),
};

module.exports = client;
