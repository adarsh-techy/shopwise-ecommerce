const request = require('supertest');
const app = require('../src/app');
const audit = require('../src/services/auditService');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

let admin;
let customer;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
  customer = await makeUser(app);
  await audit.flush();
});

const log = async (q = {}) => {
  await audit.flush();
  return request(app).get('/api/audit').query(q).set(bearer(admin.token));
};

describe('audit log', () => {
  test('records product changes with who did it and what changed', async () => {
    const cat = (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Misc' })).body.data;
    const p = (await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'Mouse', sku: 'm1', price: 100, stock: 5, category: cat._id })).body.data;
    await request(app).put(`/api/products/${p._id}`).set(bearer(admin.token)).send({ price: 120, stock: 5 });
    await request(app).delete(`/api/products/${p._id}`).set(bearer(admin.token));

    const res = await log({ area: 'product' });
    expect(res.status).toBe(200);
    expect(res.body.data.map((e) => e.action)).toEqual(['product.delete', 'product.update', 'product.create']);
    const [, update, create] = res.body.data;
    expect(update.changes).toEqual([{ field: 'price', from: 100, to: 120 }]);
    expect(update.actor).toMatchObject({ email: admin.user.email, role: 'admin' });
    expect(update.entity).toMatchObject({ type: 'product', id: p._id, label: 'Mouse (M1)' });
    expect(create.changes.find((c) => c.field === 'name')).toEqual({ field: 'name', from: null, to: 'Mouse' });
  });

  test('records sign-ins, failed sign-ins and order status changes', async () => {
    await request(app).post('/api/auth/login').send({ email: customer.user.email, password: 'wrong-password' });
    const cat = (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Misc' })).body.data;
    const p = (await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'Pen', sku: 'p1', price: 10, stock: 5, category: cat._id })).body.data;
    const order = (await request(app).post('/api/orders').set(bearer(customer.token)).send({ items: [{ productId: p._id, quantity: 1 }] })).body.data;
    await request(app).patch(`/api/orders/${order._id}/status`).set(bearer(admin.token)).send({ status: 'confirmed' });

    const failed = (await log({ action: 'auth.login_failed' })).body.data;
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ outcome: 'failure', entity: { label: customer.user.email } });
    expect(failed[0].actor).toBeUndefined();

    const logins = (await log({ action: 'auth.login' })).body.data;
    expect(logins.length).toBeGreaterThanOrEqual(2);

    const status = (await log({ area: 'order' })).body.data[0];
    expect(status).toMatchObject({ action: 'order.status', changes: [{ field: 'status', from: 'pending', to: 'confirmed' }] });
  });

  test('filters, searches and counts per area', async () => {
    await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Garden' });
    await request(app).post('/api/auth/login').send({ email: 'nobody@test.com', password: 'whatever1' });

    const res = await log({ counts: true, search: 'garden' });
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].action).toBe('category.create');
    expect(res.body.meta.counts.category).toBe(1);

    const all = await log({ counts: true });
    expect(all.body.meta.counts.failures).toBe(1);
    expect(all.body.meta.counts.all).toBe(all.body.meta.counts.auth + all.body.meta.counts.category);
    expect((await log({ action: 'nope' })).status).toBe(400);
    expect((await request(app).get('/api/audit').set(bearer(customer.token))).status).toBe(403);
  });
});
