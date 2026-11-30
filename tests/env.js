// runs before every test file, so config/env.js sees these values
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.BCRYPT_ROUNDS = '4';
process.env.MONGO_URI = 'mongodb://placeholder';
process.env.MONGOMS_VERSION = process.env.MONGOMS_VERSION || '7.0.14';
