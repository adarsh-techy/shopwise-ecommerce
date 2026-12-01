const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Product = require('../src/models/Product');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

async function setup() {
  const customer = await makeUser(app);
  const product = await Product.create({ name: 'Mug', sku: 'MUG-1', price: 200, stock: 10, category: new mongoose.Types.ObjectId() });
  return { customer, product };
}

describe('payment method on orders', () => {
  test('online payment is refused while Razorpay keys are not set', async () => {
    const { customer, product } = await setup();
    const res = await request(app)
      .post('/api/orders')
      .set(bearer(customer.token))
      .send({ items: [{ productId: String(product._id), quantity: 1 }], paymentMethod: 'razorpay' });
    expect(res.status).toBe(400);
    expect(await Product.findById(product._id).then((p) => p.stock)).toBe(10);
    expect((await request(app).get('/api/config')).body.data.onlinePayment).toBe(false);
  });

  test('defaults to cash on delivery', async () => {
    const { customer, product } = await setup();
    const res = await request(app)
      .post('/api/orders')
      .set(bearer(customer.token))
      .send({ items: [{ productId: String(product._id), quantity: 1 }], shippingAddress: '12 MG Road, Kochi' });
    expect(res.status).toBe(201);
    expect(res.body.data.paymentMethod).toBe('cod');
  });

  test('accepts upi and rejects unknown methods', async () => {
    const { customer, product } = await setup();
    const items = [{ productId: String(product._id), quantity: 1 }];
    const ok = await request(app).post('/api/orders').set(bearer(customer.token)).send({ items, paymentMethod: 'upi' });
    expect(ok.body.data.paymentMethod).toBe('upi');
    const bad = await request(app).post('/api/orders').set(bearer(customer.token)).send({ items, paymentMethod: 'crypto' });
    expect(bad.status).toBe(400);
  });
});
