const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

let admin;
let asha;
let ravi;
let product;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
  asha = await makeUser(app, { email: 'asha@test.com' });
  ravi = await makeUser(app, { email: 'ravi@test.com' });
  await User.updateOne({ email: 'ravi@test.com' }, { name: 'Ravi Kumar', phone: '9876500000' });
  const cat = (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Misc' })).body.data;
  product = (
    await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'Mouse', sku: 'm1', price: 100, stock: 50, category: cat._id })
  ).body.data;
});

const buy = (who, quantity) =>
  request(app).post('/api/orders').set(bearer(who.token)).send({ items: [{ productId: product._id, quantity }] });
const clients = (q = '') => request(app).get(`/api/clients${q}`).set(bearer(admin.token));

describe('clients', () => {
  test('lists customers only, with order totals that skip cancelled orders', async () => {
    await buy(asha, 2);
    const gone = (await buy(asha, 5)).body.data;
    await request(app).patch(`/api/orders/${gone._id}/cancel`).set(bearer(asha.token));

    const res = await clients();
    expect(res.status).toBe(200);
    expect(res.body.data.map((c) => c.email).sort()).toEqual(['asha@test.com', 'ravi@test.com']);
    const a = res.body.data.find((c) => c.email === 'asha@test.com');
    expect(a.stats).toMatchObject({ orders: 2, spent: 200 });
    expect(a.password).toBeUndefined();
    expect(a.tokenVersion).toBeUndefined();
    expect(res.body.data.find((c) => c.email === 'ravi@test.com').stats).toMatchObject({ orders: 0, spent: 0 });
    expect(res.body.meta.summary).toMatchObject({ total: 2, active: 2, inactive: 0 });
  });

  test('search by name or phone, filter by status, sort by spend', async () => {
    await buy(ravi, 3);
    await buy(asha, 1);
    expect((await clients('?search=9876500')).body.data.map((c) => c.name)).toEqual(['Ravi Kumar']);
    expect((await clients('?sort=spent_desc')).body.data[0].name).toBe('Ravi Kumar');
    await request(app).patch(`/api/users/${asha.user._id}/status`).set(bearer(admin.token)).send({ isActive: false });
    expect((await clients('?status=inactive')).body.data.map((c) => c.email)).toEqual(['asha@test.com']);
  });

  test('one client: profile, stats, orders and favourite products', async () => {
    await buy(ravi, 3);
    await buy(ravi, 1);
    const res = await request(app).get(`/api/clients/${ravi.user._id}`).set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Ravi Kumar', phone: '9876500000', stats: { orders: 2, spent: 400 } });
    expect(res.body.data.orders).toHaveLength(2);
    expect(res.body.data.orders[0].units).toBe(1);
    expect(res.body.data.topProducts[0]).toMatchObject({ name: 'Mouse', sold: 4 });
  });

  test('admins are not clients; customers cannot read clients', async () => {
    expect((await request(app).get(`/api/clients/${admin.user._id}`).set(bearer(admin.token))).status).toBe(404);
    expect((await request(app).get('/api/clients').set(bearer(asha.token))).status).toBe(403);
  });
});
