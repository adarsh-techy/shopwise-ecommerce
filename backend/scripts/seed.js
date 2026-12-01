const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Category = require('../src/models/Category');
const Order = require('../src/models/Order');
const Cart = require('../src/models/Cart');

async function run() {
  await connectDb();
  await Promise.all([User, Category, Product, Order, Cart].map((m) => m.syncIndexes()));
  console.log('Indexes in sync');
  const moved = await User.updateMany({ role: { $nin: User.ROLES } }, { $set: { role: 'customer' } });
  if (moved.modifiedCount) console.log(`Moved ${moved.modifiedCount} user(s) with old custom roles to customer`);

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding');
  }
  const adminEmail = ADMIN_EMAIL.trim().toLowerCase();
  if (!(await User.exists({ email: adminEmail }))) {
    await User.create({ name: 'Admin', email: adminEmail, password: ADMIN_PASSWORD, role: 'admin' });
    console.log(`Admin created: ${adminEmail}`);
  }

  console.log('Seed done');
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
