const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

let admin;
let admin2;
let customer;
let product;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
  admin2 = await makeUser(app, { role: 'admin' });
  customer = await makeUser(app);
  const cat = (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Misc' })).body.data;
  product = (
    await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'Mouse', sku: 'm1', price: 100, stock: 10, category: cat._id })
  ).body.data;
});

const placeOrder = (quantity = 2) =>
  request(app).post('/api/orders').set(bearer(customer.token)).send({ items: [{ productId: product._id, quantity }] });
const list = (who, q = '') => request(app).get(`/api/notifications${q}`).set(bearer(who.token));

describe('notifications', () => {
  test('placing and cancelling an order notifies admins', async () => {
    const order = (await placeOrder()).body.data;
    let res = await list(admin);
    expect(res.status).toBe(200);
    expect(res.body.meta.unread).toBe(1);
    expect(res.body.data[0]).toMatchObject({ type: 'order_placed', read: false, order: order._id });
    expect(res.body.data[0].message).toContain('2 items');
    expect(res.body.data[0].message).toContain('₹200');
    expect(res.body.data[0].readBy).toBeUndefined();

    await request(app).patch(`/api/orders/${order._id}/cancel`).set(bearer(customer.token));
    res = await list(admin);
    expect(res.body.meta.unread).toBe(2);
    expect(res.body.data[0].type).toBe('order_cancelled');
  });

  test('read state is per admin; mark one and mark all', async () => {
    await placeOrder(1);
    await placeOrder(1);
    const [first] = (await list(admin)).body.data;

    expect((await request(app).patch(`/api/notifications/${first._id}/read`).set(bearer(admin.token))).status).toBe(200);
    let res = await list(admin);
    expect(res.body.meta.unread).toBe(1);
    expect(res.body.data.find((n) => n._id === first._id).read).toBe(true);
    expect((await list(admin, '?unread=true')).body.data).toHaveLength(1);
    expect((await list(admin2)).body.meta.unread).toBe(2);

    await request(app).patch('/api/notifications/read-all').set(bearer(admin.token));
    res = await list(admin);
    expect(res.body.meta.unread).toBe(0);
    expect((await list(admin2)).body.meta.unread).toBe(2);
  });

  test('filters by type and returns counts when asked', async () => {
    const first = (await placeOrder()).body.data;
    await placeOrder(1);
    await request(app).patch(`/api/orders/${first._id}/cancel`).set(bearer(customer.token));

    const cancelled = await list(admin, '?type=order_cancelled');
    expect(cancelled.body.meta.total).toBe(1);
    expect(cancelled.body.data[0].type).toBe('order_cancelled');
    expect(cancelled.body.meta.counts).toBeUndefined();

    const res = await list(admin, '?counts=true&limit=1');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.counts).toEqual({ all: 3, unread: 3, order_placed: 2, order_cancelled: 1 });
    expect((await list(admin, '?type=other')).status).toBe(400);
  });

  test('customers cannot see notifications; unknown id is 404', async () => {
    expect((await list(customer)).status).toBe(403);
    const missing = await request(app).patch('/api/notifications/64b7f0c2a1b2c3d4e5f60718/read').set(bearer(admin.token));
    expect(missing.status).toBe(404);
  });
});
