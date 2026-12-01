const request = require('supertest');
const app = require('../src/app');
const mongoose = require('mongoose');
const Product = require('../src/models/Product');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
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
    expect(list.body.summary).toMatchObject({ carts: 1, units: 1, value: 200, issues: 0 });
    const denied = await request(app).get('/api/carts').set(bearer(customer.token));
    expect(denied.status).toBe(403);
  });

  test('admin carts: search, sort by value, summary, stock issues and main image', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const ann = await makeUser(app, { email: 'ann@test.com' });
    const bob = await makeUser(app, { email: 'bob@test.com' });
    const mug = await makeProduct({ images: ['/uploads/mug.webp'], price: 200, salePrice: 150 });
    const lamp = await makeProduct({ name: 'Lamp', price: 900, stock: 1 });
    await request(app).put('/api/cart').set(bearer(ann.token)).send({ items: [{ productId: String(mug._id), quantity: 2 }] });
    await request(app).put('/api/cart').set(bearer(bob.token)).send({ items: [{ productId: String(lamp._id), quantity: 3 }] });

    const all = await request(app).get('/api/carts').query({ sort: 'value_desc' }).set(bearer(admin.token));
    expect(all.status).toBe(200);
    expect(all.body.data.map((c) => c.user.email)).toEqual(['bob@test.com', 'ann@test.com']);
    expect(all.body.data[0].items[0]).toMatchObject({ available: false, lineTotal: 2700 });
    expect(all.body.data[1].items[0]).toMatchObject({ image: '/uploads/mug.webp', unitPrice: 150, available: true });
    expect(all.body.summary).toMatchObject({ carts: 2, units: 5, value: 3000, issues: 1 });

    const found = await request(app).get('/api/carts').query({ search: 'ann' }).set(bearer(admin.token));
    expect(found.body.data).toHaveLength(1);
    expect(found.body.meta.total).toBe(1);
    expect(found.body.summary.carts).toBe(2);
    expect((await request(app).get('/api/carts').query({ sort: 'bogus' }).set(bearer(admin.token))).status).toBe(400);
  });
});
