const request = require('supertest');
const app = require('../src/app');
const Product = require('../src/models/Product');
const Order = require('../src/models/Order');
const db = require('../src/config/db');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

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
  test('structured delivery address is validated, stored and turned into one line', async () => {
    const shipping = { phone: '9876543210', address: '12 MG Road, Ernakulam', district: 'Ernakulam', state: 'Kerala', pincode: '682011' };
    const send = (sh) => request(app).post('/api/orders').set(bearer(customer.token)).send({ items: [{ productId: p1._id, quantity: 1 }], shipping: sh });
    const res = await send(shipping);
    expect(res.status).toBe(201);
    expect(res.body.data.shipping).toEqual(shipping);
    expect(res.body.data.shippingAddress).toBe('12 MG Road, Ernakulam, Ernakulam, Kerala - 682011');

    expect((await send({ ...shipping, phone: '12345' })).status).toBe(400);
    expect((await send({ ...shipping, pincode: '0123' })).status).toBe(400);
    expect((await send({ ...shipping, state: 'Atlantis' })).status).toBe(400);
    const { district, ...noDistrict } = shipping;
    expect((await send(noDistrict)).status).toBe(400);

    const found = await request(app).get('/api/orders?search=9876543210').set(bearer(admin.token));
    expect(found.body.data).toHaveLength(1);
  });

  test('products in a hidden category cannot be ordered, and nothing is reserved', async () => {
    await request(app).put(`/api/categories/${p1.category}`).set(bearer(admin.token)).send({ isActive: false });
    const res = await order(customer.token, [{ productId: p1._id, quantity: 1 }]);
    expect(res.status).toBe(404);
    expect(await stockOf(p1._id)).toBe(10);
    await request(app).put(`/api/categories/${p1.category}`).set(bearer(admin.token)).send({ isActive: true });
    expect((await order(customer.token, [{ productId: p1._id, quantity: 1 }])).status).toBe(201);
  });

  test('admin order view adds customer stats and live product info; customers do not get it', async () => {
    const first = (await order(customer.token, [{ productId: p1._id, quantity: 2 }])).body.data;
    const gone = (await order(customer.token, [{ productId: p2._id, quantity: 1 }])).body.data;
    await request(app).patch(`/api/orders/${gone._id}/cancel`).set(bearer(customer.token));

    const res = await request(app).get(`/api/orders/${first._id}`).set(bearer(admin.token));
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.customerStats).toMatchObject({ orders: 2, spent: 160 });
    expect(d.productInfo[p1._id]).toMatchObject({ stock: 8, status: 'active' });
    expect(d.user.email).toBe(customer.user.email);

    const mine = (await request(app).get(`/api/orders/${first._id}`).set(bearer(customer.token))).body.data;
    expect(mine.customerStats).toBeUndefined();
    expect(mine.productInfo).toBeUndefined();
    expect(mine.user.phone).toBeUndefined();
  });

  test('places an order, totals computed on the server, stock reduced', async () => {
    const res = await order(customer.token, [
      { productId: p1._id, quantity: 2 },
      { productId: p2._id, quantity: 1 },
    ]);
    expect(res.status).toBe(201);
    expect(res.body.data.totalAmount).toBe(410);
    expect(res.body.data.status).toBe('pending');
    expect(await stockOf(p1._id)).toBe(8);
    expect(await stockOf(p2._id)).toBe(2);
  });

  test('order items keep the product image; older orders without one get it from the product', async () => {
    await Product.updateOne({ _id: p1._id }, { images: ['/uploads/mouse.webp'] });
    const placed = (await order(customer.token, [{ productId: p1._id, quantity: 1 }, { productId: p2._id, quantity: 1 }])).body.data;
    expect(placed.items.map((i) => i.image)).toEqual(['/uploads/mouse.webp', '']);

    await Order.updateOne({ _id: placed._id }, { $unset: { 'items.0.image': 1 } });
    await Product.updateOne({ _id: p2._id }, { image: '/uploads/keyboard.webp' });
    const mine = (await request(app).get('/api/orders').set(bearer(customer.token))).body.data[0];
    expect(mine.items.map((i) => i.image)).toEqual(['/uploads/mouse.webp', '/uploads/keyboard.webp']);
    const one = (await request(app).get(`/api/orders/${placed._id}`).set(bearer(customer.token))).body.data;
    expect(one.items.map((i) => i.image)).toEqual(['/uploads/mouse.webp', '/uploads/keyboard.webp']);
    expect(one.itemProducts).toBeUndefined();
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

  test('orders run inside a MongoDB transaction on a replica set', async () => {
    expect(await db.supportsTransactions()).toBe(true);
    const placed = await order(customer.token, [{ productId: p1._id, quantity: 1 }]);
    expect(placed.status).toBe(201);
    expect(await Order.countDocuments()).toBe(1);
  });

  test('a failed order inside a transaction leaves no order and no stock change', async () => {
    const res = await order(customer.token, [
      { productId: p1._id, quantity: 5 },
      { productId: '64b7f0c2a1b2c3d4e5f60718', quantity: 1 },
    ]);
    expect(res.status).toBe(404);
    expect(await stockOf(p1._id)).toBe(10);
    expect(await Order.countDocuments()).toBe(0);
  });

  describe('without transactions (standalone MongoDB fallback)', () => {
    beforeEach(() => db.setTransactionSupport(false));
    afterEach(() => db.setTransactionSupport(undefined));

    test('a failing line puts back the stock already taken', async () => {
      const res = await order(customer.token, [
        { productId: p1._id, quantity: 2 },
        { productId: p2._id, quantity: 4 },
      ]);
      expect(res.status).toBe(409);
      expect(await stockOf(p1._id)).toBe(10);
      expect(await Order.countDocuments()).toBe(0);
    });

    test('concurrent orders still never oversell', async () => {
      const buyers = await Promise.all([1, 2, 3, 4, 5].map(() => makeUser(app)));
      const results = await Promise.all(buyers.map((b) => order(b.token, [{ productId: p2._id, quantity: 1 }])));
      expect(results.filter((r) => r.status === 201)).toHaveLength(3);
      expect(await stockOf(p2._id)).toBe(0);
    });

    test('cancelling restores stock', async () => {
      const o = (await order(customer.token, [{ productId: p1._id, quantity: 3 }])).body.data;
      expect(await stockOf(p1._id)).toBe(7);
      await request(app).patch(`/api/orders/${o._id}/cancel`).set(bearer(customer.token));
      expect(await stockOf(p1._id)).toBe(10);
    });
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

  describe('admin filters and summary', () => {
    let a;
    let b;
    let c;
    const list = (q) => request(app).get('/api/orders').query(q).set(bearer(admin.token));
    beforeEach(async () => {
      a = (await order(customer.token, [{ productId: p1._id, quantity: 1 }])).body.data;
      b = (await order(customer.token, [{ productId: p2._id, quantity: 2 }])).body.data;
      c = (await order(customer.token, [{ productId: p1._id, quantity: 3 }])).body.data;
      await Order.collection.updateOne({ _id: new Order.base.Types.ObjectId(a._id) }, { $set: { createdAt: new Date('2026-01-10T10:00:00+05:30'), paymentMethod: 'upi' } });
      await Order.collection.updateOne({ _id: new Order.base.Types.ObjectId(b._id) }, { $set: { createdAt: new Date('2026-01-11T23:30:00+05:30') } });
      await Order.collection.updateOne({ _id: new Order.base.Types.ObjectId(c._id) }, { $set: { createdAt: new Date('2026-01-12T00:15:00+05:30') } });
      await request(app).patch(`/api/orders/${b._id}/status`).set(bearer(admin.token)).send({ status: 'confirmed' });
    });

    test('filters by whole days in store time', async () => {
      const res = await list({ from: '2026-01-11', to: '2026-01-11' });
      expect(res.body.data.map((o) => o._id)).toEqual([b._id]);
      expect((await list({ from: '2026-01-11' })).body.meta.total).toBe(2);
      expect((await list({ to: '2026-01-10' })).body.meta.total).toBe(1);
      expect((await list({ from: '2026-01-12', to: '2026-01-11' })).status).toBe(400);
      expect((await list({ from: '2026-02-30' })).status).toBe(400);
    });

    test('searches order id, product and customer, and filters by payment', async () => {
      expect((await list({ search: `#${a._id.slice(-8).toUpperCase()}` })).body.data.map((o) => o._id)).toEqual([a._id]);
      expect((await list({ search: 'keyboard' })).body.data.map((o) => o._id)).toEqual([b._id]);
      expect((await list({ search: customer.user.email })).body.meta.total).toBe(3);
      expect((await list({ search: 'nobody-here' })).body.meta.total).toBe(0);
      expect((await list({ payment: 'upi' })).body.data.map((o) => o._id)).toEqual([a._id]);
    });

    test('sorts by date or total', async () => {
      expect((await list({ sort: 'oldest' })).body.data.map((o) => o._id)).toEqual([a._id, b._id, c._id]);
      expect((await list({ sort: 'total_desc' })).body.data[0]._id).toBe(b._id);
      expect((await list({ sort: 'total_asc' })).body.data[0]._id).toBe(a._id);
      expect((await list({ sort: 'sideways' })).status).toBe(400);
    });

    test('summary counts each status for the same filters', async () => {
      const res = await request(app).get('/api/orders/summary').set(bearer(admin.token));
      expect(res.status).toBe(200);
      expect(res.body.data.all).toEqual({ count: 3, total: 80 + 500 + 240 });
      expect(res.body.data.statuses.pending).toEqual({ count: 2, total: 320 });
      expect(res.body.data.statuses.confirmed).toEqual({ count: 1, total: 500 });
      expect(res.body.data.statuses.delivered).toEqual({ count: 0, total: 0 });

      const day = await request(app).get('/api/orders/summary').query({ from: '2026-01-12' }).set(bearer(admin.token));
      expect(day.body.data.all.count).toBe(1);
      expect((await request(app).get('/api/orders/summary').set(bearer(customer.token))).status).toBe(403);
    });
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

    test('status history records each step, when and by whom', async () => {
      await setStatus(admin.token, 'confirmed');
      await setStatus(admin.token, 'processing');
      const res = await request(app).get(`/api/orders/${o._id}`).set(bearer(customer.token));
      const history = res.body.data.statusHistory;
      expect(history.map((h) => [h.status, h.by])).toEqual([
        ['pending', 'customer'],
        ['confirmed', 'admin'],
        ['processing', 'admin'],
      ]);
      expect(history.every((h) => !Number.isNaN(Date.parse(h.changedAt)))).toBe(true);

      await request(app).patch(`/api/orders/${o._id}/status`).set(bearer(admin.token)).send({ status: 'cancelled' });
      const after = await request(app).get(`/api/orders/${o._id}`).set(bearer(customer.token));
      expect(after.body.data.statusHistory.at(-1)).toMatchObject({ status: 'cancelled', by: 'admin' });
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
      expect(res.body.data.statusHistory.at(-1)).toMatchObject({ status: 'cancelled', by: 'customer' });
      expect(await stockOf(p1._id)).toBe(10);

      const o2 = (await order(customer.token, [{ productId: p1._id, quantity: 1 }])).body.data;
      await request(app).patch(`/api/orders/${o2._id}/status`).set(bearer(admin.token)).send({ status: 'confirmed' });
      const late = await request(app).patch(`/api/orders/${o2._id}/cancel`).set(bearer(customer.token));
      expect(late.status).toBe(400);
    });
  });
});
