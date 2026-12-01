const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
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

  test('changing email needs the current password and a free address', async () => {
    const u = await makeUser(app);
    const other = await makeUser(app, { email: 'taken@test.com' });
    const send = (body) => request(app).patch('/api/users/me').set(bearer(u.token)).send(body);

    expect((await send({ email: 'new@test.com' })).status).toBe(400);
    expect((await send({ email: 'new@test.com', currentPassword: 'wrong12345' })).status).toBe(400);
    expect((await send({ email: other.user.email, currentPassword: 'Password1' })).status).toBe(409);

    const ok = await send({ email: 'New@Test.com', currentPassword: 'Password1' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.email).toBe('new@test.com');
    const login = await request(app).post('/api/auth/login').send({ email: 'new@test.com', password: 'Password1' });
    expect(login.status).toBe(200);
  });

  test('saving the same email with other details needs no password', async () => {
    const u = await makeUser(app);
    const res = await request(app)
      .patch('/api/users/me')
      .set(bearer(u.token))
      .send({ name: 'Same Mail', email: u.user.email, phone: '+91 98765-43210' });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Same Mail');
  });

  test('bad phone and role changes are not accepted', async () => {
    const u = await makeUser(app);
    const phone = await request(app).patch('/api/users/me').set(bearer(u.token)).send({ phone: 'call me' });
    expect(phone.status).toBe(400);
    const role = await request(app).patch('/api/users/me').set(bearer(u.token)).send({ name: 'Sneaky', role: 'admin' });
    expect(role.status).toBe(200);
    expect(role.body.data.role).toBe('customer');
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

  test('too large or wrong field gives a 4xx, not a 500', async () => {
    const admin = await makeUser(app, { role: 'admin' });
    const big = Buffer.alloc(3 * 1024 * 1024, 0);
    const tooBig = await request(app).post('/api/uploads').set(bearer(admin.token)).attach('image', big, { filename: 'big.png', contentType: 'image/png' });
    expect(tooBig.status).toBe(413);
    const wrongField = await request(app).post('/api/uploads').set(bearer(admin.token)).attach('photo', png, 'tiny.png');
    expect(wrongField.status).toBe(400);
  });
});

describe('sessions after a password change', () => {
  test('old tokens stop working, the new one works', async () => {
    const u = await makeUser(app);
    const second = (await request(app).post('/api/auth/login').send({ email: u.user.email, password: 'Password1' })).body.data.token;

    const res = await request(app)
      .patch('/api/users/me')
      .set(bearer(u.token))
      .send({ currentPassword: 'Password1', password: 'NewPassword1' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();

    expect((await request(app).get('/api/users/me').set(bearer(u.token))).status).toBe(401);
    expect((await request(app).get('/api/users/me').set(bearer(second))).status).toBe(401);
    expect((await request(app).get('/api/users/me').set(bearer(res.body.token))).status).toBe(200);
  });

  test('password reset logs out existing sessions', async () => {
    const u = await makeUser(app, { email: 'out@test.com' });
    const forgot = await request(app).post('/api/auth/forgot-password').send({ email: 'out@test.com' });
    await request(app).post('/api/auth/reset-password').send({ token: forgot.body.data.resetToken, password: 'Another123' });
    expect((await request(app).get('/api/users/me').set(bearer(u.token))).status).toBe(401);
  });

  test('profile edits without a password change keep the session', async () => {
    const u = await makeUser(app);
    await request(app).patch('/api/users/me').set(bearer(u.token)).send({ name: 'Still Here' });
    expect((await request(app).get('/api/users/me').set(bearer(u.token))).status).toBe(200);
  });
});

describe('error responses', () => {
  test('unknown route 404, bad JSON 400, bad id 400, missing token 401', async () => {
    expect((await request(app).get('/api/nope')).status).toBe(404);
    const badJson = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(badJson.status).toBe(400);
    expect(badJson.body).toMatchObject({ success: false, message: 'Malformed JSON body' });
    expect((await request(app).get('/api/products/not-an-id')).status).toBe(400);
    expect((await request(app).get('/api/orders')).status).toBe(401);
  });
});
