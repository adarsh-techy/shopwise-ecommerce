const mongoose = require('mongoose');
const { mongoUri } = require('./env');

let transactionSupport;

const POOL = { minPoolSize: 10, maxPoolSize: 50 };

async function connectDb(uri = mongoUri) {
  await mongoose.connect(uri, POOL);
  transactionSupport = undefined;
  return mongoose.connection;
}

async function supportsTransactions() {
  if (transactionSupport === undefined) {
    const hello = await mongoose.connection.db.command({ hello: 1 });
    transactionSupport = Boolean(hello.setName || hello.msg === 'isdbgrid');
  }
  return transactionSupport;
}

function setTransactionSupport(value) {
  transactionSupport = value;
}

async function withTransaction(fn) {
  if (!(await supportsTransactions())) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { connectDb, supportsTransactions, setTransactionSupport, withTransaction };
