const { idParam } = require('./common');

module.exports = {
  idParam,
  auth: require('./auth'),
  user: require('./user'),
  category: require('./category'),
  product: require('./product'),
  order: require('./order'),
  cart: require('./cart'),
  dashboard: require('./dashboard'),
  client: require('./client'),
  notification: require('./notification'),
  audit: require('./audit'),
};
