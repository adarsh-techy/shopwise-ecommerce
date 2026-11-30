const fs = require('fs');

const json = (o) => ({ mode: 'raw', raw: JSON.stringify(o, null, 2), options: { raw: { language: 'json' } } });
const url = (path, query = []) => ({
  raw: `{{baseUrl}}${path}${query.length ? '?' + query.map((q) => q.join('=')).join('&') : ''}`,
  host: ['{{baseUrl}}'],
  path: path.split('/').filter(Boolean),
  ...(query.length && { query: query.map(([key, value]) => ({ key, value })) }),
});
const saveVar = (name, expr) => ({
  listen: 'test',
  script: { type: 'text/javascript', exec: [`const r = pm.response.json();`, `if (r.data) pm.collectionVariables.set('${name}', ${expr});`] },
});

function req(name, method, path, { body, auth, query, event } = {}) {
  const r = { method, header: [], url: url(path, query) };
  if (body) r.body = json(body);
  if (auth) r.auth = { type: 'bearer', bearer: [{ key: 'token', value: `{{${auth}}}`, type: 'string' }] };
  return { name, request: r, ...(event && { event: [event] }) };
}

const admin = 'adminToken';
const cust = 'customerToken';

const collection = {
  info: {
    name: 'E-commerce API',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000/api' },
    { key: 'adminToken', value: '' },
    { key: 'customerToken', value: '' },
    { key: 'userId', value: '' },
    { key: 'categoryId', value: '' },
    { key: 'productId', value: '' },
    { key: 'orderId', value: '' },
  ],
  item: [
    {
      name: 'Auth',
      item: [
        req('Register customer', 'POST', '/auth/register', {
          body: { name: 'Test Customer', email: 'customer@example.com', password: 'Password1' },
          event: saveVar('customerToken', 'r.data.token'),
        }),
        req('Login (customer)', 'POST', '/auth/login', {
          body: { email: 'customer@example.com', password: 'Password1' },
          event: {
            listen: 'test',
            script: { type: 'text/javascript', exec: ["const r = pm.response.json();", "if (r.data) { pm.collectionVariables.set('customerToken', r.data.token); pm.collectionVariables.set('userId', r.data.user._id); }"] },
          },
        }),
        req('Login (admin, from seed)', 'POST', '/auth/login', {
          body: { email: 'admin@example.com', password: 'Admin@12345' },
          event: saveVar('adminToken', 'r.data.token'),
        }),
      ],
    },
    {
      name: 'Users',
      item: [
        req('Forgot password', 'POST', '/auth/forgot-password', { body: { email: 'customer@example.com' } }),
        req('My profile', 'GET', '/users/me', { auth: cust }),
        req('Update my profile', 'PATCH', '/users/me', { auth: cust, body: { name: 'New Name', phone: '9999999999', address: '12 MG Road, Kochi' } }),
        req('List users (admin)', 'GET', '/users', { auth: admin, query: [['page', '1'], ['limit', '10'], ['role', 'customer']] }),
        req('Get user (admin)', 'GET', '/users/{{userId}}', { auth: admin }),
        req('Create user (admin)', 'POST', '/users', { auth: admin, body: { name: 'Meera', email: 'meera@example.com', password: 'Password1', role: 'customer' } }),
        req('Change user role (admin)', 'PATCH', '/users/{{userId}}/role', { auth: admin, body: { role: 'manager' } }),
        req('Deactivate user (admin)', 'PATCH', '/users/{{userId}}/status', { auth: admin, body: { isActive: false } }),
        req('Activate user (admin)', 'PATCH', '/users/{{userId}}/status', { auth: admin, body: { isActive: true } }),
      ],
    },
    {
      name: 'Categories',
      item: [
        req('Create root category', 'POST', '/categories', {
          auth: admin,
          body: { name: 'Electronics', description: 'Gadgets and devices' },
          event: saveVar('categoryId', 'r.data._id'),
        }),
        req('Create child category', 'POST', '/categories', { auth: admin, body: { name: 'Mobiles', parent: '{{categoryId}}' } }),
        req('Category tree', 'GET', '/categories/tree'),
        req('List categories', 'GET', '/categories', { query: [['page', '1'], ['limit', '20']] }),
        req('Get category', 'GET', '/categories/{{categoryId}}'),
        req('Update category', 'PUT', '/categories/{{categoryId}}', { auth: admin, body: { description: 'Updated description' } }),
        req('Delete category', 'DELETE', '/categories/{{categoryId}}', { auth: admin }),
      ],
    },
    {
      name: 'Products',
      item: [
        req('Create product (admin)', 'POST', '/products', {
          auth: admin,
          body: { name: 'Galaxy S24', sku: 'SAM-S24', description: 'Flagship phone', price: 79999, salePrice: 72999, stock: 25, category: '{{categoryId}}', status: 'active' },
          event: saveVar('productId', 'r.data._id'),
        }),
        req('List products (customer view)', 'GET', '/products', {
          query: [['search', 'galaxy'], ['category', '{{categoryId}}'], ['minPrice', '1000'], ['maxPrice', '100000'], ['sort', 'price_asc'], ['page', '1'], ['limit', '10']],
        }),
        req('Get product', 'GET', '/products/{{productId}}'),
        req('Update product (admin)', 'PUT', '/products/{{productId}}', { auth: admin, body: { stock: 40, price: 77999 } }),
        req('Delete product (admin)', 'DELETE', '/products/{{productId}}', { auth: admin }),
      ],
    },
    {
      name: 'Roles',
      item: [
        req('List permissions', 'GET', '/permissions', { auth: admin }),
        req('List roles', 'GET', '/roles', { auth: admin }),
        req('Create role', 'POST', '/roles', { auth: admin, body: { name: 'support', description: 'Handles orders', permissions: ['orders.manage', 'carts.view'] } }),
        req('Update role', 'PUT', '/roles/support', { auth: admin, body: { permissions: ['orders.manage'] } }),
        req('Delete role', 'DELETE', '/roles/support', { auth: admin }),
      ],
    },
    {
      name: 'Carts and uploads',
      item: [
        req('Save my cart', 'PUT', '/cart', { auth: cust, body: { items: [{ productId: '{{productId}}', quantity: 1 }] } }),
        req('My cart', 'GET', '/cart', { auth: cust }),
        req('All carts (admin)', 'GET', '/carts', { auth: admin }),
      ],
    },
    {
      name: 'Orders',
      item: [
        req('Place order (customer)', 'POST', '/orders', {
          auth: cust,
          body: { items: [{ productId: '{{productId}}', quantity: 2 }], shippingAddress: '12 MG Road, Kochi', paymentMethod: 'cod' },
          event: saveVar('orderId', 'r.data._id'),
        }),
        req('My orders', 'GET', '/orders', { auth: cust, query: [['page', '1'], ['limit', '10']] }),
        req('Get order', 'GET', '/orders/{{orderId}}', { auth: cust }),
        req('Cancel my pending order', 'PATCH', '/orders/{{orderId}}/cancel', { auth: cust }),
        req('All orders (admin)', 'GET', '/orders', { auth: admin, query: [['status', 'pending']] }),
        req('Update order status (admin)', 'PATCH', '/orders/{{orderId}}/status', { auth: admin, body: { status: 'confirmed' } }),
      ],
    },
  ],
};

fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/ecommerce.postman_collection.json', JSON.stringify(collection, null, 2) + '\n');
console.log('written');
