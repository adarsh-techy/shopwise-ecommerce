const request = require('supertest');
const app = require('../src/app');
const audit = require('../src/services/auditService');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

let admin;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
});

const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });
const createAdmin = (body = {}) =>
  request(app).post('/api/users').set(bearer(admin.token)).send({ name: 'Riya', email: 'riya@test.com', password: 'Temp1234', role: 'admin', ...body });

describe('temporary passwords', () => {
  test('a new user must set their own password before anything else', async () => {
    const created = await createAdmin();
    expect(created.status).toBe(201);
    expect(created.body.data.mustChangePassword).toBe(true);

    const first = await login('riya@test.com', 'Temp1234');
    expect(first.status).toBe(200);
    expect(first.body.data.user.mustChangePassword).toBe(true);
    const token = first.body.data.token;

    expect((await request(app).get('/api/users/me').set(bearer(token))).status).toBe(200);
    const blocked = await request(app).get('/api/orders').set(bearer(token));
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toMatch(/set your own password/i);
    expect((await request(app).patch('/api/users/me').set(bearer(token)).send({ name: 'Other' })).status).toBe(403);

    const same = await request(app).patch('/api/users/me').set(bearer(token)).send({ currentPassword: 'Temp1234', password: 'Temp1234' });
    expect(same.status).toBe(400);
    const wrong = await request(app).patch('/api/users/me').set(bearer(token)).send({ currentPassword: 'nope-nope', password: 'MyOwnPass9' });
    expect(wrong.status).toBe(400);

    const set = await request(app).patch('/api/users/me').set(bearer(token)).send({ currentPassword: 'Temp1234', password: 'MyOwnPass9' });
    expect(set.status).toBe(200);
    expect(set.body.data.mustChangePassword).toBe(false);
    expect((await request(app).get('/api/orders').set(bearer(set.body.token))).status).toBe(200);
    expect((await login('riya@test.com', 'Temp1234')).status).toBe(401);
    expect((await login('riya@test.com', 'MyOwnPass9')).status).toBe(200);
  });

  test('an admin can hand out a new temporary password, which signs the user out', async () => {
    const id = (await createAdmin()).body.data._id;
    const token = (await login('riya@test.com', 'Temp1234')).body.data.token;
    const done = await request(app).patch('/api/users/me').set(bearer(token)).send({ currentPassword: 'Temp1234', password: 'MyOwnPass9' });
    const ownToken = done.body.token;

    const reset = await request(app).post(`/api/users/${id}/temp-password`).set(bearer(admin.token)).send({ password: 'Again1234' });
    expect(reset.status).toBe(200);
    expect(reset.body.data.mustChangePassword).toBe(true);
    expect((await request(app).get('/api/users/me').set(bearer(ownToken))).status).toBe(401);

    const again = await login('riya@test.com', 'Again1234');
    expect(again.body.data.user.mustChangePassword).toBe(true);

    await audit.flush();
    const log = await request(app).get('/api/audit').query({ action: 'user.temp_password' }).set(bearer(admin.token));
    expect(log.body.data).toHaveLength(1);

    expect((await request(app).post(`/api/users/${admin.user._id}/temp-password`).set(bearer(admin.token)).send({ password: 'Self1234' })).status).toBe(400);
    expect((await request(app).post(`/api/users/${id}/temp-password`).set(bearer(admin.token)).send({ password: 'short' })).status).toBe(400);
  });

  test('people who sign up themselves are not affected', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Sam', email: 'sam@test.com', password: 'Password1' });
    expect(res.body.data.user.mustChangePassword).toBe(false);
    expect((await request(app).get('/api/orders').set(bearer(res.body.data.token))).status).toBe(200);
  });
});
