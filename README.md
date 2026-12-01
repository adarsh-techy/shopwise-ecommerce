# Shopwise

REST API for a small online store, built with Node.js, Express, MongoDB (Mongoose) and JWT. It covers
customer and admin accounts, categories nested to any depth, products, carts and orders with safe stock
handling. A React storefront and admin panel in `frontend/` use the same API.

- `backend/` is the API. Everything the machine test asks for is in here.
- `frontend/` is the React app (shop + admin panel).
- `docs/` has the Postman collection and the OpenAPI spec.

## Running it locally

You need Node 20 or newer and a MongoDB database. A free Atlas cluster works, so does a local one.

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and fill in at least `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
Then:

```bash
npm run seed    # creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev     # API on http://localhost:3000/api
```

`GET /api/health` should answer `{"status":"ok","db":"up"}`. The seed only creates the admin. Categories
and products are added from the admin panel or through the API.

To run the web app as well, open a second terminal:

```bash
cd frontend
npm install
npm run dev     # http://localhost:5173
```

Sign in with the admin email and password from `backend/.env`. The admin panel is at `/admin`.

## Running it with Docker

From the repo root, create a `.env` next to `docker-compose.yml` (see the root `.env.example`):

```
JWT_SECRET=<32 or more random characters>
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=<a strong password>
```

```bash
docker compose up --build -d
docker compose exec api node scripts/seed.js
```

The app is on http://localhost:8080 and the API on http://localhost:8080/api. Compose starts three
containers:

- `mongo`: MongoDB 7 as a one-node replica set, so transactions work.
- `api`: the Node API, not exposed directly, only through `web`.
- `web`: nginx serving the React build and forwarding `/api` and `/uploads` to the API.

## Tests

```bash
cd backend
npm test
```

No database needs to be running. The tests start an in-memory MongoDB replica set, so the transaction
code is what actually gets tested. The first run downloads a MongoDB binary, later runs use the cache.

## API docs

- **Postman:** import `docs/ecommerce.postman_collection.json`. Set the `adminEmail` / `adminPassword`
  (and customer) variables, run "Login (admin)" or "Login (customer)" once, and the token is saved for the
  other requests. Ids such as `categoryId`, `productId` and `orderId` fill in by themselves as you go.
- **Swagger / OpenAPI:** `docs/openapi.json`. Open it in https://editor.swagger.io.

Both files are generated from the routes. After changing a route, run `npm run docs` in `backend/`.

## Endpoints

Base path is `/api`. A successful response looks like `{ "success": true, "data": ..., "meta": ... }`,
and an error like `{ "success": false, "message": "...", "errors": [...] }`.

**Auth and users**

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | /auth/register | anyone | always creates a customer |
| POST | /auth/login | anyone | returns an access token and sets a refresh cookie |
| POST | /auth/refresh | anyone | new access token from the refresh cookie |
| POST | /auth/logout | anyone | ends the session behind the cookie |
| POST | /auth/forgot-password, /auth/reset-password | anyone | reset by email (Resend), token valid 30 min, single use |
| GET, PATCH | /users/me | signed in | own profile. Changing email or password needs `currentPassword` |
| GET, POST | /users | admin | list (filter by role, active, search) and create users |
| GET | /users/:id | admin | |
| PATCH | /users/:id/status | admin | `{ "isActive": false }` to deactivate |
| PATCH | /users/:id/role | admin | admin or customer, not your own |
| POST | /users/:id/temp-password | admin | user must pick a new password on next sign-in |

**Catalogue**

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | /categories/tree | anyone | the full nested tree with product counts |
| GET | /categories, /categories/:id | anyone | |
| POST, PUT, DELETE | /categories, /categories/:id | admin | |
| GET | /products | anyone | `search`, `category`, `minPrice`, `maxPrice`, `inStock`, `onSale`, `sort`, `page`, `limit` |
| GET | /products/:id | anyone | |
| POST, PUT, DELETE | /products, /products/:id | admin | |
| POST | /uploads | admin | multipart field `image`: JPG, PNG, WEBP or GIF up to 2 MB |

Product sort values: `newest`, `oldest`, `price_asc`, `price_desc`, `name_asc`, `name_desc`, `discount_desc`.
Admins also see inactive products.

**Cart and orders**

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET, PUT | /cart | customer | the cart is stored on the server |
| GET | /carts, /carts/:id | admin | customers' carts with `search`, `sort` and totals |
| POST | /orders | customer | see the body below |
| GET | /orders, /orders/:id | customer or admin | customers only get their own. Admins can filter by `status`, `search`, `from`, `to`, `payment`, `user`, `sort` |
| GET | /orders/summary | admin | count and total per status |
| PATCH | /orders/:id/status | admin | moves the order along the status flow |
| PATCH | /orders/:id/cancel | customer | own pending orders only |
| POST | /orders/:id/pay, /orders/:id/pay/verify | customer | Razorpay payment (optional, see below) |
| POST | /payments/razorpay/webhook | Razorpay | checked against `X-Razorpay-Signature` |

Placing an order:

```json
{
  "items": [{ "productId": "...", "quantity": 2 }],
  "shipping": { "phone": "9876543210", "address": "12 MG Road", "district": "Ernakulam", "state": "Kerala", "pincode": "682011" },
  "paymentMethod": "cod"
}
```

The phone must be a 10-digit Indian mobile number, the PIN code 6 digits, and the state a real Indian
state or union territory.

**Admin panel data**

| Method | Path | Notes |
| --- | --- | --- |
| GET | /clients, /clients/:id | customers with order count, money spent and last order |
| GET | /dashboard | sales for a date range compared with the period before |
| GET | /notifications | new and cancelled orders |
| PATCH | /notifications/:id/read, /notifications/read-all | |
| GET | /audit | who changed what, and every sign-in |
| GET | /health, /config | API and database status, settings the web app needs |

## How it works

**Categories.** Each category keeps its `parent` and an `ancestors` list. "Everything under Electronics"
is one indexed query on `ancestors`, which is how the product filter returns Samsung phones when you
filter by Electronics. The tree is built from a single query. A category can't be moved under itself or
under one of its own children (400). Moving a category updates its whole subtree, and a category that
still has children or products can't be deleted.

**Stock.** Stock is taken with one conditional update (`stock >= quantity` and product active), so two
customers can never both buy the last unit. Placing an order and cancelling one each run inside a MongoDB
transaction: if any line fails, nothing is saved and no stock moves. Without a replica set the same code
falls back to atomic updates and puts back any stock already taken. Both paths have tests.

**Prices.** The price is read from the product when the order is placed (sale price if there is one) and
copied into the order, so editing a product later doesn't change old orders. Any price sent by the client
is ignored.

**Order status.** `pending → confirmed → processing → shipped → delivered`. An order can be cancelled at any
point before delivery, and its stock goes back. Customers can only cancel their own pending orders. Any
other jump is a 400.

**Auth.** Passwords are hashed with bcrypt and never returned by the API. Access tokens are JWTs that
last 15 minutes. A refresh token in an httpOnly cookie, sent only to `/api/auth`, keeps people signed in
for 30 days and changes on every use. Reusing an old one ends that login, which stops a stolen token from being used. The user is
loaded on each request, so deactivating an account or changing a role takes effect right away. Asking
for another customer's order returns 404.

**Images.** A product can have up to 10 images, and the first one is shown as the main image. Uploads are
resized and compressed with sharp when it is installed. If sharp can't load, the original file is kept.

**Online payment (Razorpay).** Optional. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` and checkout shows
a "Pay online" option.

1. The order is created as usual and stock is reserved. The API then opens a Razorpay order for the
   server-side total.
2. After payment the browser sends Razorpay's reply to `/orders/:id/pay/verify`. The server checks the
   signature before marking the order paid.
3. The webhook does the same from Razorpay's side, in case the customer closes the tab.
4. Unpaid online orders are cancelled after 30 minutes and their stock released. Cancelling a paid order
   refunds it.

Use test keys (`rzp_test_...`) locally.

**Rate limiting.** Guests get 300 requests per 15 minutes per IP. Signed-in users are counted per account
and get 3000. Login, register and password reset allow 20 tries per 15 minutes. Over the limit returns 429.

**Logging.** Every request gets an id, returned in the `X-Request-Id` header and written to the log with the
method, URL, status and time. A 500 response includes the same id, so it can be found in the logs.

**Errors.** All errors go through one handler (`backend/src/middleware/error.js`):

| Code | When |
| --- | --- |
| 400 | invalid input, bad id, bad JSON |
| 401 | not signed in or session expired |
| 403 | wrong role or deactivated account |
| 404 | not found |
| 409 | duplicate (email, SKU) or not enough stock |
| 413 | body or upload too large |
| 429 | rate limited |
| 500 | unexpected error (details hidden in production) |

**Indexes.** Every index matches a real query: unique email and SKU, products by status and category,
categories by `ancestors`, orders by customer and by status, carts per user, and so on.
`tests/indexes.test.js` runs `explain()` on the main queries and fails if any of them scans a whole
collection.

## Project structure

```
backend/
  src/
    config/        settings and database connection
    routes/        one file per area, plus guards.js (adminOnly, optionalAuth)
    validators/    Joi schemas, one file per area
    middleware/    auth, validation, rate limit, request id, upload, errors
    controllers/   read the request, call a service, send the response
    services/      business rules (orders, stock, categories, payments, ...)
    models/        Mongoose schemas and indexes
    jobs/          background job that cancels unpaid online orders
    constants/     fixed lists (Indian states)
    utils/         errors, responses, paging, caches, dates, images
  scripts/         seed, Postman and OpenAPI generators
  tests/           Jest + Supertest, with helpers/ for setup
frontend/          React app (see frontend/README.md)
docs/              Postman collection and OpenAPI spec
```

## Configuration

Settings live in `backend/.env`. Copy `backend/.env.example`, which explains every value. For Docker, use
the `.env` in the repo root instead.

| Variable | Default | What it does |
| --- | --- | --- |
| `MONGO_URI` | required | MongoDB connection string. Transactions need a replica set (Atlas is one) |
| `JWT_SECRET` | required | signs access tokens, 32+ characters in production |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | required for the seed | the first admin account |
| `PORT` | `3000` | API port |
| `NODE_ENV` | `development` | `production` turns on stricter checks |
| `CORS_ORIGIN` | any, in development | allowed web origins, comma-separated |
| `JWT_EXPIRES_IN` | `15m` | access token lifetime |
| `REFRESH_TOKEN_DAYS` | `30` | how long a login lasts |
| `COOKIE_SAMESITE` | `strict` | use `none` when the site and API are on different domains (needs HTTPS) |
| `BCRYPT_ROUNDS` | `10` | password hashing cost |
| `TRUST_PROXY` | off | set to `1` behind nginx or a load balancer |
| `UPLOAD_DIR` | `./uploads` | where uploaded images go |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | empty | turn on online payment |
| `RAZORPAY_WEBHOOK_SECRET` | empty | turns on the Razorpay webhook |
| `PAYMENT_TIMEOUT_MINUTES` | `30` | time to pay before an online order is cancelled |
| `RESEND_API_KEY`, `MAIL_FROM`, `APP_URL` | empty | password reset emails |
| `EXPOSE_RESET_TOKEN` | `false` | local testing only: return the reset token in the response |

The API won't start without `MONGO_URI` and `JWT_SECRET`. In production it also refuses a short
`JWT_SECRET`, `BCRYPT_ROUNDS` below 10 and `EXPOSE_RESET_TOKEN=true`.
