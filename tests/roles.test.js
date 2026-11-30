const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./setup');
const roleService = require('../src/services/roleService');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await roleService.ensureDefaults();
});

describe('admin creates users', () => {
  test('admin can create a user with a role', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const res = await request(app)
      .post('/api/users')
      .set(bearer(admin.token))
      .send({ name: 'Meera', email: 'Meera@test.com', password: 'Password1', role: 'customer' });
    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe('meera@test.com');
    expect(res.body.data.password).toBeUndefined();
    const login = await request(app).post('/api/auth/login').send({ email: 'meera@test.com', password: 'Password1' });
    expect(login.status).toBe(200);
  });

  test('duplicate email gives 409 and unknown role gives 400', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const body = { name: 'Meera', email: 'm@test.com', password: 'Password1' };
    await request(app).post('/api/users').set(bearer(admin.token)).send(body);
    const dup = await request(app).post('/api/users').set(bearer(admin.token)).send(body);
    expect(dup.status).toBe(409);
    const bad = await request(app)
      .post('/api/users')
      .set(bearer(admin.token))
      .send({ ...body, email: 'x@test.com', role: 'ghost' });
    expect(bad.status).toBe(400);
  });

  test('customer cannot create users', async () => {
    const customer = await makeUser(app);
    const res = await request(app)
      .post('/api/users')
      .set(bearer(customer.token))
      .send({ name: 'Meera', email: 'm@test.com', password: 'Password1' });
    expect(res.status).toBe(403);
  });

  test('admin can change a role but not their own', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const customer = await makeUser(app);
    await request(app).post('/api/roles').set(bearer(admin.token)).send({ name: 'support' });
    const ok = await request(app)
      .patch(`/api/users/${customer.user._id}/role`)
      .set(bearer(admin.token))
      .send({ role: 'support' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.role).toBe('support');
    const self = await request(app)
      .patch(`/api/users/${admin.user._id}/role`)
      .set(bearer(admin.token))
      .send({ role: 'customer' });
    expect(self.status).toBe(400);
  });
});

describe('roles and permissions', () => {
  test('list shows built-in roles and the permission catalogue', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const roles = await request(app).get('/api/roles').set(bearer(admin.token));
    expect(roles.body.data.map((r) => r.name)).toEqual(expect.arrayContaining(['admin', 'customer']));
    const perms = await request(app).get('/api/permissions').set(bearer(admin.token));
    expect(perms.body.data.some((p) => p.key === 'products.manage')).toBe(true);
  });

  test('custom role grants only what it lists', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const created = await request(app)
      .post('/api/roles')
      .set(bearer(admin.token))
      .send({ name: 'Stock-Clerk', permissions: ['products.manage'] });
    expect(created.status).toBe(201);
    expect(created.body.data.name).toBe('stock-clerk');

    const clerk = await makeUser(app, { role: 'stock-clerk' });
    const product = await request(app).get('/api/products').set(bearer(clerk.token));
    expect(product.status).toBe(200);
    const users = await request(app).get('/api/users').set(bearer(clerk.token));
    expect(users.status).toBe(403);
    const cat = await request(app).post('/api/categories').set(bearer(clerk.token)).send({ name: 'Nope' });
    expect(cat.status).toBe(403);
    const prod = await request(app)
      .post('/api/products')
      .set(bearer(clerk.token))
      .send({ name: 'Pen', sku: 'PEN-1', price: 10, stock: 5 });
    expect(prod.status).not.toBe(403);
  });

  test('editing permissions takes effect on the next request', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    await request(app).post('/api/roles').set(bearer(admin.token)).send({ name: 'helper', permissions: [] });
    const helper = await makeUser(app, { role: 'helper' });
    expect((await request(app).get('/api/users').set(bearer(helper.token))).status).toBe(403);
    await request(app).put('/api/roles/helper').set(bearer(admin.token)).send({ permissions: ['users.manage'] });
    expect((await request(app).get('/api/users').set(bearer(helper.token))).status).toBe(200);
  });

  test('unknown permission is rejected and admin role is locked', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const bad = await request(app).post('/api/roles').set(bearer(admin.token)).send({ name: 'odd', permissions: ['fly'] });
    expect(bad.status).toBe(400);
    const locked = await request(app).put('/api/roles/admin').set(bearer(admin.token)).send({ permissions: [] });
    expect(locked.status).toBe(400);
  });

  test('cannot delete built-in roles or roles in use', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    expect((await request(app).delete('/api/roles/customer').set(bearer(admin.token))).status).toBe(400);
    await request(app).post('/api/roles').set(bearer(admin.token)).send({ name: 'temp' });
    await makeUser(app, { role: 'temp' });
    expect((await request(app).delete('/api/roles/temp').set(bearer(admin.token))).status).toBe(409);
  });

  test('profile returns the permission list', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const me = await request(app).get('/api/users/me').set(bearer(admin.token));
    expect(me.body.data.permissions).toContain('roles.manage');
  });
});
