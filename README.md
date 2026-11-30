# E-commerce REST API

Backend for a basic e-commerce app: users and roles, nested categories, products and orders.
Node.js, Express, MongoDB (Mongoose) and JWT.

## Setup

You need Node 18+ and a MongoDB instance (local, Atlas, or the docker-compose below).

```bash
npm install
cp .env.example .env     # then edit JWT_SECRET and MONGO_URI
npm run seed             # optional: admin user, sample category tree and products
npm run dev              # or: npm start
```

API runs on `http://localhost:3000/api`. Quick check: `GET /api/health`.

The seed script creates an admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (defaults in `.env.example`).

### Docker

```bash
docker compose up --build
docker compose exec api node scripts/seed.js
public/images/    seeded product illustrations
uploads/         admin uploads (created at runtime)   # optional
```

### Tests

```bash
npm test
```

Tests use `mongodb-memory-server`, so no database needs to be running. The first run downloads a
MongoDB binary (cached afterwards). To use an existing database instead, set `TEST_MONGO_URI`
(it gets dropped at the end, so don't point it at real data).

## Frontend

A React + Vite + Redux Toolkit storefront and admin panel for this API lives in `frontend/`.

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173, proxies /api to localhost:3000
```

Run the API first (and `npm run seed` in the root for demo data). Seeded logins:

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@example.com | Admin@12345 |
| Customer | customer@example.com | Customer@123 |

Customer side: browse with the category tree, search, price filter, sorting, product page, cart,
checkout, order tracking and cancel, profile. Admin side (`/admin`): dashboard, orders (move through
statuses), products (create/edit/delete, image upload), nested categories, users (create, change
role, activate/deactivate), roles and permissions, customer carts.
If the API runs somewhere else, start it with `API_URL=http://host:port npm run dev`.
Screenshots are in `docs/screenshots/`.

## Docs

- Postman collection: `docs/ecommerce.postman_collection.json`. Run "Login (admin)" or
  "Login (customer)" first, the token is stored in a collection variable automatically.
- Variables `categoryId`, `productId` and `orderId` are also filled in by the create requests.

## Endpoints

All responses look like `{ "success": true, "data": ..., "meta": ... }`. Errors are
`{ "success": false, "message": "...", "errors": [...] }`.

| Method | Path | Access |
| --- | --- | --- |
| POST | /auth/register | public (always creates a customer) |
| POST | /auth/login | public |
| GET / PATCH | /users/me | logged in |
| POST | /auth/forgot-password | public, returns a reset token in non-production (no SMTP) |
| POST | /auth/reset-password | public, `{ token, password }`, token lasts 30 min and works once |
| GET | /users | `users.manage` (filters: role, isActive, search, page, limit) |
| POST | /users | `users.manage`, create a user with any existing role |
| GET | /users/:id | `users.manage` |
| PATCH | /users/:id/status | `users.manage` (`{ "isActive": false }`) |
| PATCH | /users/:id/role | `users.manage` (`{ "role": "manager" }`, not your own role) |
| GET | /permissions | `roles.manage` or `users.manage` |
| GET | /roles | `roles.manage` or `users.manage` |
| POST / PUT / DELETE | /roles(/:name) | `roles.manage` (built-in roles cannot be deleted, admin is locked) |
| GET / PUT | /cart | customer, the cart is saved per user |
| GET | /carts, /carts/:id | `carts.view` (admin sees customers' carts) |
| POST | /uploads | `products.manage`, multipart field `image` (jpg, png, webp, gif, 2 MB), returns a url |
| GET | /categories/tree | public, full nested hierarchy |
| GET | /categories, /categories/:id | public |
| POST / PUT / DELETE | /categories(/:id) | `categories.manage` |
| GET | /products | public, search, category, minPrice, maxPrice, sort, page, limit |
| GET | /products/:id | public |
| POST / PUT / DELETE | /products(/:id) | `products.manage` |
| POST | /orders | customer |
| GET | /orders, /orders/:id | customer (own only) or admin (all) |
| PATCH | /orders/:id/cancel | customer, own pending orders |
| PATCH | /orders/:id/status | `orders.manage` |

Product sort values: `price_asc`, `price_desc`, `newest`, `oldest`, `name_asc`, `name_desc`.
Admins calling the product endpoints also see inactive products.

Order body:

```json
{ "items": [{ "productId": "...", "quantity": 2 }], "shippingAddress": "...", "paymentMethod": "cod" }
```

## Roles and permissions

Permissions are fixed keys: `users.manage`, `roles.manage`, `categories.manage`, `products.manage`,
`orders.manage`, `carts.view`. A role is a named set of them, stored in MongoDB. `admin` always has
all of them. `customer` has none and can shop and order. Admins can create more roles (for example
`manager`) from the Roles page or the API and assign them to users. The permission check runs in
middleware on every request, so a change to a role applies immediately. Customers keep their own
cart on the server, so staff with `carts.view` can see it.

Product images: a product has an `image` string (a URL or a path). Admins can type a URL or upload a
file. Uploads go to `UPLOAD_DIR` (default `uploads/`) and are served from `/uploads`. The seeded
products use the illustrations in `public/images`, served from `/images`.

Password reset has no email service. In development the forgot-password response includes the
token and the page links straight to the reset form. In production nothing is returned.

## How some things work

**Categories.** Each category stores its `parent` and an `ancestors` array. Getting everything under a
category is one indexed query (`ancestors: id`), which is what the product filter uses, so
filtering by "Electronics" also returns Samsung phones. Building the tree is one query plus a pass in
memory. Setting a parent that is the category itself or one of its descendants is rejected (400).
When a category is moved, the ancestors of its whole subtree are rewritten. A category can't be deleted
while it has children or products.

**Stock.** Stock is taken with a conditional `findOneAndUpdate` (`stock >= qty`, product active) so two
orders can't both take the last unit. If any line fails, stock already taken for the earlier lines is put
back. Cancelling an order puts the stock back too, and the status change itself is conditional on the
current status so it can only happen once.
I went with atomic updates plus compensation rather than multi-document transactions because
transactions need a replica set, which would make the local/docker setup heavier. If you run a replica set,
`createOrder` in `src/services/orderService.js` is the one place to wrap in a session.

**Prices.** Unit price comes from the product (`salePrice` if set, otherwise `price`) at order time and is
copied into the order line, so later price edits don't change old orders. Anything price-related in the
request body is ignored.

**Order status flow.**
`pending -> confirmed -> processing -> shipped -> delivered`, and `cancelled` is allowed from any status
before delivered (stock goes back). Customers can only cancel their own pending orders. Other jumps return 400.

**Auth.** Passwords are hashed with bcrypt. The token only carries the user id and role, but the user is
loaded on every request, so deactivating someone blocks them straight away even if their token hasn't
expired. A customer asking for someone else's order gets 404.

**Rate limiting.** 300 requests per 15 min per IP on the API, 20 per 15 min on register/login.
Request logging is morgan (disabled in tests).

## Layout

```
src/
  config/        env + db connection
  models/        User, Role, Category, Product, Order, Cart
  validators/    Joi schemas
  middleware/    auth, validation, rate limit, error handler
  controllers/   thin request/response layer
  services/      business logic (categories, products, orders, auth)
  routes/
scripts/seed.js
frontend/        React + Vite app
tests/           integration tests (supertest)
docs/            Postman collection
```

## Env vars

See `.env.example`. `UPLOAD_DIR` sets where uploaded images are stored. `MONGO_URI` and `JWT_SECRET` are required, the app won't start without them.
