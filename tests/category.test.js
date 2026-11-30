const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./setup');

let admin;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
});

const make = async (name, parent = null) => {
  const res = await request(app).post('/api/categories').set(bearer(admin.token)).send({ name, parent });
  expect(res.status).toBe(201);
  return res.body.data;
};

describe('categories', () => {
  test('customers cannot create categories', async () => {
    const c = await makeUser(app);
    const res = await request(app).post('/api/categories').set(bearer(c.token)).send({ name: 'X' });
    expect(res.status).toBe(403);
  });

  test('builds a deep tree', async () => {
    const e = await make('Electronics');
    const m = await make('Mobiles', e._id);
    const a = await make('Android Phones', m._id);
    await make('Samsung', a._id);
    await make('OnePlus', a._id);
    await make('iPhones', m._id);
    const comp = await make('Computers', e._id);
    await make('Laptops', comp._id);

    const res = await request(app).get('/api/categories/tree');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const root = res.body.data[0];
    expect(root.children.map((c) => c.name).sort()).toEqual(['Computers', 'Mobiles']);
    const mobiles = root.children.find((c) => c.name === 'Mobiles');
    const android = mobiles.children.find((c) => c.name === 'Android Phones');
    expect(android.children.map((c) => c.name).sort()).toEqual(['OnePlus', 'Samsung']);
  });

  test('tree includes product counts', async () => {
    const e = await make('Electronics');
    const m = await make('Mobiles', e._id);
    await request(app)
      .post('/api/products')
      .set(bearer(admin.token))
      .send({ name: 'Phone', sku: 'ph-1', price: 10, stock: 1, category: m._id });
    const res = await request(app).get('/api/categories/tree');
    const root = res.body.data[0];
    expect(root.productCount).toBe(0);
    expect(root.totalProducts).toBe(1);
    expect(root.children[0].productCount).toBe(1);
  });

  test('unknown parent gives 404', async () => {
    const res = await request(app)
      .post('/api/categories')
      .set(bearer(admin.token))
      .send({ name: 'Ghost', parent: '64b7f0c2a1b2c3d4e5f60718' });
    expect(res.status).toBe(404);
  });

  test('duplicate name under same parent gives 409', async () => {
    const e = await make('Electronics');
    await make('Mobiles', e._id);
    const res = await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'mobiles', parent: e._id });
    expect(res.status).toBe(409);
  });

  test('rejects circular parent relationships', async () => {
    const a = await make('A');
    const b = await make('B', a._id);
    const c = await make('C', b._id);

    const self = await request(app).put(`/api/categories/${a._id}`).set(bearer(admin.token)).send({ parent: a._id });
    expect(self.status).toBe(400);

    const loop = await request(app).put(`/api/categories/${a._id}`).set(bearer(admin.token)).send({ parent: c._id });
    expect(loop.status).toBe(400);
  });

  test('moving a category updates its whole subtree', async () => {
    const a = await make('A');
    const b = await make('B', a._id);
    const c = await make('C', b._id);
    const x = await make('X');

    const mv = await request(app).put(`/api/categories/${b._id}`).set(bearer(admin.token)).send({ parent: x._id });
    expect(mv.status).toBe(200);

    const got = await request(app).get(`/api/categories/${c._id}`);
    expect(got.body.data.ancestors.map((n) => n.name)).toEqual(['X', 'B']);

    // C is now reachable from X's side of the tree
    const tree = await request(app).get('/api/categories/tree');
    const xNode = tree.body.data.find((n) => n.name === 'X');
    expect(xNode.children[0].children[0].name).toBe('C');
  });

  test('cannot delete a category with children or products', async () => {
    const a = await make('A');
    const b = await make('B', a._id);
    const withKids = await request(app).delete(`/api/categories/${a._id}`).set(bearer(admin.token));
    expect(withKids.status).toBe(409);

    await request(app)
      .post('/api/products')
      .set(bearer(admin.token))
      .send({ name: 'P', sku: 'p-1', price: 10, stock: 1, category: b._id });
    const withProducts = await request(app).delete(`/api/categories/${b._id}`).set(bearer(admin.token));
    expect(withProducts.status).toBe(409);
  });

  test('delete leaf works', async () => {
    const a = await make('A');
    const res = await request(app).delete(`/api/categories/${a._id}`).set(bearer(admin.token));
    expect(res.status).toBe(204);
  });
});
