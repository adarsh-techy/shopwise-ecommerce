const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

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
  test('the shop tree shows new products and categories straight away', async () => {
    const tree = () => request(app).get('/api/categories/tree').then((r) => r.body.data);
    const books = (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Books' })).body.data;
    expect((await tree())[0].totalProducts).toBe(0);
    await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'Novel', sku: 'n1', price: 10, stock: 1, category: books._id });
    expect((await tree())[0].totalProducts).toBe(1);
    await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Art' });
    expect((await tree()).map((c) => c.name)).toEqual(['Art', 'Books']);
  });

  test('customers cannot create categories', async () => {
    const c = await makeUser(app);
    const res = await request(app).post('/api/categories').set(bearer(c.token)).send({ name: 'X' });
    expect(res.status).toBe(403);
  });

  test('only top-level categories keep an image', async () => {
    const add = (body) => request(app).post('/api/categories').set(bearer(admin.token)).send(body);
    const top = (await add({ name: 'Home', image: '/uploads/home.webp' })).body.data;
    const other = (await add({ name: 'Garden', image: '/uploads/garden.webp' })).body.data;
    const sub = (await add({ name: 'Lamps', parent: top._id, image: '/uploads/lamps.webp' })).body.data;
    expect(sub.image).toBe('');

    const moved = await request(app).put(`/api/categories/${other._id}`).set(bearer(admin.token)).send({ parent: top._id });
    expect(moved.body.data.image).toBe('');
    const tree = (await request(app).get('/api/categories/tree')).body.data;
    expect(tree[0].image).toBe('/uploads/home.webp');
    expect(tree[0].children.every((c) => c.image === '')).toBe(true);
  });

  test('categories can carry an image, change it and remove it', async () => {
    const res = await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Shoes', image: '/uploads/shoes.webp' });
    expect(res.body.data.image).toBe('/uploads/shoes.webp');
    const put = (body) => request(app).put(`/api/categories/${res.body.data._id}`).set(bearer(admin.token)).send(body);
    expect((await put({ image: '/uploads/new.webp' })).body.data.image).toBe('/uploads/new.webp');
    const tree = (await request(app).get('/api/categories/tree')).body.data;
    expect(tree[0].image).toBe('/uploads/new.webp');
    expect((await put({ image: '' })).body.data.image).toBe('');
    expect((await put({ image: 'x'.repeat(501) })).status).toBe(400);
  });

  test('hiding or showing a category reaches the store straight away (no stale cache)', async () => {
    const e = await make('Electronics');
    const m = await make('Mobiles', e._id);
    await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'Phone', sku: 'ph1', price: 10, stock: 1, category: m._id });
    const shop = async () => (await request(app).get('/api/products')).body.data.length;
    const inCategory = async () => (await request(app).get(`/api/products?category=${e._id}`)).body.data.length;
    expect(await shop()).toBe(1);
    expect(await inCategory()).toBe(1);

    await request(app).put(`/api/categories/${e._id}`).set(bearer(admin.token)).send({ isActive: false });
    expect(await shop()).toBe(0);
    await request(app).put(`/api/categories/${e._id}`).set(bearer(admin.token)).send({ isActive: true });
    expect(await shop()).toBe(1);

    const tv = await make('TVs', e._id);
    await request(app).post('/api/products').set(bearer(admin.token)).send({ name: 'TV', sku: 'tv1', price: 10, stock: 1, category: tv._id });
    expect(await inCategory()).toBe(2);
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

    const tree = await request(app).get('/api/categories/tree');
    const xNode = tree.body.data.find((n) => n.name === 'X');
    expect(xNode.children[0].children[0].name).toBe('C');
  });

  test('builds the spec example and returns it as a tree', async () => {
    const electronics = await make('Electronics');
    const mobiles = await make('Mobiles', electronics._id);
    const android = await make('Android Phones', mobiles._id);
    await make('Samsung', android._id);
    await make('OnePlus', android._id);
    await make('iPhones', mobiles._id);
    const computers = await make('Computers', electronics._id);
    await make('Laptops', computers._id);
    await make('Desktops', computers._id);

    const res = await request(app).get('/api/categories/tree');
    expect(res.status).toBe(200);
    const shape = (nodes) => nodes.map((n) => (n.children.length ? { [n.name]: shape(n.children) } : n.name));
    expect(shape(res.body.data)).toEqual([
      {
        Electronics: [
          { Computers: ['Desktops', 'Laptops'] },
          { Mobiles: [{ 'Android Phones': ['OnePlus', 'Samsung'] }, 'iPhones'] },
        ],
      },
    ]);
  });

  test('invalid parents are rejected', async () => {
    const bad = await request(app).post('/api/categories').set(bearer(admin.token)).send({ name: 'Bad', parent: 'not-an-id' });
    expect(bad.status).toBe(400);
    const a = await make('A');
    const missing = await request(app).put(`/api/categories/${a._id}`).set(bearer(admin.token)).send({ parent: '64b7f0c2a1b2c3d4e5f60718' });
    expect(missing.status).toBe(404);
  });

  test('a failed move leaves the subtree untouched', async () => {
    const a = await make('A');
    const b = await make('B', a._id);
    const c = await make('C', b._id);
    const x = await make('X');
    await make('B', x._id);

    const mv = await request(app).put(`/api/categories/${b._id}`).set(bearer(admin.token)).send({ parent: x._id });
    expect(mv.status).toBe(409);

    const got = await request(app).get(`/api/categories/${c._id}`);
    expect(got.body.data.ancestors.map((n) => n.name)).toEqual(['A', 'B']);
  });

  test('supports nesting with no fixed depth', async () => {
    let parent = null;
    const ids = [];
    for (let i = 1; i <= 12; i += 1) {
      const cat = await make(`Level ${i}`, parent);
      ids.push(cat._id);
      parent = cat._id;
    }
    const leaf = await request(app).get(`/api/categories/${parent}`);
    expect(leaf.body.data.ancestors).toHaveLength(11);

    const tree = await request(app).get('/api/categories/tree');
    let node = tree.body.data.find((n) => n.name === 'Level 1');
    let depth = 1;
    while (node.children.length) {
      node = node.children[0];
      depth += 1;
    }
    expect(depth).toBe(12);
    expect(node.name).toBe('Level 12');
  });

  test('admin can list, rename and update a category', async () => {
    const e = await make('Electronics');
    const list = await request(app).get('/api/categories').query({ search: 'elec' });
    expect(list.body.data.map((c) => c.name)).toContain('Electronics');

    const upd = await request(app)
      .put(`/api/categories/${e._id}`)
      .set(bearer(admin.token))
      .send({ name: 'Gadgets', description: 'All gadgets', isActive: false });
    expect(upd.status).toBe(200);
    expect(upd.body.data.slug).toBe('gadgets');
    expect(upd.body.data.isActive).toBe(false);

    const customer = await makeUser(app);
    const denied = await request(app).put(`/api/categories/${e._id}`).set(bearer(customer.token)).send({ name: 'Nope' });
    expect(denied.status).toBe(403);

    expect((await request(app).get('/api/categories')).body.meta.total).toBe(0);
    expect((await request(app).get(`/api/categories/${e._id}`)).status).toBe(404);
    expect((await request(app).get('/api/categories').set(bearer(admin.token))).body.meta.total).toBe(1);
    expect((await request(app).get(`/api/categories/${e._id}`).set(bearer(admin.token))).status).toBe(200);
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
