const request = require('supertest');
const app = require('../src/app');
const mongoose = require('mongoose');
const Product = require('../src/models/Product');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./setup');
const roleService = require('../src/services/roleService');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await roleService.ensureDefaults();
});

const makeProduct = (over = {}) =>
  Product.create({ name: 'Mug', sku: `MUG-${Math.random()}`, price: 200, stock: 10, category: new mongoose.Types.ObjectId(), ...over });

describe('server side cart', () => {
  test('customer saves and reads their cart with live prices', async () => {
    const customer = await makeUser(app);
    const p = await makeProduct();
    const saved = await request(app)
      .put('/api/cart')
      .set(bearer(customer.token))
      .send({ items: [{ productId: String(p._id), quantity: 2 }] });
    expect(saved.status).toBe(200);
    expect(saved.body.data.total).toBe(400);
    const read = await request(app).get('/api/cart').set(bearer(customer.token));
    expect(read.body.data.items[0].quantity).toBe(2);
  });

  test('cart needs login', async () => {
    expect((await request(app).get('/api/cart')).status).toBe(401);
  });

  test('admin can see carts, customer cannot', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const customer = await makeUser(app);
    const p = await makeProduct();
    await request(app)
      .put('/api/cart')
      .set(bearer(customer.token))
      .send({ items: [{ productId: String(p._id), quantity: 1 }] });
    const list = await request(app).get('/api/carts').set(bearer(admin.token));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].user.email).toBeDefined();
    const denied = await request(app).get('/api/carts').set(bearer(customer.token));
    expect(denied.status).toBe(403);
  });
});
