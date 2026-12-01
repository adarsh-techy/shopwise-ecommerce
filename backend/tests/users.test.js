const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe('admin manages users', () => {
  test('admin can create a user with a role', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const res = await request(app)
      .post('/api/users')
      .set(bearer(admin.token))
      .send({ name: 'Meera', email: 'Meera@test.com', password: 'Password1', role: 'customer' });
    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe('meera@test.com');
    expect(res.body.data.role).toBe('customer');
    expect(res.body.data.password).toBeUndefined();
    const login = await request(app).post('/api/auth/login').send({ email: 'meera@test.com', password: 'Password1' });
    expect(login.status).toBe(200);
  });

  test('duplicate email gives 409 and any role other than admin or customer gives 400', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const body = { name: 'Meera', email: 'm@test.com', password: 'Password1' };
    await request(app).post('/api/users').set(bearer(admin.token)).send(body);
    const dup = await request(app).post('/api/users').set(bearer(admin.token)).send(body);
    expect(dup.status).toBe(409);
    for (const role of ['manager', 'support', 'ghost']) {
      const bad = await request(app)
        .post('/api/users')
        .set(bearer(admin.token))
        .send({ ...body, email: `${role}@test.com`, role });
      expect(bad.status).toBe(400);
    }
  });

  test('customer cannot create users or reach admin endpoints', async () => {
    const customer = await makeUser(app);
    const create = await request(app)
      .post('/api/users')
      .set(bearer(customer.token))
      .send({ name: 'Meera', email: 'm@test.com', password: 'Password1', role: 'admin' });
    expect(create.status).toBe(403);
    for (const path of ['/api/users', '/api/carts']) {
      expect((await request(app).get(path).set(bearer(customer.token))).status).toBe(403);
    }
  });

  test('role and password changes apply to the very next request', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const other = await makeUser(app, { role: 'admin' });
    expect((await request(app).get('/api/users').set(bearer(other.token))).status).toBe(200);
    await request(app).patch(`/api/users/${other.user._id}/role`).set(bearer(admin.token)).send({ role: 'customer' });
    expect((await request(app).get('/api/users').set(bearer(other.token))).status).toBe(403);

    expect((await request(app).get('/api/users/me').set(bearer(admin.token))).status).toBe(200);
    await request(app)
      .patch('/api/users/me')
      .set(bearer(admin.token))
      .send({ currentPassword: 'Password1', password: 'Password2' });
    expect((await request(app).get('/api/users/me').set(bearer(admin.token))).status).toBe(401);
  });

  test('admin can promote and demote but not change their own role', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const customer = await makeUser(app);
    const up = await request(app)
      .patch(`/api/users/${customer.user._id}/role`)
      .set(bearer(admin.token))
      .send({ role: 'admin' });
    expect(up.status).toBe(200);
    expect(up.body.data.role).toBe('admin');
    const down = await request(app)
      .patch(`/api/users/${customer.user._id}/role`)
      .set(bearer(admin.token))
      .send({ role: 'customer' });
    expect(down.body.data.role).toBe('customer');
    const bad = await request(app)
      .patch(`/api/users/${customer.user._id}/role`)
      .set(bearer(admin.token))
      .send({ role: 'manager' });
    expect(bad.status).toBe(400);
    const self = await request(app)
      .patch(`/api/users/${admin.user._id}/role`)
      .set(bearer(admin.token))
      .send({ role: 'customer' });
    expect(self.status).toBe(400);
  });

  test('role endpoints no longer exist', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    expect((await request(app).get('/api/roles').set(bearer(admin.token))).status).toBe(404);
    expect((await request(app).get('/api/permissions').set(bearer(admin.token))).status).toBe(404);
  });

  test('profile has the role and no permission list', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const me = await request(app).get('/api/users/me').set(bearer(admin.token));
    expect(me.body.data.role).toBe('admin');
    expect(me.body.data.permissions).toBeUndefined();
  });
});
