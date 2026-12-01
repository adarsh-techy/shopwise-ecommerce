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

function req(name, method, path, { body, form, auth, query, event } = {}) {
  const r = { method, header: [], url: url(path, query) };
  if (body) r.body = json(body);
  if (form) r.body = { mode: 'formdata', formdata: form };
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
    { key: 'adminEmail', value: '' },
    { key: 'adminPassword', value: '' },
    { key: 'customerEmail', value: '' },
    { key: 'customerPassword', value: '' },
    { key: 'adminToken', value: '' },
    { key: 'customerToken', value: '' },
    { key: 'userId', value: '' },
    { key: 'categoryId', value: '' },
    { key: 'productId', value: '' },
    { key: 'orderId', value: '' },
    { key: 'resetToken', value: '' },
    { key: 'notificationId', value: '' },
  ],
  item: [
    {
      name: 'Health',
      item: [
        req('Health check (API and database)', 'GET', '/health'),
        req('Public config', 'GET', '/config'),
      ],
    },
    {
      name: 'Auth',
      item: [
        req('Register customer', 'POST', '/auth/register', {
          body: { name: 'Test Customer', email: '{{customerEmail}}', password: '{{customerPassword}}' },
          event: saveVar('customerToken', 'r.data.token'),
        }),
        req('Login (customer)', 'POST', '/auth/login', {
          body: { email: '{{customerEmail}}', password: '{{customerPassword}}' },
          event: {
            listen: 'test',
            script: { type: 'text/javascript', exec: ["const r = pm.response.json();", "if (r.data) { pm.collectionVariables.set('customerToken', r.data.token); pm.collectionVariables.set('userId', r.data.user._id); }"] },
          },
        }),
        req('Login (admin, from seed)', 'POST', '/auth/login', {
          body: { email: '{{adminEmail}}', password: '{{adminPassword}}' },
          event: saveVar('adminToken', 'r.data.token'),
        }),
        req('Refresh access token (uses the refresh cookie from the last login)', 'POST', '/auth/refresh', {
          event: saveVar('adminToken', 'r.data.token'),
        }),
        req('Log out (ends the refresh cookie session)', 'POST', '/auth/logout'),
      ],
    },
    {
      name: 'Users',
      item: [
        req('Forgot password', 'POST', '/auth/forgot-password', {
          body: { email: '{{customerEmail}}' },
          event: saveVar('resetToken', 'r.data.resetToken || ""'),
        }),
        req('Reset password (token from the email, or from the response when EXPOSE_RESET_TOKEN=true)', 'POST', '/auth/reset-password', {
          body: { token: '{{resetToken}}', password: 'NewPassword1' },
        }),
        req('My profile', 'GET', '/users/me', { auth: cust }),
        req('Update my profile', 'PATCH', '/users/me', { auth: cust, body: { name: 'New Name', phone: '9999999999', address: '12 MG Road, Kochi' } }),
        req('List users (admin)', 'GET', '/users', { auth: admin, query: [['page', '1'], ['limit', '10'], ['role', 'customer']] }),
        req('Get user (admin)', 'GET', '/users/{{userId}}', { auth: admin }),
        req('Create user (admin)', 'POST', '/users', { auth: admin, body: { name: 'Meera', email: 'meera@example.com', password: 'Password1', role: 'customer' } }),
        req('Change user role (admin)', 'PATCH', '/users/{{userId}}/role', { auth: admin, body: { role: 'admin' } }),
        req('Deactivate user (admin)', 'PATCH', '/users/{{userId}}/status', { auth: admin, body: { isActive: false } }),
        req('Activate user (admin)', 'PATCH', '/users/{{userId}}/status', { auth: admin, body: { isActive: true } }),
        req('Set a temporary password (admin; the user must change it at next sign-in)', 'POST', '/users/{{userId}}/temp-password', { auth: admin, body: { password: 'Temp1234' } }),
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
      name: 'Carts and uploads',
      item: [
        req('Save my cart', 'PUT', '/cart', { auth: cust, body: { items: [{ productId: '{{productId}}', quantity: 1 }] } }),
        req('My cart', 'GET', '/cart', { auth: cust }),
        req('All carts (admin)', 'GET', '/carts', { auth: admin, query: [['page', '1'], ['limit', '10']] }),
        req("One customer's cart (admin)", 'GET', '/carts/{{userId}}', { auth: admin }),
        req('Upload an image (admin, field "image": JPG/PNG/WEBP/GIF up to 2 MB)', 'POST', '/uploads', {
          auth: admin,
          form: [{ key: 'image', type: 'file', src: [] }],
        }),
      ],
    },
    {
      name: 'Orders',
      item: [
        req('Place order (customer)', 'POST', '/orders', {
          auth: cust,
          body: { items: [{ productId: '{{productId}}', quantity: 2 }], shipping: { phone: '9876543210', address: '12 MG Road', district: 'Ernakulam', state: 'Kerala', pincode: '682011' }, paymentMethod: 'cod' },
          event: saveVar('orderId', 'r.data._id'),
        }),
        req('My orders', 'GET', '/orders', { auth: cust, query: [['page', '1'], ['limit', '10']] }),
        req('Get order', 'GET', '/orders/{{orderId}}', { auth: cust }),
        req('Place an online order (Razorpay; needs RAZORPAY_KEY_ID/SECRET)', 'POST', '/orders', {
          auth: cust,
          body: { items: [{ productId: '{{productId}}', quantity: 1 }], shipping: { phone: '9876543210', address: '12 MG Road', district: 'Ernakulam', state: 'Kerala', pincode: '682011' }, paymentMethod: 'razorpay' },
          event: saveVar('orderId', 'r.data._id'),
        }),
        req('Get Razorpay checkout details again (retry payment)', 'POST', '/orders/{{orderId}}/pay', { auth: cust }),
        req('Verify a Razorpay payment (values from the Razorpay checkout handler)', 'POST', '/orders/{{orderId}}/pay/verify', {
          auth: cust,
          body: { razorpayOrderId: 'order_XXXXXXXX', razorpayPaymentId: 'pay_XXXXXXXX', razorpaySignature: '<hex signature>' },
        }),
        req('Razorpay webhook (called by Razorpay, signed with X-Razorpay-Signature)', 'POST', '/payments/razorpay/webhook', {
          body: { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_XXXXXXXX', order_id: 'order_XXXXXXXX' } } } },
        }),
        req('Cancel my pending order', 'PATCH', '/orders/{{orderId}}/cancel', { auth: cust }),
        req('All orders (admin)', 'GET', '/orders', { auth: admin, query: [['status', 'pending']] }),
        req('Update order status (admin)', 'PATCH', '/orders/{{orderId}}/status', { auth: admin, body: { status: 'confirmed' } }),
        req('Search and filter orders (admin)', 'GET', '/orders', {
          auth: admin,
          query: [['search', 'kochi'], ['from', '2026-01-01'], ['to', '2026-12-31'], ['payment', 'cod'], ['sort', 'total_desc'], ['page', '1'], ['limit', '20']],
        }),
        req('Order counts and totals by status (admin)', 'GET', '/orders/summary', { auth: admin, query: [['from', '2026-01-01'], ['to', '2026-12-31']] }),
      ],
    },
    {
      name: 'Admin: clients and dashboard',
      item: [
        req('Clients with order stats (admin)', 'GET', '/clients', { auth: admin, query: [['search', ''], ['status', 'active'], ['sort', 'spent_desc'], ['page', '1'], ['limit', '20']] }),
        req('One client with orders (admin)', 'GET', '/clients/{{userId}}', { auth: admin }),
        req('Dashboard for a date range (admin)', 'GET', '/dashboard', { auth: admin, query: [['from', '2026-11-01'], ['to', '2026-11-30']] }),
      ],
    },
    {
      name: 'Admin: notifications and audit log',
      item: [
        req('Notifications (admin)', 'GET', '/notifications', {
          auth: admin,
          query: [['page', '1'], ['limit', '20'], ['unread', 'true']],
          event: saveVar('notificationId', 'r.data[0] ? r.data[0]._id : ""'),
        }),
        req('Mark one notification read (admin)', 'PATCH', '/notifications/{{notificationId}}/read', { auth: admin }),
        req('Mark all notifications read (admin)', 'PATCH', '/notifications/read-all', { auth: admin }),
        req('Audit log (admin)', 'GET', '/audit', { auth: admin, query: [['area', 'order'], ['outcome', 'success'], ['page', '1'], ['limit', '20']] }),
      ],
    },
  ],
};

const docsDir = require('path').join(__dirname, '..', '..', 'docs');
fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(require('path').join(docsDir, 'ecommerce.postman_collection.json'), JSON.stringify(collection, null, 2) + '\n');
console.log('written');
