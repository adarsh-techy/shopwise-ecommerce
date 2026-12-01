const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const request = require('supertest');
const app = require('../src/app');
const { uploadDir } = require('../src/config/env');
const { startDb, stopDb, clearDb, makeUser, bearer } = require('./helpers/setup');

let admin;
const made = [];
beforeAll(startDb);
afterAll(stopDb);
afterEach(() => made.splice(0).forEach((f) => fs.rmSync(f, { force: true })));
beforeEach(async () => {
  await clearDb();
  admin = await makeUser(app, { role: 'admin' });
});

const photo = (width, height, format) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 80, b: 40 } } })
    .composite([{ input: Buffer.from(`<svg width="${width}" height="${height}"><circle cx="${width / 2}" cy="${height / 2}" r="${height / 3}" fill="#123"/></svg>`) }])
    [format]()
    .toBuffer();
const upload = (buf, name) => request(app).post('/api/uploads').set(bearer(admin.token)).attach('image', buf, name);
const saved = (res) => {
  const file = path.join(uploadDir, path.basename(res.body.data.url));
  made.push(file);
  return file;
};

describe('image uploads', () => {
  test('big photos are scaled down to 1600px and get smaller', async () => {
    const big = await photo(3200, 2000, 'jpeg');
    const res = await upload(big, 'big.jpg');
    expect(res.status).toBe(201);
    const meta = await sharp(saved(res)).metadata();
    expect(meta.width).toBe(1600);
    expect(meta.height).toBe(1000);
    expect(meta.format).toBe('jpeg');
  });

  test('heavy png photos are turned into much smaller webp files', async () => {
    const noise = await sharp(require('crypto').randomBytes(900 * 700 * 3), { raw: { width: 900, height: 700, channels: 3 } }).png().toBuffer();
    expect(noise.length).toBeGreaterThan(300 * 1024);
    const res = await upload(noise, 'photo.png');
    expect(res.status).toBe(201);
    expect(res.body.data.url).toMatch(/\.webp$/);
    const file = saved(res);
    expect((await sharp(file).metadata()).format).toBe('webp');
    expect(fs.statSync(file).size).toBeLessThan(noise.length);
  });

  test('small images are stored as they are', async () => {
    const small = await photo(400, 300, 'png');
    const res = await upload(small, 'small.png');
    expect(res.status).toBe(201);
    expect(fs.readFileSync(saved(res)).equals(small)).toBe(true);
  });

  test('animated webp files keep every frame', async () => {
    const frame = (r) => sharp({ create: { width: 1800, height: 1800, channels: 3, background: { r, g: 20, b: 20 } } }).png().toBuffer();
    const anim = await sharp([await frame(200), await frame(20)], { join: { animated: true } }).webp().toBuffer();
    expect((await sharp(anim).metadata()).pages).toBe(2);
    const res = await upload(anim, 'anim.webp');
    expect(res.status).toBe(201);
    expect(fs.readFileSync(saved(res)).equals(anim)).toBe(true);
  });

  test('a broken image is kept as it was instead of being rewritten', async () => {
    const good = await photo(3200, 2000, 'jpeg');
    const broken = good.subarray(0, Math.floor(good.length * 0.6));
    const res = await upload(broken, 'broken.jpg');
    expect(res.status).toBe(201);
    expect(fs.readFileSync(saved(res)).equals(broken)).toBe(true);
  });

  test('gifs are left alone so animation is kept', async () => {
    const gif = await photo(2000, 2000, 'gif');
    const res = await upload(gif, 'anim.gif');
    expect(res.status).toBe(201);
    expect(fs.readFileSync(saved(res)).equals(gif)).toBe(true);
  });
});
