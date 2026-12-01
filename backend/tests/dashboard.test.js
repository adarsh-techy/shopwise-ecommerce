const request = require('supertest');
const app = require('../src/app');
const Order = require('../src/models/Order');
const { resolveRange } = require('../src/services/dashboardService');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

let admin;
let customer;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
  customer = await makeUser(app);
});

const post = (path, token, body) => request(app).post(path).set(bearer(token)).send(body);
const dash = (q = '') => request(app).get(`/api/dashboard${q}`).set(bearer(admin.token));
const ist = (day, time = '12:00:00') => new Date(`${day}T${time}+05:30`);

describe('dashboard', () => {
  test('empty store defaults to the last 30 days', async () => {
    const res = await dash();
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.revenue).toBe(0);
    expect(d.orders).toBe(0);
    expect(d.range.days).toBe(30);
    expect(d.series).toHaveLength(30);
    expect(d.customers.total).toBe(1);
  });

  test('totals skip cancelled orders; low stock and top products', async () => {
    const cat = (await post('/api/categories', admin.token, { name: 'Misc' })).body.data;
    const mouse = (await post('/api/products', admin.token, { name: 'Mouse', sku: 'm1', price: 100, stock: 10, category: cat._id })).body.data;
    const pad = (await post('/api/products', admin.token, { name: 'Pad', sku: 'p1', price: 50, stock: 3, category: cat._id })).body.data;

    await post('/api/orders', customer.token, { items: [{ productId: mouse._id, quantity: 2 }] });
    await post('/api/orders', customer.token, { items: [{ productId: pad._id, quantity: 1 }] });
    const gone = (await post('/api/orders', customer.token, { items: [{ productId: mouse._id, quantity: 1 }] })).body.data;
    await request(app).patch(`/api/orders/${gone._id}/cancel`).set(bearer(customer.token));

    const d = (await dash()).body.data;
    expect(d.revenue).toBe(250);
    expect(d.orders).toBe(3);
    expect(d.paidOrders).toBe(2);
    expect(d.status).toMatchObject({ pending: 2, cancelled: 1 });
    expect(d.series[d.series.length - 1]).toMatchObject({ revenue: 250, orders: 2 });
    expect(d.recent[0].user.name).toBe('customer');
    expect(d.topProducts[0]).toMatchObject({ name: 'Mouse', sold: 2, revenue: 200 });
    expect(d.products.low.map((p) => p.name)).toEqual(['Pad']);
  });

  test('filters by date range in IST and compares with the previous period', async () => {
    const cat = (await post('/api/categories', admin.token, { name: 'Misc' })).body.data;
    const mouse = (await post('/api/products', admin.token, { name: 'Mouse', sku: 'm1', price: 100, stock: 50, category: cat._id })).body.data;
    const place = async (when) => {
      const o = (await post('/api/orders', customer.token, { items: [{ productId: mouse._id, quantity: 1 }] })).body.data;
      await Order.collection.updateOne({ _id: Order.castObject({ _id: o._id })._id }, { $set: { createdAt: when } });
    };
    await place(ist('2026-03-10', '00:10:00'));
    await place(ist('2026-03-12'));
    await place(ist('2026-03-15', '23:50:00'));
    await place(ist('2026-03-16'));
    await place(ist('2026-03-05'));

    const d = (await dash('?from=2026-03-10&to=2026-03-15')).body.data;
    expect(d.range).toMatchObject({ from: '2026-03-10', to: '2026-03-15', days: 6, bucket: 'day' });
    expect(d.orders).toBe(3);
    expect(d.revenue).toBe(300);
    expect(d.series.map((s) => s.orders)).toEqual([1, 0, 1, 0, 0, 1]);
    expect(d.previous).toMatchObject({ revenue: 100, orders: 1 });

    const year = (await dash('?from=2026-01-01&to=2026-12-31')).body.data;
    expect(year.range.bucket).toBe('month');
    expect(year.series).toHaveLength(12);
    expect(year.series[2]).toMatchObject({ date: '2026-03', orders: 5 });
  });

  test('rejects bad ranges; customers cannot read it', async () => {
    expect((await dash('?from=2026-03-10&to=2026-03-01')).status).toBe(400);
    expect((await dash('?from=2026-02-31')).status).toBe(400);
    expect((await dash('?from=10-03-2026')).status).toBe(400);
    expect((await dash('?from=2010-01-01&to=2026-01-01')).status).toBe(400);
    expect((await request(app).get('/api/dashboard').set(bearer(customer.token))).status).toBe(403);
  });

  test('range math', () => {
    const r = resolveRange({ from: '2026-03-01', to: '2026-03-31' });
    expect(r.days).toBe(31);
    expect(r.range.$gte.toISOString()).toBe('2026-02-28T18:30:00.000Z');
    expect(r.range.$lt.toISOString()).toBe('2026-03-31T18:30:00.000Z');
    expect(r.prev.$gte.toISOString()).toBe('2026-01-28T18:30:00.000Z');
  });
});
