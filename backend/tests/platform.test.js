const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, bearer } = require('./helpers/setup');

beforeAll(startDb);
afterAll(stopDb);

describe('health', () => {
  test('reports the database as up', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, status: 'ok', db: 'up' });
  });
});

describe('public pages with a stale token', () => {
  test('an invalid or expired token is treated as a guest on public routes, not a 401', async () => {
    const jwt = require('jsonwebtoken');
    const expired = jwt.sign(
      { sub: '64b7f0c2a1b2c3d4e5f60718', v: 0, exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET
    );
    for (const token of ['garbage', expired]) {
      const auth = { Authorization: `Bearer ${token}` };
      expect((await request(app).get('/api/products').set(auth)).status).toBe(200);
      expect((await request(app).get('/api/categories/tree').set(auth)).status).toBe(200);
      expect((await request(app).get('/api/orders').set(auth)).status).toBe(401);
    }
  });
});

describe('request ids', () => {
  test('every response carries one, and a safe incoming id is kept', async () => {
    const fresh = await request(app).get('/api/health');
    expect(fresh.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const kept = await request(app).get('/api/health').set('X-Request-Id', 'trace-123');
    expect(kept.headers['x-request-id']).toBe('trace-123');
    const unsafe = await request(app).get('/api/health').set('X-Request-Id', 'bad id with spaces');
    expect(unsafe.headers['x-request-id']).not.toBe('bad id with spaces');
  });
});

describe('rate limiting', () => {
  beforeAll(() => {
    process.env.RATE_LIMIT_IN_TESTS = 'true';
  });
  afterAll(() => {
    delete process.env.RATE_LIMIT_IN_TESTS;
  });

  test('guests are limited per IP; signed-in users get their own, larger allowance', async () => {
    const { GUEST_LIMIT, SIGNED_IN_LIMIT } = require('../src/middleware/rateLimit');
    expect(SIGNED_IN_LIMIT).toBeGreaterThan(GUEST_LIMIT);
    const guest = await request(app).get('/api/config');
    expect(Number(guest.headers['ratelimit-limit'] ?? /limit=(\d+)/.exec(guest.headers.ratelimit)?.[1])).toBe(GUEST_LIMIT);

    const User = require('../src/models/User');
    const { signToken } = require('../src/services/authService');
    const admin = await User.create({ name: 'Rate', email: `rate${Date.now()}@test.com`, password: 'Password1', role: 'admin' });
    const signedIn = await request(app).get('/api/users/me').set(bearer(signToken(admin)));
    expect(signedIn.status).toBe(200);
    expect(Number(signedIn.headers['ratelimit-limit'] ?? /limit=(\d+)/.exec(signedIn.headers.ratelimit)?.[1])).toBe(SIGNED_IN_LIMIT);

    const forged = await request(app).get('/api/config').set('Authorization', 'Bearer not.a.token');
    expect(Number(forged.headers['ratelimit-limit'] ?? /limit=(\d+)/.exec(forged.headers.ratelimit)?.[1])).toBe(GUEST_LIMIT);
  });

  test('login is limited to 20 attempts per window, then 429', async () => {
    const body = { email: 'nobody@test.com', password: 'wrong-password' };
    for (let i = 0; i < 20; i += 1) {
      expect((await request(app).post('/api/auth/login').send(body)).status).toBe(401);
    }
    const blocked = await request(app).post('/api/auth/login').send(body);
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ success: false });
    expect(blocked.headers['ratelimit-limit'] || blocked.headers.ratelimit).toBeDefined();
  });

  test('health checks are never rate limited', async () => {
    for (let i = 0; i < 5; i += 1) {
      expect((await request(app).get('/api/health')).status).toBe(200);
    }
  });
});
