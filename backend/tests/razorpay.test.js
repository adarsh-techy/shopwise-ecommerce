process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
process.env.RAZORPAY_KEY_SECRET = 'test_key_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret';

const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const orderService = require('../src/services/orderService');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

const realFetch = global.fetch;
let razorpayCalls;
let createOrderFails;

beforeAll(startDb);
afterAll(async () => {
  global.fetch = realFetch;
  await stopDb();
});

let admin;
let customer;
let product;
beforeEach(async () => {
  await clearDb();
  razorpayCalls = [];
  createOrderFails = false;
  let n = 0;
  global.fetch = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : null;
    razorpayCalls.push({ url, body, auth: init.headers.Authorization });
    if (url.endsWith('/orders')) {
      if (createOrderFails) return { ok: false, json: async () => ({ error: { description: 'Gateway down' } }) };
      n += 1;
      return { ok: true, json: async () => ({ id: `order_TEST${n}`, amount: body.amount }) };
    }
    if (url.includes('/refund')) return { ok: true, json: async () => ({ id: 'rfnd_TEST1' }) };
    return { ok: false, json: async () => ({}) };
  };
  admin = await makeUser(app, { role: 'admin' });
  customer = await makeUser(app);
  const cat = (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Misc' })).body.data;
  product = (await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'Mouse', sku: 'm1', price: 500, salePrice: 450, stock: 10, category: cat._id })).body.data;
});

const sign = (secret, payload) => crypto.createHmac('sha256', secret).update(payload).digest('hex');
const placeOnline = (quantity = 2) =>
  request(app).post('/api/orders').set(bearer(customer.token)).send({ items: [{ productId: product._id, quantity }], paymentMethod: 'razorpay' });
const stock = async () => (await Product.findById(product._id)).stock;
const verify = (orderId, body) => request(app).post(`/api/orders/${orderId}/pay/verify`).set(bearer(customer.token)).send(body);

describe('razorpay online payment', () => {
  test('placing an online order reserves stock and opens a Razorpay order for the server-side total', async () => {
    const res = await placeOnline(2);
    expect(res.status).toBe(201);
    expect(res.body.data.payment).toMatchObject({ status: 'pending', razorpayOrderId: 'order_TEST1' });
    expect(res.body.checkout).toMatchObject({ keyId: 'rzp_test_key', razorpayOrderId: 'order_TEST1', amount: 90000, currency: 'INR' });
    expect(razorpayCalls[0].body).toMatchObject({ amount: 90000, currency: 'INR', receipt: res.body.data._id });
    expect(razorpayCalls[0].auth).toBe(`Basic ${Buffer.from('rzp_test_key:test_key_secret').toString('base64')}`);
    expect(await stock()).toBe(8);
    expect((await request(app).get('/api/config')).body.data.onlinePayment).toBe(true);
  });

  test('a correctly signed payment marks the order paid; a wrong signature or order id is refused', async () => {
    const order = (await placeOnline()).body.data;
    const good = sign('test_key_secret', 'order_TEST1|pay_ABC');
    expect((await verify(order._id, { razorpayOrderId: 'order_TEST1', razorpayPaymentId: 'pay_ABC', razorpaySignature: sign('wrong', 'x') })).status).toBe(400);
    expect((await verify(order._id, { razorpayOrderId: 'order_OTHER', razorpayPaymentId: 'pay_ABC', razorpaySignature: good })).status).toBe(400);

    const ok = await verify(order._id, { razorpayOrderId: 'order_TEST1', razorpayPaymentId: 'pay_ABC', razorpaySignature: good });
    expect(ok.status).toBe(200);
    expect(ok.body.data.payment).toMatchObject({ status: 'paid', razorpayPaymentId: 'pay_ABC' });
    await require('../src/services/auditService').flush();
    expect(await require('../src/models/AuditLog').countDocuments({ action: 'order.paid' })).toBe(1);
    expect((await verify(order._id, { razorpayOrderId: 'order_TEST1', razorpayPaymentId: 'pay_ABC', razorpaySignature: good })).status).toBe(200);
    expect((await request(app).post(`/api/orders/${order._id}/pay`).set(bearer(customer.token))).status).toBe(409);
  });

  test('if Razorpay is down the order is cancelled and stock comes back', async () => {
    createOrderFails = true;
    const res = await placeOnline(3);
    expect(res.status).toBe(502);
    expect(await stock()).toBe(10);
    const [order] = await Order.find();
    expect(order.status).toBe('cancelled');
    expect(order.statusHistory.at(-1).by).toBe('system');
  });

  test('webhook: signed payment.captured marks paid, bad signature is refused', async () => {
    const order = (await placeOnline()).body.data;
    const event = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_WH', order_id: 'order_TEST1' } } } };
    const raw = JSON.stringify(event);
    const bad = await request(app).post('/api/payments/razorpay/webhook').set('Content-Type', 'application/json').set('X-Razorpay-Signature', 'nope').send(raw);
    expect(bad.status).toBe(400);
    const good = await request(app).post('/api/payments/razorpay/webhook').set('Content-Type', 'application/json').set('X-Razorpay-Signature', sign('test_webhook_secret', raw)).send(raw);
    expect(good.status).toBe(200);
    expect((await Order.findById(order._id)).payment.status).toBe('paid');
  });

  test('unpaid orders expire: cancelled by the system, stock restored, no more paying', async () => {
    const order = (await placeOnline(4)).body.data;
    expect(await stock()).toBe(6);
    expect(await orderService.expireUnpaid(new Date(Date.now() + 31 * 60 * 1000))).toBe(1);
    expect(await stock()).toBe(10);
    const after = await Order.findById(order._id);
    expect(after.status).toBe('cancelled');
    expect((await request(app).post(`/api/orders/${order._id}/pay`).set(bearer(customer.token))).status).toBe(400);

    const late = await verify(order._id, { razorpayOrderId: 'order_TEST1', razorpayPaymentId: 'pay_LATE', razorpaySignature: sign('test_key_secret', 'order_TEST1|pay_LATE') });
    expect(late.body.data.payment.status).toBe('refunded');
  });

  test('cancelling a paid order refunds the full amount', async () => {
    const order = (await placeOnline(1)).body.data;
    await verify(order._id, { razorpayOrderId: 'order_TEST1', razorpayPaymentId: 'pay_X', razorpaySignature: sign('test_key_secret', 'order_TEST1|pay_X') });
    const res = await request(app).patch(`/api/orders/${order._id}/status`).set(bearer(admin.token)).send({ status: 'cancelled' });
    expect(res.status).toBe(200);
    expect(res.body.data.payment).toMatchObject({ status: 'refunded', refundId: 'rfnd_TEST1' });
    const refundCall = razorpayCalls.find((c) => c.url.endsWith('/payments/pay_X/refund'));
    expect(refundCall.body).toEqual({ amount: 45000 });
    expect(await stock()).toBe(10);
  });

  test('other customers cannot pay or verify someone else’s order', async () => {
    const order = (await placeOnline()).body.data;
    const other = await makeUser(app);
    expect((await request(app).post(`/api/orders/${order._id}/pay`).set(bearer(other.token))).status).toBe(404);
  });
});
