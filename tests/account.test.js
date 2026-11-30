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

describe('forgot and reset password', () => {
  test('full reset flow, token works once', async () => {
    const u = await makeUser(app, { email: 'reset@test.com' });
    const forgot = await request(app).post('/api/auth/forgot-password').send({ email: 'reset@test.com' });
    expect(forgot.status).toBe(200);
    const token = forgot.body.data.resetToken;
    expect(token).toHaveLength(64);

    const reset = await request(app).post('/api/auth/reset-password').send({ token, password: 'NewPassword1' });
    expect(reset.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email: u.user.email, password: 'NewPassword1' });
    expect(login.status).toBe(200);

    const again = await request(app).post('/api/auth/reset-password').send({ token, password: 'Another123' });
    expect(again.status).toBe(400);
  });

  test('unknown email gets the same answer without a token', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'ghost@test.com' });
    expect(res.status).toBe(200);
    expect(res.body.data).toBeUndefined();
  });

  test('bad token and weak password are rejected', async () => {
    const bad = await request(app).post('/api/auth/reset-password').send({ token: 'a'.repeat(64), password: 'NewPassword1' });
    expect(bad.status).toBe(400);
    const weak = await request(app).post('/api/auth/reset-password').send({ token: 'a'.repeat(64), password: '1' });
    expect(weak.status).toBe(400);
  });
});

describe('profile', () => {
  test('update name, phone and address', async () => {
    const u = await makeUser(app);
    const res = await request(app)
      .patch('/api/users/me')
      .set(bearer(u.token))
      .send({ name: 'New Name', phone: '9999999999', address: '12 MG Road, Kochi' });
    expect(res.status).toBe(200);
    expect(res.body.data.address).toBe('12 MG Road, Kochi');
  });

  test('changing password needs the current one', async () => {
    const u = await makeUser(app);
    const missing = await request(app).patch('/api/users/me').set(bearer(u.token)).send({ password: 'NewPassword1' });
    expect(missing.status).toBe(400);
    const wrong = await request(app)
      .patch('/api/users/me')
      .set(bearer(u.token))
      .send({ currentPassword: 'nope12345', password: 'NewPassword1' });
    expect(wrong.status).toBe(400);
    const ok = await request(app)
      .patch('/api/users/me')
      .set(bearer(u.token))
      .send({ currentPassword: 'Password1', password: 'NewPassword1' });
    expect(ok.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email: u.user.email, password: 'NewPassword1' });
    expect(login.status).toBe(200);
  });
});

describe('product images', () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64'
  );

  test('admin uploads an image and it is served', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const res = await request(app).post('/api/uploads').set(bearer(admin.token)).attach('image', png, 'tiny.png');
    expect(res.status).toBe(201);
    expect(res.body.data.url).toMatch(/^\/uploads\/.+\.png$/);
    const file = await request(app).get(res.body.data.url);
    expect(file.status).toBe(200);
  });

  test('non-images and customers are refused', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const customer = await makeUser(app);
    const text = await request(app).post('/api/uploads').set(bearer(admin.token)).attach('image', Buffer.from('hi'), 'a.txt');
    expect(text.status).toBe(400);
    const denied = await request(app).post('/api/uploads').set(bearer(customer.token)).attach('image', png, 'tiny.png');
    expect(denied.status).toBe(403);
  });
});
