const PERMISSIONS = {
  'users.manage': 'Create users, change roles, activate and deactivate accounts',
  'roles.manage': 'Create, edit and delete roles and their permissions',
  'categories.manage': 'Create, edit and delete categories',
  'products.manage': 'Create, edit and delete products',
  'carts.view': 'View the shopping carts of customers',
  'orders.manage': 'View all orders and update order status',
};

const ALL_PERMISSIONS = Object.keys(PERMISSIONS);

module.exports = { PERMISSIONS, ALL_PERMISSIONS };
