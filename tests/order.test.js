const request = require('supertest');
const app = require('../src/app');
const Product = require('../src/models/Product');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./setup');

let admin;
let customer;
let p1;
let p2;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
  customer = await makeUser(app);
  const cat = (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Misc' })).body.data;
  const add = async (body) =>
    (await request(app).post('/api/products').set(bearer(admin.token)).send({ ...body, category: cat._id })).body.data;
  p1 = await add({ name: 'Mouse', sku: 'm1', price: 100, salePrice: 80, stock: 10 });
  p2 = await add({ name: 'Keyboard', sku: 'k1', price: 250, stock: 3 });
});

const order = (token, items) => request(app).post('/api/orders').set(bearer(token)).send({ items });
const stockOf = async (id) => (await Product.findById(id)).stock;

describe('orders', () => {
  test('places an order, totals computed on the server, stock reduced', async () => {
    const res = await order(customer.token, [
      { productId: p1._id, quantity: 2 },
      { productId: p2._id, quantity: 1 },
    ]);
    expect(res.status).toBe(201);
    expect(res.body.data.totalAmount).toBe(410); // 2 * 80 + 250
    expect(res.body.data.status).toBe('pending');
    expect(await stockOf(p1._id)).toBe(8);
    expect(await stockOf(p2._id)).toBe(2);
  });

  test('ignores a price sent by the client', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set(bearer(customer.token))
      .send({ items: [{ productId: p1._id, quantity: 1, price: 1 }] });
    expect(res.body.data.totalAmount).toBe(80);
  });

  test('merges duplicate lines', async () => {
    const res = await order(customer.token, [
      { productId: p1._id, quantity: 2 },
      { productId: p1._id, quantity: 3 },
    ]);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(5);
  });

  test('insufficient stock: 409 and nothing is reduced', async () => {
    const res = await order(customer.token, [
      { productId: p1._id, quantity: 2 },
      { productId: p2._id, quantity: 4 },
    ]);
    expect(res.status).toBe(409);
    expect(await stockOf(p1._id)).toBe(10);
    expect(await stockOf(p2._id)).toBe(3);
  });

  test('inactive or unknown products cannot be ordered', async () => {
    await Product.updateOne({ _id: p1._id }, { status: 'inactive' });
    expect((await order(customer.token, [{ productId: p1._id, quantity: 1 }])).status).toBe(404);
    expect((await order(customer.token, [{ productId: '64b7f0c2a1b2c3d4e5f60718', quantity: 1 }])).status).toBe(404);
  });

  test('validation and auth', async () => {
    expect((await order(customer.token, [])).status).toBe(400);
    expect((await order(customer.token, [{ productId: p1._id, quantity: 0 }])).status).toBe(400);
    expect((await request(app).post('/api/orders').send({ items: [] })).status).toBe(401);
    expect((await order(admin.token, [{ productId: p1._id, quantity: 1 }])).status).toBe(403);
  });

  test('concurrent orders for the last units never oversell', async () => {
    const buyers = await Promise.all([1, 2, 3, 4, 5].map(() => makeUser(app)));
    const results = await Promise.all(buyers.map((b) => order(b.token, [{ productId: p2._id, quantity: 1 }])));
    const ok = results.filter((r) => r.status === 201).length;
    const rejected = results.filter((r) => r.status === 409).length;
    expect(ok).toBe(3);
    expect(rejected).toBe(2);
    expect(await stockOf(p2._id)).toBe(0);
  });

  test('customers only see their own orders', async () => {
    const other = await makeUser(app);
    const mine = (await order(customer.token, [{ productId: p1._id, quantity: 1 }])).body.data;
    await order(other.token, [{ productId: p1._id, quantity: 1 }]);

    const list = await request(app).get('/api/orders').set(bearer(customer.token));
    expect(list.body.meta.total).toBe(1);

    expect((await request(app).get(`/api/orders/${mine._id}`).set(bearer(other.token))).status).toBe(404);
    expect((await request(app).get(`/api/orders/${mine._id}`).set(bearer(customer.token))).status).toBe(200);

    const all = await request(app).get('/api/orders').set(bearer(admin.token));
    expect(all.body.meta.total).toBe(2);
    expect((await request(app).get(`/api/orders/${mine._id}`).set(bearer(admin.token))).status).toBe(200);
  });

  describe('status flow', () => {
    let o;
    beforeEach(async () => {
      o = (await order(customer.token, [{ productId: p1._id, quantity: 4 }])).body.data;
    });
    const setStatus = (token, status) =>
      request(app).patch(`/api/orders/${o._id}/status`).set(bearer(token)).send({ status });

    test('customer cannot change status', async () => {
      expect((await setStatus(customer.token, 'confirmed')).status).toBe(403);
    });

    test('follows the allowed path to delivered', async () => {
      for (const s of ['confirmed', 'processing', 'shipped', 'delivered']) {
        const res = await setStatus(admin.token, s);
        expect(res.status).toBe(200);
        expect(res.body.data.status).toBe(s);
      }
      expect((await setStatus(admin.token, 'cancelled')).status).toBe(400);
    });

    test('skipping steps is rejected', async () => {
      expect((await setStatus(admin.token, 'shipped')).status).toBe(400);
    });

    test('admin cancel restores stock, only once', async () => {
      expect(await stockOf(p1._id)).toBe(6);
      expect((await setStatus(admin.token, 'cancelled')).status).toBe(200);
      expect(await stockOf(p1._id)).toBe(10);
      expect((await setStatus(admin.token, 'cancelled')).status).toBe(400);
      expect(await stockOf(p1._id)).toBe(10);
    });

    test('customer can cancel own pending order only', async () => {
      const res = await request(app).patch(`/api/orders/${o._id}/cancel`).set(bearer(customer.token));
      expect(res.status).toBe(200);
      expect(await stockOf(p1._id)).toBe(10);

      const o2 = (await order(customer.token, [{ productId: p1._id, quantity: 1 }])).body.data;
      await request(app).patch(`/api/orders/${o2._id}/status`).set(bearer(admin.token)).send({ status: 'confirmed' });
      const late = await request(app).patch(`/api/orders/${o2._id}/cancel`).set(bearer(customer.token));
      expect(late.status).toBe(400);
    });
  });
});
