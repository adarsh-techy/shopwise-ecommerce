const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const categoryService = require('../src/services/categoryService');
const Category = require('../src/models/Category');
const Role = require('../src/models/Role');
const roleService = require('../src/services/roleService');

async function findOrCreateCategory(name, parent) {
  const existing = await Category.findOne({ name, parent: parent ? parent._id : null });
  return existing || categoryService.create({ name, parent: parent ? parent._id : null });
}

async function run() {
  await connectDb();
  await roleService.ensureDefaults();
  await Role.updateOne(
    { name: 'manager' },
    { $setOnInsert: { description: 'Runs the catalogue and orders', permissions: ['categories.manage', 'products.manage', 'orders.manage', 'carts.view'] } },
    { upsert: true }
  );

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

  if (!(await User.exists({ email: 'customer@example.com' }))) {
    await User.create({ name: 'Demo Customer', email: 'customer@example.com', password: 'Customer@123', phone: '9876543210' });
    console.log('Demo customer created: customer@example.com');
  }

  const electronics = await findOrCreateCategory('Electronics');
  const mobiles = await findOrCreateCategory('Mobiles', electronics);
  const android = await findOrCreateCategory('Android Phones', mobiles);
  await findOrCreateCategory('iPhones', mobiles);
  const samsung = await findOrCreateCategory('Samsung', android);
  const onePlus = await findOrCreateCategory('OnePlus', android);
  const computers = await findOrCreateCategory('Computers', electronics);
  const laptops = await findOrCreateCategory('Laptops', computers);
  const desktops = await findOrCreateCategory('Desktops', computers);
  const home = await findOrCreateCategory('Home & Kitchen');
  const appliances = await findOrCreateCategory('Appliances', home);
  const books = await findOrCreateCategory('Books');

  const products = [
    { name: 'Galaxy S24', sku: 'SAM-S24', price: 79999, salePrice: 72999, stock: 25, category: samsung._id },
    { name: 'OnePlus 12', sku: 'OP-12', price: 64999, stock: 40, category: onePlus._id },
    { name: 'ThinkBook 14', sku: 'LEN-TB14', price: 58999, salePrice: 54999, stock: 15, category: laptops._id },
    { name: 'MacBook Air M2', sku: 'APL-MBA-M2', price: 114900, salePrice: 99900, stock: 8, category: laptops._id },
    { name: 'Galaxy A55', sku: 'SAM-A55', price: 39999, salePrice: 36999, stock: 3, category: samsung._id },
    { name: 'OnePlus Nord CE 4', sku: 'OP-NORD4', price: 24999, stock: 60, category: onePlus._id },
    { name: 'Office Desktop i5', sku: 'DT-I5-OFF', price: 42999, stock: 12, category: desktops._id },
    { name: 'Gaming Desktop RTX', sku: 'DT-RTX-G', price: 129999, salePrice: 119999, stock: 0, category: desktops._id },
    { name: 'Mixer Grinder 750W', sku: 'HK-MG-750', price: 4299, salePrice: 3499, stock: 35, category: appliances._id },
    { name: 'Air Fryer 4L', sku: 'HK-AF-4L', price: 6999, salePrice: 5499, stock: 22, category: appliances._id },
    { name: 'Clean Code', sku: 'BK-CLEAN', price: 899, stock: 100, category: books._id },
    { name: 'Designing Data-Intensive Applications', sku: 'BK-DDIA', price: 1799, salePrice: 1499, stock: 40, category: books._id },
  ];
  for (const p of products) {
    const image = `/images/${p.sku.toLowerCase()}.svg`;
    await Product.updateOne({ sku: p.sku }, { $setOnInsert: { ...p, image } }, { upsert: true });
    await Product.updateOne({ sku: p.sku, $or: [{ image: { $exists: false } }, { image: '' }] }, { $set: { image } });
  }

  console.log('Seed done');
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
