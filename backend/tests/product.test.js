const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

let admin;
let cats;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
  const mk = async (name, parent) =>
    (await request(app).post('/api/categories').set(bearer(admin.token)).send({ name, parent })).body.data;
  const electronics = await mk('Electronics');
  const mobiles = await mk('Mobiles', electronics._id);
  const android = await mk('Android', mobiles._id);
  const laptops = await mk('Laptops', electronics._id);
  const books = await mk('Books');
  cats = { electronics, mobiles, android, laptops, books };
});

const addProduct = (body) => request(app).post('/api/products').set(bearer(admin.token)).send(body);

describe('products', () => {
  test('filters by stock and sale, sorts by biggest discount', async () => {
    await addProduct({ name: 'Half off', sku: 's1', price: 1000, salePrice: 500, stock: 3, category: cats.books._id });
    await addProduct({ name: 'Ten off', sku: 's2', price: 1000, salePrice: 900, stock: 0, category: cats.books._id });
    await addProduct({ name: 'Full price', sku: 's3', price: 300, stock: 8, category: cats.books._id });
    await addProduct({ name: 'Same price', sku: 's4', price: 200, salePrice: 200, stock: 2, category: cats.books._id });
    const names = async (q) => (await request(app).get('/api/products').query(q)).body.data.map((p) => p.name);

    expect((await names({ onSale: true })).sort()).toEqual(['Half off', 'Ten off']);
    expect((await names({ inStock: true })).sort()).toEqual(['Full price', 'Half off', 'Same price']);
    expect(await names({ inStock: true, onSale: true })).toEqual(['Half off']);
    expect(await names({ onSale: true, maxPrice: 600 })).toEqual(['Half off']);
    expect((await names({ sort: 'discount_desc' })).slice(0, 2)).toEqual(['Half off', 'Ten off']);
    expect((await request(app).get('/api/products').query({ inStock: 'maybe' })).status).toBe(400);
  });

  test('admin creates product, customer cannot', async () => {
    const ok = await addProduct({ name: 'Phone', sku: 'ph-1', price: 100, stock: 5, category: cats.android._id });
    expect(ok.status).toBe(201);
    expect(ok.body.data.sku).toBe('PH-1');

    const c = await makeUser(app);
    const no = await request(app)
      .post('/api/products')
      .set(bearer(c.token))
      .send({ name: 'x', sku: 'x1', price: 1, category: cats.books._id });
    expect(no.status).toBe(403);
  });

  test('rejects duplicate sku, bad category, salePrice above price', async () => {
    await addProduct({ name: 'A', sku: 'dup', price: 10, stock: 1, category: cats.books._id });
    expect((await addProduct({ name: 'B', sku: 'DUP', price: 10, stock: 1, category: cats.books._id })).status).toBe(409);
    expect(
      (await addProduct({ name: 'B', sku: 'b2', price: 10, category: '64b7f0c2a1b2c3d4e5f60718' })).status
    ).toBe(404);
    expect(
      (await addProduct({ name: 'B', sku: 'b3', price: 10, salePrice: 20, category: cats.books._id })).status
    ).toBe(400);
  });

  test('images: first one is the main image, reorder and delete', async () => {
    const p = (
      await addProduct({ name: 'A', sku: 'img1', price: 10, category: cats.books._id, images: ['/uploads/a.png', '/uploads/b.png', '/uploads/c.png'] })
    ).body.data;
    expect(p.image).toBe('/uploads/a.png');
    expect(p.images).toHaveLength(3);

    const put = (body) => request(app).put(`/api/products/${p._id}`).set(bearer(admin.token)).send(body);
    const moved = await put({ images: ['/uploads/c.png', '/uploads/a.png'] });
    expect(moved.body.data.image).toBe('/uploads/c.png');
    expect(moved.body.data.images).toEqual(['/uploads/c.png', '/uploads/a.png']);

    expect((await put({ images: [] })).body.data.image).toBe('');
    const legacy = await put({ image: '/uploads/z.png' });
    expect(legacy.body.data.images).toEqual(['/uploads/z.png']);
    expect((await put({ images: Array.from({ length: 11 }, (_, i) => `/uploads/${i}.png`) })).status).toBe(400);
  });

  test('update and delete', async () => {
    const p = (await addProduct({ name: 'A', sku: 'a1', price: 10, stock: 1, category: cats.books._id })).body.data;
    const up = await request(app).put(`/api/products/${p._id}`).set(bearer(admin.token)).send({ price: 15, stock: 9 });
    expect(up.body.data.price).toBe(15);
    const bad = await request(app).put(`/api/products/${p._id}`).set(bearer(admin.token)).send({ salePrice: 99 });
    expect(bad.status).toBe(400);
    await request(app).put(`/api/products/${p._id}`).set(bearer(admin.token)).send({ salePrice: 12 });
    const lower = await request(app).put(`/api/products/${p._id}`).set(bearer(admin.token)).send({ price: 10 });
    expect(lower.status).toBe(400);
    expect((await request(app).delete(`/api/products/${p._id}`).set(bearer(admin.token))).status).toBe(204);
    expect((await request(app).get(`/api/products/${p._id}`)).status).toBe(404);
  });

  test('editing a product never overwrites stock sold in the meantime', async () => {
    const p = (await addProduct({ name: 'A', sku: 'race1', price: 10, stock: 10, category: cats.books._id })).body.data;
    const Product = require('../src/models/Product');
    await Product.updateOne({ _id: p._id }, { $inc: { stock: -3 } });

    const rename = await request(app).put(`/api/products/${p._id}`).set(bearer(admin.token)).send({ name: 'Renamed' });
    expect(rename.status).toBe(200);
    expect(rename.body.data.stock).toBe(7);

    const stale = await request(app)
      .put(`/api/products/${p._id}`)
      .set(bearer(admin.token))
      .send({ stock: 20, expectedStock: 10 });
    expect(stale.status).toBe(409);
    expect((await Product.findById(p._id)).stock).toBe(7);

    const fresh = await request(app)
      .put(`/api/products/${p._id}`)
      .set(bearer(admin.token))
      .send({ stock: 20, expectedStock: 7, price: 12 });
    expect(fresh.status).toBe(200);
    expect(fresh.body.data).toMatchObject({ stock: 20, price: 12 });
  });

  describe('customer listing', () => {
    beforeEach(async () => {
      await addProduct({ name: 'Galaxy Phone', sku: 'g1', price: 500, salePrice: 450, stock: 5, category: cats.android._id });
      await addProduct({ name: 'iPhone Clone', sku: 'i1', price: 800, stock: 5, category: cats.mobiles._id });
      await addProduct({ name: 'Gaming Laptop', sku: 'l1', price: 1500, stock: 5, category: cats.laptops._id });
      await addProduct({ name: 'Novel', sku: 'b1', price: 20, stock: 5, category: cats.books._id });
      await addProduct({ name: 'Hidden Gadget', sku: 'h1', price: 10, stock: 5, category: cats.books._id, status: 'inactive' });
    });

    test('hides inactive products from customers', async () => {
      const res = await request(app).get('/api/products');
      expect(res.body.meta.total).toBe(4);
      const asAdmin = await request(app).get('/api/products').set(bearer(admin.token));
      expect(asAdmin.body.meta.total).toBe(5);
    });

    test('parent category includes all descendants', async () => {
      const res = await request(app).get(`/api/products?category=${cats.electronics._id}`);
      expect(res.body.data.map((p) => p.sku).sort()).toEqual(['G1', 'I1', 'L1']);
      const mob = await request(app).get(`/api/products?category=${cats.mobiles._id}`);
      expect(mob.body.data.map((p) => p.sku).sort()).toEqual(['G1', 'I1']);
      const leaf = await request(app).get(`/api/products?category=${cats.android._id}`);
      expect(leaf.body.data).toHaveLength(1);
    });

    test('search', async () => {
      const res = await request(app).get('/api/products?search=phone');
      expect(res.body.data.map((p) => p.sku).sort()).toEqual(['G1', 'I1']);
    });

    test('price filter uses sale price when there is one', async () => {
      const res = await request(app).get('/api/products?minPrice=440&maxPrice=460');
      expect(res.body.data.map((p) => p.sku)).toEqual(['G1']);
      expect((await request(app).get('/api/products?minPrice=10&maxPrice=5')).status).toBe(400);
    });

    test('sorting and pagination', async () => {
      const asc = await request(app).get('/api/products?sort=price_asc');
      expect(asc.body.data.map((p) => p.sku)).toEqual(['B1', 'G1', 'I1', 'L1']);
      const desc = await request(app).get('/api/products?sort=price_desc&limit=2&page=2');
      expect(desc.body.data.map((p) => p.sku)).toEqual(['G1', 'B1']);
      expect(desc.body.meta).toMatchObject({ total: 4, page: 2, limit: 2, pages: 2 });
    });

    test('price sort uses the sale price, same as the price filter', async () => {
      await addProduct({ name: 'Deal Phone', sku: 'd1', price: 900, salePrice: 300, stock: 5, category: cats.mobiles._id });
      const asc = await request(app).get('/api/products?sort=price_asc');
      expect(asc.body.data.map((p) => p.sku)).toEqual(['B1', 'D1', 'G1', 'I1', 'L1']);
      const desc = await request(app).get(`/api/products?sort=price_desc&category=${cats.mobiles._id}`);
      expect(desc.body.data.map((p) => p.sku)).toEqual(['I1', 'G1', 'D1']);
    });

    test('name sort ignores letter case', async () => {
      const res = await request(app).get('/api/products?sort=name_asc');
      expect(res.body.data.map((p) => p.name)).toEqual(['Galaxy Phone', 'Gaming Laptop', 'iPhone Clone', 'Novel']);
    });

    test('all filters, sort and paging work together', async () => {
      const res = await request(app).get(
        `/api/products?search=a&category=${cats.electronics._id}&minPrice=400&maxPrice=2000&sort=price_desc&limit=1&page=2`
      );
      expect(res.body.data.map((p) => p.sku)).toEqual(['G1']);
      expect(res.body.meta).toMatchObject({ total: 2, page: 2, limit: 1, pages: 2 });
    });

    test('products in a hidden category are hidden from customers', async () => {
      await request(app).put(`/api/categories/${cats.mobiles._id}`).set(bearer(admin.token)).send({ isActive: false });
      const all = await request(app).get('/api/products');
      expect(all.body.data.map((p) => p.sku).sort()).toEqual(['B1', 'L1']);
      const parent = await request(app).get(`/api/products?category=${cats.electronics._id}`);
      expect(parent.body.data.map((p) => p.sku)).toEqual(['L1']);
      const g1 = (await request(app).get('/api/products?search=galaxy').set(bearer(admin.token))).body.data[0];
      expect((await request(app).get(`/api/products/${g1._id}`)).status).toBe(404);
      expect((await request(app).get(`/api/products/${g1._id}`).set(bearer(admin.token))).status).toBe(200);
      const asAdmin = await request(app).get(`/api/products?category=${cats.electronics._id}`).set(bearer(admin.token));
      expect(asAdmin.body.meta.total).toBe(3);
    });

    test('invalid query values give 400', async () => {
      expect((await request(app).get('/api/products?sort=random')).status).toBe(400);
      expect((await request(app).get('/api/products?category=abc')).status).toBe(400);
    });
  });
});
