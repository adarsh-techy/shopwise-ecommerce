const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./setup');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe('auth', () => {
  const payload = { name: 'Asha', email: 'Asha@Test.com', password: 'Password1' };

  test('register returns token and hides password', async () => {
    const res = await request(app).post('/api/auth/register').send(payload);
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.user.email).toBe('asha@test.com');
  });

  test('cannot self-register as admin', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...payload, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('customer');
  });

  test('duplicate email gives 409', async () => {
    await request(app).post('/api/auth/register').send(payload);
    const res = await request(app).post('/api/auth/register').send(payload);
    expect(res.status).toBe(409);
  });

  test('weak payload gives 400 with field errors', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  test('login works and wrong password gives 401', async () => {
    await request(app).post('/api/auth/register').send(payload);
    const ok = await request(app).post('/api/auth/login').send({ email: payload.email, password: payload.password });
    expect(ok.status).toBe(200);
    const bad = await request(app).post('/api/auth/login').send({ email: payload.email, password: 'wrongpass1' });
    expect(bad.status).toBe(401);
  });

  test('profile needs a token', async () => {
    expect((await request(app).get('/api/users/me')).status).toBe(401);
    const { token } = await makeUser(app);
    const res = await request(app).get('/api/users/me').set(bearer(token));
    expect(res.status).toBe(200);
  });

  test('admin can list and deactivate users, customer cannot', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const customer = await makeUser(app);

    expect((await request(app).get('/api/users').set(bearer(customer.token))).status).toBe(403);

    const list = await request(app).get('/api/users').set(bearer(admin.token));
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(2);

    const off = await request(app)
      .patch(`/api/users/${customer.user._id}/status`)
      .set(bearer(admin.token))
      .send({ isActive: false });
    expect(off.body.data.isActive).toBe(false);

    // deactivated user is blocked even with an old token, and cannot log in
    expect((await request(app).get('/api/users/me').set(bearer(customer.token))).status).toBe(403);
    const login = await request(app).post('/api/auth/login').send({ email: customer.user.email, password: 'Password1' });
    expect(login.status).toBe(403);
  });

  test('admin cannot deactivate themselves', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const res = await request(app)
      .patch(`/api/users/${admin.user._id}/status`)
      .set(bearer(admin.token))
      .send({ isActive: false });
    expect(res.status).toBe(400);
  });
});
