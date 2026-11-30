// Creates an admin user and a small category tree with a few products.
// Safe to run more than once.
const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const categoryService = require('../src/services/categoryService');
const Category = require('../src/models/Category');

async function findOrCreateCategory(name, parent) {
  const existing = await Category.findOne({ name, parent: parent ? parent._id : null });
  return existing || categoryService.create({ name, parent: parent ? parent._id : null });
}

async function run() {
  await connectDb();

  const email = process.env.ADMIN_EMAIL || 'admin@example.com';
  if (!(await User.exists({ email }))) {
    await User.create({
      name: 'Admin',
      email,
      password: process.env.ADMIN_PASSWORD || 'Admin@12345',
      role: 'admin',
    });
    console.log(`Admin created: ${email}`);
  }

  const electronics = await findOrCreateCategory('Electronics');
  const mobiles = await findOrCreateCategory('Mobiles', electronics);
  const android = await findOrCreateCategory('Android Phones', mobiles);
  await findOrCreateCategory('iPhones', mobiles);
  const samsung = await findOrCreateCategory('Samsung', android);
  const onePlus = await findOrCreateCategory('OnePlus', android);
  const computers = await findOrCreateCategory('Computers', electronics);
  const laptops = await findOrCreateCategory('Laptops', computers);
  await findOrCreateCategory('Desktops', computers);

  const products = [
    { name: 'Galaxy S24', sku: 'SAM-S24', price: 79999, salePrice: 72999, stock: 25, category: samsung._id },
    { name: 'OnePlus 12', sku: 'OP-12', price: 64999, stock: 40, category: onePlus._id },
    { name: 'ThinkBook 14', sku: 'LEN-TB14', price: 58999, salePrice: 54999, stock: 15, category: laptops._id },
  ];
  for (const p of products) {
    await Product.updateOne({ sku: p.sku }, { $setOnInsert: p }, { upsert: true });
  }

  console.log('Seed done');
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
