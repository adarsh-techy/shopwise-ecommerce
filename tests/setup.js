process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.BCRYPT_ROUNDS = '4';
process.env.MONGO_URI = 'mongodb://placeholder';
process.env.MONGOMS_VERSION = process.env.MONGOMS_VERSION || '7.0.14';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');

let mongod;

async function startDb() {
  // allow pointing at a real mongo, handy where the binary can't be downloaded
  const uri = process.env.TEST_MONGO_URI || (mongod = await MongoMemoryServer.create()).getUri();
  await mongoose.connect(uri);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

async function stopDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function clearDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

async function makeUser(app, { role = 'customer', email } = {}) {
  const User = require('../src/models/User');
  const addr = email || `${role}${Date.now()}${Math.floor(Math.random() * 1e4)}@test.com`;
  await User.create({ name: role, email: addr, password: 'Password1', role });
  const res = await request(app).post('/api/auth/login').send({ email: addr, password: 'Password1' });
  return { token: res.body.data.token, user: res.body.data.user };
}

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

module.exports = { startDb, stopDb, clearDb, makeUser, bearer };
