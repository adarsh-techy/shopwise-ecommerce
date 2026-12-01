const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const RefreshToken = require('../src/models/RefreshToken');
const { startDb, stopDb, clearDb, bearer } = require('./helpers/setup');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

const creds = { name: 'Asha', email: 'asha@test.com', password: 'Password1' };
const cookieOf = (res) => (res.headers['set-cookie'] || []).find((c) => c.startsWith('sw_refresh='));
const valueOf = (cookie) => cookie.split(';')[0];
const refresh = (cookie) => request(app).post('/api/auth/refresh').set('Cookie', cookie ? valueOf(cookie) : '');

async function signUp() {
  const res = await request(app).post('/api/auth/register').send(creds);
  return { token: res.body.data.token, cookie: cookieOf(res) };
}

describe('refresh tokens', () => {
  test('login sets an httpOnly refresh cookie scoped to /api/auth', async () => {
    const { cookie } = await signUp();
    const res = await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password });
    const c = cookieOf(res);
    expect(c).toMatch(/HttpOnly/i);
    expect(c).toMatch(/Path=\/api\/auth/);
    expect(c).toMatch(/SameSite=Strict/i);
    expect(res.body.data.refreshToken).toBeUndefined();
    expect(cookie).toBeTruthy();
  });

  test('refresh rotates: new access token works, old refresh token is single-use', async () => {
    const { cookie } = await signUp();
    const r1 = await refresh(cookie);
    expect(r1.status).toBe(200);
    expect(r1.body.data.user.email).toBe(creds.email);
    expect((await request(app).get('/api/users/me').set(bearer(r1.body.data.token))).status).toBe(200);
    const next = cookieOf(r1);
    expect(valueOf(next)).not.toBe(valueOf(cookie));

    expect((await refresh(cookie)).status).toBe(401);
    const r2 = await refresh(next);
    expect(r2.status).toBe(200);

    await RefreshToken.updateMany({ rotatedAt: { $ne: null } }, { rotatedAt: new Date(Date.now() - 5 * 60 * 1000) });
    expect((await refresh(cookie)).status).toBe(401);
    expect((await refresh(cookieOf(r2))).status).toBe(401);
  });

  test('missing or garbage cookie is 401 and clears the cookie', async () => {
    expect((await refresh(null)).status).toBe(401);
    const res = await refresh('sw_refresh=nope');
    expect(res.status).toBe(401);
    expect(cookieOf(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  test('logout revokes the refresh token', async () => {
    const { cookie } = await signUp();
    const out = await request(app).post('/api/auth/logout').set('Cookie', valueOf(cookie));
    expect(out.status).toBe(200);
    expect((await refresh(cookie)).status).toBe(401);
  });

  test('password change ends other sessions but keeps this device signed in', async () => {
    const first = await signUp();
    const other = cookieOf(await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password }));
    const res = await request(app)
      .patch('/api/users/me')
      .set(bearer(first.token))
      .send({ currentPassword: creds.password, password: 'Password2' });
    expect(res.status).toBe(200);
    expect((await refresh(other)).status).toBe(401);
    expect((await refresh(cookieOf(res))).status).toBe(200);
  });

  test('deactivated users cannot refresh', async () => {
    const { cookie } = await signUp();
    await User.updateOne({ email: creds.email }, { isActive: false });
    expect((await refresh(cookie)).status).toBe(401);
  });

  test('expired refresh tokens are refused', async () => {
    const { cookie } = await signUp();
    await RefreshToken.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await refresh(cookie)).status).toBe(401);
  });

  test('two refreshes racing with the same token: only one wins', async () => {
    const { cookie } = await signUp();
    const results = await Promise.all([refresh(cookie), refresh(cookie)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
  });
});
