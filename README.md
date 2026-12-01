# E-commerce REST API

Backend for a basic e-commerce app: admin and customer accounts, nested categories, products and orders.
Node.js, Express, MongoDB (Mongoose) and JWT.

## Setup

You need Node 20+ (the Docker image uses Node 22) and a MongoDB instance (local, Atlas, or the docker-compose below).

The API lives in `backend/`; run the commands below from there.

```bash
cd backend
npm install
cp .env.example .env     # then fill in MONGO_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed             # creates the admin user (add categories and products from the admin panel)
npm run dev              # or: npm start
```

API runs on `http://localhost:3000/api`. Quick check: `GET /api/health`.

The seed script only creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (required, there are no defaults).
It adds no products, categories or other data.

### Docker (full stack)

From the repo root. Put the secrets in a `.env` next to `docker-compose.yml` (it is git-ignored):

```bash
# .env
JWT_SECRET=<at least 32 random characters>
ADMIN_EMAIL=you@yourdomain.com
ADMIN_PASSWORD=<a strong password>
```

```bash
docker compose up --build -d
docker compose exec api node scripts/seed.js
```

Open `http://localhost:8080`. The stack is three services, each with a healthcheck, started in order:

| Service | What it is |
| --- | --- |
| `mongo` | MongoDB 7 as a single-node replica set (`rs0`), so multi-document transactions work. The healthcheck initiates the set on first start. |
| `api` | The Node API (`NODE_ENV=production`, non-root user). Not published on a host port: it is only reachable through `web`. |
| `web` | nginx serving the built React app and proxying `/api` and `/uploads` to the API, passing the client IP and a request id. |

The API (and Postman) is at `http://localhost:8080/api`.

### Tests

```bash
cd backend
npm test
```

Tests use `mongodb-memory-server` started as a one-node replica set, so no database needs to be
running and the transaction code path is what gets tested (the standalone fallback is tested too).
The first run downloads a MongoDB binary (cached afterwards). To use an existing database instead,
set `TEST_MONGO_URI` to a replica set
(it gets dropped at the end, so don't point it at real data).

## Frontend

A React + Vite + Redux Toolkit storefront and admin panel for this API lives in `frontend/`.

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173, proxies /api to localhost:3000
```

Run the API first (and `npm run seed` in `backend/` to create the admin). Log in as admin with the
`ADMIN_EMAIL` / `ADMIN_PASSWORD` you set in `backend/.env`.

Customer side: browse with the category tree, search, price filter, sorting, product page, cart,
checkout, order tracking and cancel, profile. Admin side (`/admin`): dashboard, orders (move through
statuses), products (create/edit/delete, image upload), nested categories, users (create, change
role between admin and customer, activate/deactivate), customer carts.
If the API runs somewhere else, start it with `API_URL=http://host:port npm run dev`.
Screenshots are in `docs/screenshots/`.

## Docs

- Postman collection: `docs/ecommerce.postman_collection.json`, every endpoint. Fill in the
  `adminEmail` / `adminPassword` (and customer) collection variables, then run "Login (admin)" or
  "Login (customer)" first: the token is stored in a collection variable automatically.
- Variables `categoryId`, `productId`, `orderId` and `notificationId` are filled in by the requests that create or list them.
- OpenAPI 3 spec: `docs/openapi.json`. Open it in [Swagger Editor](https://editor.swagger.io) or import it into Postman.
- Both files are generated from `backend/scripts/postman.js` and `backend/scripts/openapi.js`; run `npm run docs` in `backend/` after changing a route.

## Endpoints

**Logins.** Login and register return a short-lived access token (`JWT_EXPIRES_IN`, 15 min)
for the `Authorization: Bearer` header, and set a refresh token (`REFRESH_TOKEN_DAYS`, 30 days)
in an httpOnly cookie that only `/api/auth` receives. The web app swaps it for a new access
token automatically. Changing or resetting a password, deactivating the account, or replaying an
old refresh token ends the session.

All responses look like `{ "success": true, "data": ..., "meta": ... }`. Errors are
`{ "success": false, "message": "...", "errors": [...] }`.

| Method | Path | Access |
| --- | --- | --- |
| POST | /auth/register | public (always creates a customer) |
| POST | /auth/login | public |
| POST | /auth/refresh | public, uses the `sw_refresh` httpOnly cookie. Returns a new access token and rotates the cookie (each refresh token works once) |
| POST | /auth/logout | public, ends the session behind the refresh cookie and clears it |
| GET / PATCH | /users/me | logged in. PATCH takes name, phone, address, email, password. Changing email or password needs `currentPassword` |
| POST | /auth/forgot-password | public. Returns the reset token only when `EXPOSE_RESET_TOKEN=true` (no SMTP) |
| POST | /auth/reset-password | public, `{ token, password }`, token lasts 30 min and works once |
| GET | /users | admin (filters: role, isActive, search, page, limit) |
| POST | /users | admin, create a user with role `admin` or `customer` |
| GET | /users/:id | admin |
| PATCH | /users/:id/status | admin (`{ "isActive": false }`) |
| PATCH | /users/:id/role | admin (`{ "role": "admin" }` or `"customer"`, not your own role) |
| POST | /users/:id/temp-password | admin, `{ "password": "..." }`: sets a temporary password the user must change at next sign-in |
| GET / PUT | /cart | customer, the cart is saved per user |
| GET | /carts, /carts/:id | admin, view customers' carts |
| POST | /uploads | admin, multipart field `image` (jpg, png, webp, gif, 2 MB), returns a url |
| GET | /categories/tree | public, full nested hierarchy |
| GET | /categories, /categories/:id | public |
| POST / PUT / DELETE | /categories(/:id) | admin |
| GET | /products | public, search, category, minPrice, maxPrice, sort, page, limit |
| GET | /products/:id | public |
| POST / PUT / DELETE | /products(/:id) | admin |
| POST | /orders | customer |
| GET | /orders, /orders/:id | customer (own only) or admin (all). Admins can filter by `status`, `search`, `from`, `to`, `payment`, `user` and `sort` |
| PATCH | /orders/:id/cancel | customer, own pending orders (a paid online order is refunded) |
| POST | /orders/:id/pay | customer, Razorpay checkout details for an unpaid online order (retry) |
| POST | /orders/:id/pay/verify | customer, `{ razorpayOrderId, razorpayPaymentId, razorpaySignature }` from Razorpay checkout; the signature is checked on the server |
| POST | /payments/razorpay/webhook | Razorpay only, signed with `X-Razorpay-Signature` |
| PATCH | /orders/:id/status | admin, `pending → confirmed → processing → shipped → delivered`, or `cancelled` before delivery (stock goes back) |
| GET | /orders/summary | admin, order count and total per status (same filters as the list) |
| GET | /clients, /clients/:id | admin, customers with order count, money spent, last order; one customer with their orders and favourite products |
| GET | /dashboard | admin, sales for `from`/`to` (YYYY-MM-DD, India time) compared with the previous period |
| GET | /notifications | admin, new and cancelled orders (`unread`, `type`, `page`, `limit`) |
| PATCH | /notifications/:id/read, /notifications/read-all | admin |
| GET | /audit | admin, audit log (`area`, `action`, `outcome`, `actor`, `entity`, `from`, `to`, `search`) |
| GET | /health, /config | public, API + database status, and the settings the web app needs |

Product sort values: `price_asc`, `price_desc`, `newest`, `oldest`, `name_asc`, `name_desc`.
Admins calling the product endpoints also see inactive products.

Order body (`shipping`: 10-digit mobile starting 6-9, 6-digit PIN, `state` must be an Indian state or union
territory; the order also keeps a one-line `shippingAddress` built from it):

```json
{
  "items": [{ "productId": "...", "quantity": 2 }],
  "shipping": { "phone": "9876543210", "address": "12 MG Road", "district": "Ernakulam", "state": "Kerala", "pincode": "682011" },
  "paymentMethod": "cod"
}
```

## Roles

There are exactly two roles: `admin` and `customer`. Admins manage the catalogue, orders, users and
can view customers' carts. Customers shop, keep a cart on the server and place orders. Registration
always creates a customer; only an admin can make another user an admin (and never change their own
role). The role is read from the database on every request, so a role change applies immediately.

Product images: a product has an `image` string (a URL or a path). Admins can type a URL or upload a
file. Uploads go to `UPLOAD_DIR` (default `backend/uploads/`) and are served from `/uploads`. Products
without an image show a generated placeholder.

Password reset has no email service. When `EXPOSE_RESET_TOKEN=true` (local testing only, refused in
production) the forgot-password response includes the token and the page links straight to the reset
form. Otherwise nothing is returned.

## How some things work

**Categories.** Each category stores its `parent` and an `ancestors` array. Getting everything under a
category is one indexed query (`ancestors: id`), which is what the product filter uses, so
filtering by "Electronics" also returns Samsung phones. Building the tree is one query plus a pass in
memory. Setting a parent that is the category itself or one of its descendants is rejected (400).
When a category is moved, the ancestors of its whole subtree are rewritten. A category can't be deleted
while it has children or products.

**Stock and transactions.** Stock is taken with a conditional `findOneAndUpdate` (`stock >= qty`,
product active), so two orders can never both take the last unit. Placing an order (reserve every line,
then insert the order) and cancelling one (flip the status, then put the stock back) each run inside a
MongoDB multi-document transaction via `withTransaction` in `backend/src/config/db.js`: if anything
fails, nothing is written. Write conflicts between concurrent orders are retried by the driver.
Transactions need a replica set. Atlas and the Docker stack are one; the helper detects a standalone
server and falls back to the same atomic updates plus compensation (stock already taken is put back),
so the API behaves the same either way. Both paths are covered by tests. Status changes are also
conditional on the current status, so an order can only be cancelled (and restocked) once.

**Indexes.** Each one backs a real query:

| Collection | Index | Used by |
| --- | --- | --- |
| users | `email` unique | login, register, duplicate check |
| users | `resetTokenHash` sparse | password reset lookup |
| users | `role, isActive, createdAt` and `createdAt` | admin user list with filters, newest first |
| categories | `parent, slug` unique | no duplicate names at one level, children of a node |
| categories | `ancestors` | whole-subtree lookups (product filter, moves) |
| categories | `isActive` | finding hidden categories |
| products | `sku` unique | SKU uniqueness |
| products | `status, category, createdAt` | storefront listing by category, newest first |
| products | `status, createdAt` | storefront listing without a category |
| orders | `user, createdAt` | "my orders" |
| orders | `status, createdAt` and `createdAt` | admin order list with and without a status tab |
| carts | `user` unique, `updatedAt` | one cart per customer, admin cart list |

`tests/indexes.test.js` runs `explain()` on these queries and fails on a collection scan. `npm run seed`
calls `syncIndexes()`, so an existing database drops indexes that are no longer declared.

**Prices.** Unit price comes from the product (`salePrice` if set, otherwise `price`) at order time and is
copied into the order line, so later price edits don't change old orders. Anything price-related in the
request body is ignored.

**Order status flow.**
`pending -> confirmed -> processing -> shipped -> delivered`, and `cancelled` is allowed from any status
before delivered (stock goes back). Customers can only cancel their own pending orders. Other jumps return 400.

**Auth.** Passwords are hashed with bcrypt (cost `BCRYPT_ROUNDS`, at least 10 in production). Tokens are HS256 JWTs
carrying the user id, role and a token version. Changing or resetting a password bumps the version, so every
older token stops working (a password change returns a fresh token for the current session). The user is
loaded on every request, so deactivating someone blocks them straight away even if their token hasn't
expired. A customer asking for someone else's order gets 404.

**Online payment (Razorpay).** Optional: set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` and the
checkout offers "Pay online" next to the pay-on-delivery options.

1. `POST /orders` with `"paymentMethod": "razorpay"` reserves the stock exactly like any order, then opens a
   Razorpay order for the server-side total and returns `checkout` (`keyId`, `razorpayOrderId`, amount in paise).
   If Razorpay cannot be reached, the order is cancelled and the stock released (502).
2. The browser opens Razorpay Checkout with those values. On success it sends the three values Razorpay
   returns to `POST /orders/:id/pay/verify`; the server checks the HMAC-SHA256 signature with the key secret
   before marking the order `payment.status: paid`. The client never decides that an order is paid.
3. The webhook (`payment.captured`, `order.paid`, `payment.failed`) does the same from Razorpay's side, so a
   payment still counts if the customer closes the tab. Set `RAZORPAY_WEBHOOK_SECRET` to enable it.
4. An online order nobody pays for is cancelled after `PAYMENT_TIMEOUT_MINUTES` (default 30) by a sweep that
   runs every minute, and its stock comes back. Money that arrives after that is refunded automatically, and
   cancelling a paid order (by the customer or an admin) refunds it in full.

Use test keys (`rzp_test_...`) locally; Razorpay's test cards and UPI ids complete payments without real money.

**Rate limiting.** Guests get 300 requests per 15 min per IP on the API; signed-in users are counted per
account and get 3000 (an admin working in the panel easily passes 300). Register, login and password reset
are limited to 20 per 15 min. Answers are 429 with standard `RateLimit-*` headers. `/api/health` is exempt. Set
`TRUST_PROXY=1` behind one reverse proxy (the Docker stack does) so limits apply per real client IP.

**Logging.** Every request gets an id (kept from a safe incoming `X-Request-Id`, otherwise a new UUID),
returned in the `X-Request-Id` header. morgan logs method, url, status, time and the id (`dev` style
locally; in production also client IP, user id and user agent). 500 errors are logged with the same id
and the response includes `requestId`, so a user report can be matched to the log line. Logging is off
in tests. `GET /api/health` returns 503 when the database is down, which the Docker healthcheck uses.

## Layout

```
backend/
  src/
    config/        env + db connection
    routes/        one file per area (*.routes.js) + guards.js
    validators/    Joi schemas, one file per area
    middleware/    auth, validation, rate limit, request id, upload, error handler
    controllers/   thin request/response layer
    services/      business logic (auth, users, categories, products, carts, orders, payments)
    models/        User, Category, Product, Order, Cart, RefreshToken, Notification, AuditLog
    jobs/          background jobs (unpaid order expiry)
    constants/     fixed lists (Indian states)
    utils/         AppError, asyncHandler, response helpers, pagination, caches, dates
  scripts/         seed, Postman and OpenAPI generators
  tests/           integration tests (supertest); helpers/ for setup
frontend/          React + Vite app (see frontend/README.md)
docs/              Postman collection, screenshots
```

## Env vars

Copy `backend/.env.example` to `backend/.env` (each setting is explained there). With Docker, put them in
the `.env` next to `docker-compose.yml` instead (see the root `.env.example`).

| Variable | Default | What it does |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` turns on the stricter checks below |
| `PORT` | `3000` | Port the API listens on |
| `MONGO_URI` | required | MongoDB connection string. Transactions need a replica set (Atlas and the compose file are) |
| `JWT_SECRET` | required | Signs access tokens. 32+ characters in production |
| `JWT_EXPIRES_IN` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_DAYS` | `30` | How long a login lasts through the refresh cookie |
| `COOKIE_SAMESITE` | `strict` | Refresh cookie SameSite: `strict`, `lax`, or `none` when the site and API are on different domains (needs HTTPS) |
| `BCRYPT_ROUNDS` | `10` | Password hashing cost, 10 or more in production |
| `CORS_ORIGIN` | any, in development | Allowed browser origins, comma-separated |
| `TRUST_PROXY` | off | `1` behind one reverse proxy (nginx, a load balancer), so rate limits see the real client IP |
| `UPLOAD_DIR` | `./uploads` | Where uploaded images are stored |
| `RESEND_API_KEY`, `MAIL_FROM`, `APP_URL` | empty | Password reset emails through Resend. Leave all three empty to turn email off; set one and the other two are required |
| `EXPOSE_RESET_TOKEN` | `false` | Local testing only: return the reset token in the response. Refused in production |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | required for `npm run seed` | The admin account the seed script creates |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | empty | Razorpay API keys. Both empty = no online payment; set one and the other is required |
| `RAZORPAY_WEBHOOK_SECRET` | empty | Secret of the Razorpay webhook pointing at `/api/payments/razorpay/webhook` |
| `PAYMENT_TIMEOUT_MINUTES` | `30` | Time to pay an online order before it is cancelled and its stock released |

`MONGO_URI` and `JWT_SECRET` are checked at start-up: the app will not start without them. In production it
also refuses a `JWT_SECRET` shorter than 32 characters, `BCRYPT_ROUNDS` below 10 and `EXPOSE_RESET_TOKEN=true`.

**Errors.** Every error goes through one handler (`backend/src/middleware/error.js`) and comes back as
`{ success: false, message, errors? }`: 400 validation / bad id / bad JSON, 401 not logged in or expired
session, 403 wrong role or deactivated, 404 not found, 409 duplicate or not enough stock, 413 body or
upload too large, 429 rate limited, 500 anything unexpected (details hidden in production).
