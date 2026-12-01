const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const routes = require('./routes');
const { requestId, requestLogger } = require('./middleware/requestId');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/error');
const { env, uploadDir, corsOrigin, trustProxy } = require('./config/env');

const app = express();
app.set('trust proxy', trustProxy);

const helmetImages = (_req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
};

app.use(requestId);
if (env !== 'test') app.use(requestLogger(env));
app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true, exposedHeaders: ['X-Request-Id'] }));
app.use(
  express.json({
    limit: '100kb',
    verify: (req, _res, buf) => {
      if (req.originalUrl.startsWith('/api/payments/razorpay/webhook')) req.rawBody = buf.toString('utf8');
    },
  })
);
app.use(helmetImages);
app.use('/uploads', express.static(uploadDir));
app.use('/api', apiLimiter);

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
