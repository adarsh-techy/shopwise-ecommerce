const fs = require('fs');
const path = require('path');

const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const id = { type: 'string', pattern: '^[0-9a-fA-F]{24}$', example: '665f1c2b9b1e8a0012345678' };
const day = { type: 'string', format: 'date', example: '2026-11-30' };
const int = (min, max) => ({ type: 'integer', minimum: min, ...(max && { maximum: max }) });

const q = {
  page: { name: 'page', schema: int(1) },
  limit: { name: 'limit', schema: int(1, 100) },
  search: { name: 'search', schema: { type: 'string' } },
  from: { name: 'from', schema: day, description: 'First day, India time (inclusive)' },
  to: { name: 'to', schema: day, description: 'Last day, India time (inclusive)' },
};
const query = (...names) => names.map((n) => (typeof n === 'string' ? q[n] : n)).map((p) => ({ in: 'query', required: false, ...p }));
const pathParams = (p) => [...p.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({ in: 'path', name, required: true, schema: id }));

const schemas = {
  Error: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: false },
      message: { type: 'string' },
      errors: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } },
    },
  },
  User: {
    type: 'object',
    properties: {
      _id: id, name: { type: 'string' }, email: { type: 'string', format: 'email' }, phone: { type: 'string' },
      address: { type: 'string' }, role: { type: 'string', enum: ['admin', 'customer'] }, isActive: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  Category: {
    type: 'object',
    properties: {
      _id: id, name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' }, image: { type: 'string' },
      parent: { ...id, nullable: true }, ancestors: { type: 'array', items: id }, isActive: { type: 'boolean' },
    },
  },
  CategoryNode: {
    allOf: [
      { $ref: '#/components/schemas/Category' },
      {
        type: 'object',
        properties: {
          productCount: { type: 'integer' }, totalProducts: { type: 'integer', description: 'Including every subcategory' },
          children: { type: 'array', items: { $ref: '#/components/schemas/CategoryNode' } },
        },
      },
    ],
  },
  Product: {
    type: 'object',
    properties: {
      _id: id, name: { type: 'string' }, sku: { type: 'string' }, description: { type: 'string' },
      price: { type: 'number' }, salePrice: { type: 'number', nullable: true }, effectivePrice: { type: 'number', readOnly: true },
      stock: { type: 'integer' }, category: { oneOf: [id, { $ref: '#/components/schemas/Category' }] },
      image: { type: 'string' }, images: { type: 'array', items: { type: 'string' } }, status: { type: 'string', enum: ['active', 'inactive'] },
    },
  },
  OrderItem: {
    type: 'object',
    properties: { product: id, name: { type: 'string' }, sku: { type: 'string' }, image: { type: 'string' }, unitPrice: { type: 'number' }, quantity: { type: 'integer' }, lineTotal: { type: 'number' } },
  },
  Order: {
    type: 'object',
    properties: {
      _id: id, user: { oneOf: [id, { $ref: '#/components/schemas/User' }] },
      items: { type: 'array', items: { $ref: '#/components/schemas/OrderItem' } },
      totalAmount: { type: 'number', description: 'Worked out on the server' }, status: { type: 'string', enum: STATUSES },
      shippingAddress: { type: 'string', description: 'One-line address, built from shipping' },
      shipping: { type: 'object', properties: { phone: { type: 'string', example: '9876543210' }, address: { type: 'string' }, district: { type: 'string' }, state: { type: 'string', example: 'Kerala' }, pincode: { type: 'string', example: '682011' } } },
      paymentMethod: { type: 'string', enum: ['cod', 'upi', 'card', 'razorpay'] },
      payment: {
        type: 'object',
        description: 'Online (Razorpay) orders only',
        properties: { status: { type: 'string', enum: ['pending', 'paid', 'failed', 'refunded'] }, razorpayOrderId: { type: 'string' }, razorpayPaymentId: { type: 'string' }, paidAt: { type: 'string', format: 'date-time' }, expiresAt: { type: 'string', format: 'date-time' }, refundId: { type: 'string' } },
      },
      statusHistory: { type: 'array', items: { type: 'object', properties: { status: { type: 'string' }, by: { type: 'string' }, changedAt: { type: 'string', format: 'date-time' } } } },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  Meta: { type: 'object', properties: { total: { type: 'integer' }, page: { type: 'integer' }, limit: { type: 'integer' }, pages: { type: 'integer' } } },
};

const ok = (schema, list = false) => ({
  description: 'OK',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: list ? { type: 'array', items: schema } : schema,
          ...(list && { meta: { $ref: '#/components/schemas/Meta' } }),
        },
      },
    },
  },
});
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const anything = { type: 'object' };
const body = (example, required = true) => ({ required, content: { 'application/json': { schema: { type: 'object', example } } } });
const err = (description) => ({ description, content: { 'application/json': { schema: ref('Error') } } });

const routes = [
  ['get', '/health', 'Health', 'API and database status', null, { data: anything }],
  ['get', '/config', 'Health', 'Public settings the web app needs', null, { data: anything }],

  ['post', '/auth/register', 'Auth', 'Register a customer (sets the refresh cookie)', null, { status: 201, body: { name: 'Asha', email: 'asha@example.com', password: 'Password1' }, data: anything }],
  ['post', '/auth/login', 'Auth', 'Log in: returns an access token and sets the httpOnly refresh cookie', null, { body: { email: 'asha@example.com', password: 'Password1' }, data: anything }],
  ['post', '/auth/refresh', 'Auth', 'Swap the refresh cookie for a new access token (the cookie rotates)', null, { data: anything }],
  ['post', '/auth/logout', 'Auth', 'End the session behind the refresh cookie', null, {}],
  ['post', '/auth/forgot-password', 'Auth', 'Start a password reset (always answers the same way)', null, { body: { email: 'asha@example.com' } }],
  ['post', '/auth/reset-password', 'Auth', 'Set a new password with a reset token (ends every session)', null, { body: { token: '64 hex characters', password: 'NewPassword1' } }],

  ['get', '/users/me', 'Users', 'My profile', 'user', { data: ref('User') }],
  ['patch', '/users/me', 'Users', 'Update my profile (email or password changes need currentPassword)', 'user', { body: { name: 'Asha K', phone: '9876543210', address: '12 MG Road, Kochi' }, data: ref('User') }],
  ['get', '/users', 'Users', 'List users', 'admin', { query: query('page', 'limit', 'search', { name: 'role', schema: { type: 'string', enum: ['admin', 'customer'] } }, { name: 'isActive', schema: { type: 'boolean' } }), data: ref('User'), list: true }],
  ['post', '/users', 'Users', 'Create a user', 'admin', { status: 201, body: { name: 'Meera', email: 'meera@example.com', password: 'Password1', role: 'admin' }, data: ref('User') }],
  ['get', '/users/{id}', 'Users', 'Get a user', 'admin', { data: ref('User') }],
  ['patch', '/users/{id}/status', 'Users', 'Activate or deactivate a user', 'admin', { body: { isActive: false }, data: ref('User') }],
  ['patch', '/users/{id}/role', 'Users', 'Change a user role', 'admin', { body: { role: 'admin' }, data: ref('User') }],
  ['post', '/users/{id}/temp-password', 'Users', 'Set a temporary password; the user must change it at next sign-in', 'admin', { body: { password: 'Temp1234' }, data: ref('User') }],

  ['get', '/categories/tree', 'Categories', 'The whole category hierarchy, any depth', 'optional', { data: ref('CategoryNode'), list: true }],
  ['get', '/categories', 'Categories', 'List categories', 'optional', { query: query('page', 'limit', 'search', { name: 'parent', schema: { type: 'string' }, description: 'A category id, or "null" for top level' }), data: ref('Category'), list: true }],
  ['get', '/categories/{id}', 'Categories', 'Get a category with its ancestors', 'optional', { data: ref('Category') }],
  ['post', '/categories', 'Categories', 'Create a category (parent optional)', 'admin', { status: 201, body: { name: 'Android Phones', parent: '665f1c2b9b1e8a0012345678', description: '' }, data: ref('Category') }],
  ['put', '/categories/{id}', 'Categories', 'Update or move a category (circular moves are refused)', 'admin', { body: { name: 'Android', parent: null, isActive: true }, data: ref('Category') }],
  ['delete', '/categories/{id}', 'Categories', 'Delete a category with no subcategories and no products', 'admin', { status: 204 }],

  ['get', '/products', 'Products', 'List products: search, category (with all subcategories), price range, sort, pages', 'optional', {
    query: query('page', 'limit', 'search',
      { name: 'category', schema: id, description: 'Includes every subcategory' },
      { name: 'minPrice', schema: { type: 'number' } }, { name: 'maxPrice', schema: { type: 'number' } },
      { name: 'sort', schema: { type: 'string', enum: ['newest', 'oldest', 'price_asc', 'price_desc', 'name_asc', 'name_desc'] } },
      { name: 'status', schema: { type: 'string', enum: ['active', 'inactive'] }, description: 'Admins only' }),
    data: ref('Product'), list: true,
  }],
  ['get', '/products/{id}', 'Products', 'Get a product', 'optional', { data: ref('Product') }],
  ['post', '/products', 'Products', 'Create a product', 'admin', { status: 201, body: { name: 'Galaxy S24', sku: 'SAM-S24', description: '', price: 79999, salePrice: 72999, stock: 25, category: '665f1c2b9b1e8a0012345678', status: 'active', images: [] }, data: ref('Product') }],
  ['put', '/products/{id}', 'Products', 'Update a product (expectedStock guards against lost stock updates)', 'admin', { body: { price: 77999, stock: 40, expectedStock: 25 }, data: ref('Product') }],
  ['delete', '/products/{id}', 'Products', 'Delete a product', 'admin', { status: 204 }],
  ['post', '/uploads', 'Products', 'Upload an image (multipart field "image", up to 2 MB)', 'admin', { status: 201, upload: true, data: anything }],

  ['get', '/cart', 'Cart', 'My saved cart, with live prices', 'customer', { data: anything }],
  ['put', '/cart', 'Cart', 'Save my cart', 'customer', { body: { items: [{ productId: '665f1c2b9b1e8a0012345678', quantity: 2 }] }, data: anything }],
  ['get', '/carts', 'Cart', 'All saved carts', 'admin', { query: query('page', 'limit'), data: anything, list: true }],
  ['get', '/carts/{id}', 'Cart', "One customer's cart (id is the user id)", 'admin', { data: anything }],

  ['post', '/orders', 'Orders', 'Place an order: stock is checked and taken atomically, prices come from the database', 'customer', { status: 201, body: { items: [{ productId: '665f1c2b9b1e8a0012345678', quantity: 2 }], shipping: { phone: '9876543210', address: '12 MG Road', district: 'Ernakulam', state: 'Kerala', pincode: '682011' }, paymentMethod: 'cod' }, data: ref('Order') }],
  ['get', '/orders', 'Orders', 'Customers see their own orders; admins see all', 'user', {
    query: query('page', 'limit', 'search', 'from', 'to',
      { name: 'status', schema: { type: 'string', enum: STATUSES } }, { name: 'user', schema: id, description: 'Admins only' },
      { name: 'payment', schema: { type: 'string', enum: ['cod', 'upi', 'card', 'razorpay'] } },
      { name: 'sort', schema: { type: 'string', enum: ['newest', 'oldest', 'total_desc', 'total_asc'] } }),
    data: ref('Order'), list: true,
  }],
  ['get', '/orders/summary', 'Orders', 'Order counts and totals per status', 'admin', { query: query('search', 'from', 'to', { name: 'user', schema: id }, { name: 'payment', schema: { type: 'string', enum: ['cod', 'upi', 'card', 'razorpay'] } }), data: anything }],
  ['get', '/orders/{id}', 'Orders', 'Get an order (customers only their own; admins also get customer stats and live product info)', 'user', { data: ref('Order') }],
  ['post', '/orders/{id}/pay', 'Payments', 'Razorpay checkout details for an unpaid online order (to retry paying)', 'customer', { data: anything }],
  ['post', '/orders/{id}/pay/verify', 'Payments', 'Confirm a Razorpay payment: the signature is checked on the server', 'customer', { body: { razorpayOrderId: 'order_XXXX', razorpayPaymentId: 'pay_XXXX', razorpaySignature: 'hex HMAC-SHA256' }, data: ref('Order') }],
  ['post', '/payments/razorpay/webhook', 'Payments', 'Razorpay webhook (payment.captured, order.paid, payment.failed), checked with X-Razorpay-Signature', null, { body: { event: 'payment.captured', payload: {} } }],
  ['patch', '/orders/{id}/cancel', 'Orders', 'Cancel my pending order (stock goes back)', 'customer', { data: ref('Order') }],
  ['patch', '/orders/{id}/status', 'Orders', 'Move an order: pending → confirmed → processing → shipped → delivered, or cancelled before delivery', 'admin', { body: { status: 'confirmed' }, data: ref('Order') }],

  ['get', '/clients', 'Admin', 'Customers with order count, money spent and last order', 'admin', { query: query('page', 'limit', 'search', { name: 'status', schema: { type: 'string', enum: ['active', 'inactive'] } }, { name: 'sort', schema: { type: 'string', enum: ['newest', 'oldest', 'name_asc', 'spent_desc', 'orders_desc', 'recent_order'] } }), data: anything, list: true }],
  ['get', '/clients/{id}', 'Admin', 'One customer: profile, totals, orders, favourite products', 'admin', { data: anything }],
  ['get', '/dashboard', 'Admin', 'Sales figures for a date range, compared with the previous period', 'admin', { query: query('from', 'to'), data: anything }],
  ['get', '/notifications', 'Admin', 'New and cancelled order notifications', 'admin', { query: query('page', { ...q.limit, schema: int(1, 50) }, { name: 'unread', schema: { type: 'boolean' } }, { name: 'type', schema: { type: 'string', enum: ['order_placed', 'order_cancelled'] } }), data: anything, list: true }],
  ['patch', '/notifications/read-all', 'Admin', 'Mark every notification read', 'admin', {}],
  ['patch', '/notifications/{id}/read', 'Admin', 'Mark one notification read', 'admin', {}],
  ['get', '/audit', 'Admin', 'Audit log of changes and sign-ins', 'admin', { query: query('page', 'limit', 'search', 'from', 'to', { name: 'area', schema: { type: 'string', enum: ['product', 'category', 'user', 'order', 'auth'] } }, { name: 'outcome', schema: { type: 'string', enum: ['success', 'failure'] } }, { name: 'actor', schema: id }, { name: 'entity', schema: id }), data: anything, list: true }],
];

const who = {
  user: 'Signed-in users.',
  customer: 'Customers only.',
  admin: 'Admins only.',
  optional: 'Public. A signed-in admin also sees hidden and inactive items.',
};

const paths = {};
for (const [method, p, tag, summary, access, opt] of routes) {
  const status = String(opt.status || 200);
  const responses = {
    [status]: status === '204' ? { description: 'Done, no content' } : opt.data ? ok(opt.data, opt.list) : { description: 'OK' },
  };
  if (opt.body || opt.query || p.includes('{')) responses['400'] = err('Invalid input');
  if (access && access !== 'optional') responses['401'] = err('Not signed in, or the token expired');
  if (access && !['optional', 'user'].includes(access)) responses['403'] = err('Wrong role');
  if (p.includes('{')) responses['404'] = err('Not found');
  if (['/orders', '/products', '/categories', '/users', '/auth/register'].includes(p) && method === 'post') responses['409'] = err('Conflict: duplicate, or not enough stock');
  responses['429'] = err('Too many requests');

  const op = {
    tags: [tag],
    summary,
    ...(access && who[access] && { description: who[access] }),
    parameters: [...pathParams(p), ...(opt.query || [])],
    ...(opt.body && { requestBody: body(opt.body) }),
    ...(opt.upload && {
      requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } }, required: ['image'] } } } },
    }),
    ...(access && access !== 'optional' && { security: [{ bearer: [] }] }),
    ...(access === 'optional' && { security: [{}, { bearer: [] }] }),
    responses,
  };
  if (!op.parameters.length) delete op.parameters;
  paths[p] = { ...paths[p], [method]: op };
}

const doc = {
  openapi: '3.0.3',
  info: {
    title: 'E-commerce REST API',
    version: '1.0.0',
    description:
      'Node.js, Express and MongoDB. Every response is `{ success, data, meta? }`; errors are `{ success: false, message, errors? }`. ' +
      'Log in to get a short-lived access token for the `Authorization: Bearer` header; the refresh token lives in an httpOnly cookie.',
  },
  servers: [{ url: 'http://localhost:3000/api', description: 'Local' }, { url: 'http://localhost:8080/api', description: 'Docker compose' }],
  tags: ['Health', 'Auth', 'Users', 'Categories', 'Products', 'Cart', 'Orders', 'Payments', 'Admin'].map((name) => ({ name })),
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } }, schemas },
  paths,
};

const out = path.join(__dirname, '..', '..', 'docs', 'openapi.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
console.log(`written ${Object.values(paths).reduce((n, p) => n + Object.keys(p).length, 0)} operations to docs/openapi.json`);
