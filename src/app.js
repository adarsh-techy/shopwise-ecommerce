const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/error');
const path = require('path');
const { env, uploadDir } = require('./config/env');

const app = express();

const helmetImages = (_req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
};

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));
if (env !== 'test') app.use(morgan(env === 'production' ? 'combined' : 'dev'));
app.use(helmetImages);
app.use('/uploads', express.static(uploadDir));
app.use('/images', express.static(path.join(__dirname, '..', 'public', 'images')));
app.use('/api', apiLimiter);

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
