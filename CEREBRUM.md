# Shopwise: project brain

Everything about this project in one place: what it is, how it is built, what every part does, how to run
it and where to look when something breaks. Read this first; the README holds the step-by-step setup.

---

## 1. What it is

Shopwise is an e-commerce application built for the **Mid-Level Node.js Developer machine test**: a REST API
(Node.js, Express, MongoDB/Mongoose, JWT) plus a React storefront and admin panel that use it.

| Part | What it does |
| --- | --- |
| **backend/** | The REST API. Everything the machine test asks for lives here. |
| **frontend/** | React app: the shop customers use and the admin panel staff use. |
| **docs/** | Postman collection and OpenAPI (Swagger) spec covering every route, plus screenshots. |
| **docker-compose.yml** | MongoDB (replica set) + API + nginx-served frontend, one command. |

Repository: <https://github.com/adarsh-techy/shopwise-ecommerce>

---

## 2. Tech stack

**Backend**

| Library | Why |
| --- | --- |
| Node.js 20+ (Docker uses 22) | runtime |
| Express 5 | HTTP framework; async errors reach the error handler without wrappers |
| MongoDB + Mongoose 8 | database and models |
| jsonwebtoken | access tokens (HS256) |
| bcryptjs | password hashing |
| Joi | request validation |
| helmet, cors | security headers, allowed origins |
| express-rate-limit | rate limiting |
| morgan | request logging (with a request id) |
| multer | image uploads |
| dotenv | settings from `backend/.env` |
| Jest, Supertest, mongodb-memory-server | tests against a real in-memory MongoDB replica set |

**Frontend**: React 18, Redux Toolkit, React Router 6, Tailwind CSS 4, Vite 5, react-icons.

**Services (optional)**: Razorpay (online payment), Resend (password reset email), MongoDB Atlas (hosted DB).

---

## 3. Folder map

```
shopwise/
├── backend/
│   ├── src/
│   │   ├── app.js              Express app: security, JSON, CORS, rate limit, routes, errors
│   │   ├── server.js           connects MongoDB, starts HTTP and jobs, graceful shutdown
│   │   ├── config/             env.js (reads and checks settings), db.js (connection, transactions)
│   │   ├── routes/             one file per area (auth, user, category, product, cart, order, admin,
│   │   │                       system) + guards.js (adminOnly, optionalAuth, idParam); index.js joins them
│   │   ├── controllers/        read the request, call a service, send the response
│   │   ├── services/           business rules (orders, stock, categories, payments, ...)
│   │   ├── models/             Mongoose schemas and indexes
│   │   ├── middleware/         auth, validation, rate limit, request id/logging, upload, errors
│   │   ├── validators/         Joi schemas, one file per area; common.js shared; index.js joins them
│   │   ├── jobs/               expireUnpaidOrders.js (cancels unpaid online orders every minute)
│   │   ├── constants/          indianStates.js
│   │   └── utils/              AppError, response (ok/created/noContent), pagination, caches, cookies, dates
│   ├── scripts/                seed.js, postman.js, openapi.js
│   ├── tests/                  Jest + Supertest suites; helpers/ (in-memory DB setup, test env)
│   ├── .env.example            every setting, explained
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/              store/ (shop, cart, checkout, orders), auth/ (login, register,
│   │   │                       passwords), admin/ (admin panel), NotFound.jsx
│   │   ├── components/         ui/ (buttons, toast, cropper), catalog/, cart/, orders/, admin/
│   │   ├── layouts/            StoreLayout, AdminLayout
│   │   ├── features/           Redux slices (auth, cart, products, categories, orders, ...)
│   │   ├── app/                Redux store and hooks
│   │   ├── api/                fetch client (tokens, auto refresh)
│   │   ├── lib/                razorpay.js (online payment)
│   │   ├── utils/, constants/, styles/
│   │   └── App.jsx             routes; imports use '@/...' (= src/)
│   ├── nginx.conf, Dockerfile, .env.example
├── docs/                       ecommerce.postman_collection.json, openapi.json, screenshots/
├── docker-compose.yml, .env.example (for Docker)
├── README.md                   setup, endpoints, how things work
└── CEREBRUM.md                 this file
```

**Request flow:** `route → auth middleware → Joi validation → controller → service → model → response`.
Errors thrown anywhere become `{ success: false, message, errors? }` with the right status code.

---

## 4. Machine test requirements and where they are

| Requirement | Where | How |
| --- | --- | --- |
| Register, login | `authController`, `authService` | bcrypt hash; login returns a JWT and sets a refresh cookie |
| JWT auth | `middleware/auth.js` | Bearer token, HS256, token version checked (password change logs out) |
| Roles Admin / Customer | `User.role`, `authorize('admin')` | admin routes wrapped in `adminOnly` |
| Profile | `GET/PATCH /users/me` | email/password changes need the current password |
| Admin view, activate/deactivate users | `/users`, `/users/:id/status` | cannot deactivate yourself |
| Category CRUD | `/categories` | admin only for writes |
| Unlimited nesting | `Category.parent` + `ancestors[]` | ancestors array makes "everything below X" one query |
| Full tree API | `GET /categories/tree` | built in memory from one query, with product counts |
| No circular parents | `categoryService.update` | refuses moving a category under itself or a descendant (400) |
| Product CRUD + fields | `/products` | name, sku (unique), description, price, salePrice, stock, category, status, images |
| Product belongs to a category | `Product.category` required | checked on create/update |
| Search, category, price filter, sort, pages | `GET /products` | regex search (escaped), price filter on sale-or-normal price |
| Parent category includes children | `categoryService.getSelfAndDescendantIds` | `{ $or: [_id, ancestors] }` |
| Place order, many items | `POST /orders` | duplicate lines merged |
| Stock check before order | `orderService.reserveAndCreate` | atomic `findOneAndUpdate({ stock: { $gte: qty } })` |
| Prices and totals on the server | same | price read from the database, never from the client |
| Reduce stock | same | inside a MongoDB transaction; rolled back on failure |
| Customer sees only own orders | `orderService.list/getById` | filter by user; someone else's order is 404 |
| Admin all orders + status | `/orders`, `PATCH /orders/:id/status` | allowed moves only (see 6.4) |
| Validation, errors, status codes, RBAC, hashing, env | middleware + validators + config | 400/401/403/404/409/413/429/500 |
| README, .env.example, Postman/OpenAPI | repo root, backend/, docs/ | docs cover all routes |
| Bonus: tests, Docker, rate limit, logging, transactions, indexes | tests/, compose, middleware, models | all present |

---

## 5. Data model (MongoDB collections)

| Model | Key fields | Indexes / notes |
| --- | --- | --- |
| **User** | name, email (unique), password (hidden), role `admin/customer`, phone, address, isActive, mustChangePassword, tokenVersion | role+isActive; reset token hash |
| **Category** | name, slug, description, image, parent, ancestors[], isActive | unique (parent, slug); ancestors |
| **Product** | name, sku (unique, upper-case), description, price, salePrice, stock, category, status, image, images[] (max 10, first = main) | status+category+date; text-friendly sorting |
| **Order** | user, items[{product, name, sku, unitPrice, quantity, lineTotal}], totalAmount, status, statusHistory[{status, by, changedAt}], paymentMethod, payment{...}, shipping{phone, address, district, state, pincode}, shippingAddress | user+date, status+date, razorpay order id |
| **Cart** | user, items[{product, quantity}] | one per customer |
| **RefreshToken** | user, hash, family, tokenVersion, expiresAt, revokedAt, rotatedAt | TTL on expiresAt (Mongo deletes old ones) |
| **Notification** | type `order_placed/order_cancelled`, title, message, order, readBy[] | read state per admin |
| **AuditLog** | action, area, outcome, actor, entity, changes[], ip, userAgent, requestId | who changed what, when |

Order items keep a copy of name, sku and price, so old orders stay correct after a product changes.

---

## 6. Features in detail

### 6.1 Authentication and sessions
- **Access token**: JWT, 15 minutes (`JWT_EXPIRES_IN`), sent as `Authorization: Bearer`.
- **Refresh token**: random, stored only as a hash, in an **httpOnly cookie** limited to `/api/auth`, 30 days.
  Every refresh **rotates** it. Reusing an old one (outside a 60 s grace for two tabs) ends that whole login
  (theft detection).
- The web app refreshes automatically on a 401 and retries the request once.
- Password change or reset, deactivation, logout: the session ends.
- **Temporary passwords**: an admin can create a user or set a temporary password; that user must set
  their own before using anything else.
- Forgot/reset password by email through Resend (optional).

### 6.2 Categories
- Unlimited depth, each with an optional image (cropped to a square in the admin).
- Hidden categories hide everything inside them from the shop (products included, and they cannot be ordered).
- Delete is refused while a category still has subcategories or products.
- A short in-memory cache (cleared on every change) keeps storefront requests fast.

### 6.3 Products
- Up to 10 images, the first is the main one; uploads go to `UPLOAD_DIR` (JPG/PNG/WEBP/GIF, 2 MB).
- `salePrice` must be below `price`; filters use the effective (sale or normal) price.
- List filters: `search`, `category` (with all sub-categories), `minPrice`, `maxPrice`, `inStock`, `onSale`,
  `sort` (`newest, oldest, price_asc, price_desc, name_asc, name_desc, discount_desc`), `page`, `limit`.
- Admins also see inactive products; shoppers only active ones in visible categories.
- Stock edits can send `expectedStock`, so an admin does not overwrite stock that orders just changed (409).

### 6.4 Orders and stock
```
pending → confirmed → processing → shipped → delivered
   └──────────┴────────────┴───────────┴──→ cancelled  (any time before delivery)
```
- Placing an order reserves stock atomically in a transaction; any line failing rolls everything back.
- Cancelling returns the stock. Customers can cancel only while `pending`; admins until delivery.
- Each status change is stored in `statusHistory` with who did it (`customer`, `admin` or `system`).
- Delivery address is structured: 10-digit mobile, address, district, Indian state, 6-digit PIN.
- Admin order view adds the customer's order count and money spent, and each product's live stock.

### 6.5 Payments
- **On delivery**: cash, UPI or card at the door.
- **Online (Razorpay)**, when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set:
  1. `POST /orders` with `paymentMethod: "razorpay"` reserves stock and opens a Razorpay order for the server total.
  2. The browser opens Razorpay Checkout; the result goes to `POST /orders/:id/pay/verify`, which checks the
     HMAC-SHA256 signature before marking the order paid.
  3. The webhook (`/payments/razorpay/webhook`) does the same from Razorpay's side.
  4. Unpaid online orders are cancelled after `PAYMENT_TIMEOUT_MINUTES` (default 30) and their stock released.
  5. Cancelling a paid order refunds it; money arriving after a cancel is refunded automatically.

### 6.6 Admin panel (frontend `/admin`)
| Page | What it shows |
| --- | --- |
| Dashboard | revenue, orders, average order, new customers for any date range vs the previous period; sales chart; orders by status; top products; low stock |
| Notifications | new and cancelled orders (bell in the top bar, polled every 30 s, toast on arrival) |
| Orders | filters, search, status moves; detail page with items, live stock, customer stats, address, payment, history |
| Carts | customers' saved carts |
| Products | table with lazy loading, tabs and counts, search, sort; form with images, crop, sale price check |
| Categories | card tree, add/edit/move/hide/delete, square image with crop |
| Clients | customers with orders, spend, last order; client page with order history and favourite products |
| Admin users | staff accounts, temporary passwords, roles, activate/deactivate |
| Audit log | every change and sign-in, filterable |
| My profile | own details and password |

### 6.7 Storefront (frontend `/`)
Home with category rows (loaded on scroll), search, category and price filters, sort, product page with
gallery and related products, cart (saved to the account), checkout with address and payment choice,
order confirmation, my orders with tracking and cancel, profile, forgot/reset/set password, 404 page.

### 6.8 Platform
- **Rate limits**: guests 300 requests / 15 min per IP; signed-in users 3000 per account; login and password
  reset 20 / 15 min. `/api/health` is exempt.
- **Logging**: every request gets an id (`X-Request-Id`), logged with method, path, status and time.
- **Security**: helmet headers, CORS allow-list, 100 kb JSON limit, escaped regex search, no secrets in code,
  hashed refresh and reset tokens, password never returned.
- **Performance**: most requests are one database round trip; short caches for users (15 s) and categories
  (60 s), cleared immediately on writes; 10 warm DB connections.

---

## 7. API overview (base `/api`)

| Area | Endpoints |
| --- | --- |
| Health | `GET /health`, `GET /config` |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` |
| Users | `GET/PATCH /users/me`; admin: `GET/POST /users`, `GET /users/:id`, `PATCH /users/:id/status`, `PATCH /users/:id/role`, `POST /users/:id/temp-password` |
| Categories | `GET /categories/tree`, `GET /categories`, `GET /categories/:id`; admin: `POST`, `PUT /:id`, `DELETE /:id` |
| Products | `GET /products`, `GET /products/:id`; admin: `POST`, `PUT /:id`, `DELETE /:id`, `POST /uploads` |
| Cart | customer: `GET/PUT /cart`; admin: `GET /carts`, `GET /carts/:id` |
| Orders | customer: `POST /orders`, `PATCH /orders/:id/cancel`, `POST /orders/:id/pay`, `POST /orders/:id/pay/verify`; both: `GET /orders`, `GET /orders/:id`; admin: `GET /orders/summary`, `PATCH /orders/:id/status` |
| Payments | `POST /payments/razorpay/webhook` (Razorpay only, signed) |
| Admin | `GET /clients`, `GET /clients/:id`, `GET /dashboard`, `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `GET /audit` |

48 routes in total. Full request/response details: `docs/openapi.json` (open in <https://editor.swagger.io>) or
`docs/ecommerce.postman_collection.json` (fills tokens and ids automatically). Regenerate both with
`npm run docs` in `backend/`.

**Response shape:** `{ "success": true, "data": ..., "meta": { "total", "page", "limit", "pages" } }`
**Error shape:** `{ "success": false, "message": "...", "errors": [{ "field", "message" }] }`

---

## 8. Settings (`backend/.env`)

The file is split into four sections:

1. **Must fill**: `MONGO_URI`, `JWT_SECRET`.
2. **Optional features**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
   `PAYMENT_TIMEOUT_MINUTES`; `RESEND_API_KEY`, `MAIL_FROM`, `APP_URL`.
3. **Admin login** for the seed: `ADMIN_EMAIL`, `ADMIN_PASSWORD` (+ optional demo customer).
4. **Advanced**: `NODE_ENV`, `PORT`, `CORS_ORIGIN`, `TRUST_PROXY`, `COOKIE_SAMESITE`, `JWT_EXPIRES_IN`,
   `REFRESH_TOKEN_DAYS`, `BCRYPT_ROUNDS`, `UPLOAD_DIR`, `EXPOSE_RESET_TOKEN`.

In production the API refuses to start with a short `JWT_SECRET`, `BCRYPT_ROUNDS` below 10 or
`EXPOSE_RESET_TOKEN=true`. `backend/.env` is git-ignored; `backend/.env.example` documents every value.
Frontend: `frontend/.env` (`API_URL` for the dev proxy, optional `VITE_STORE_*` shop details).
Docker: the root `.env` (see root `.env.example`).

---

## 9. Running it

| Way | Commands |
| --- | --- |
| Local | `cd backend && cp .env.example .env` (fill section 1), `npm install`, `npm run seed`, `npm run dev`; then `cd frontend && npm install && npm run dev` → <http://localhost:5173> |
| Docker | root `.env` with `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`; `docker compose up --build -d`; `docker compose exec api node scripts/seed.js` → <http://localhost:8080> |
| Tests | `cd backend && npm test` (no database needed) |
| Docs | `cd backend && npm run docs` |

Hosting: any Node host + MongoDB Atlas. Set `NODE_ENV=production`, `CORS_ORIGIN`, `TRUST_PROXY=1`, live
Razorpay keys and the webhook. nginx in `frontend/nginx.conf` serves the app, proxies `/api` and `/uploads`,
falls back to `index.html` for deep links and sends a CSP that allows Razorpay.

---

## 10. Tests

Jest + Supertest against an in-memory MongoDB **replica set**, so the transaction code really runs.
Suites: auth, session (refresh tokens), account, users, temp passwords, categories, products, orders,
payment, Razorpay (mocked API), cart, clients, dashboard, notifications, audit, mail, indexes, platform
(health, rate limits, request ids), unit. All pass (150 tests). External services are never called.

---

## 11. Conventions

- Thin controllers, rules in services, validation in `validators/<area>.js`, routes in `routes/<area>.routes.js`, one error handler.
- Throw `AppError(message, status)`; never send errors by hand. Send success with `ok`, `created`, `noContent` (`utils/response.js`).
- Frontend shared pieces: `utils/format.js` (money, day, dateTime, plural), `styles/classes.js` (table, card, filter classes),
  `app/thunk.js` (Redux thunk error wrapper), `components/` (reusable UI). Add new shared code there, not inside a page.
- No comments in source code (project rule); names explain the code, the README and this file explain the design.
- Money in rupees in the database, paise only when talking to Razorpay.
- Dates for reports use India time (`Asia/Kolkata`).
- Frontend imports use `@/` for `src/` (no `../../`).
- Every new route: add validation, tests, and entries in `scripts/postman.js` and `scripts/openapi.js`.

---

## 12. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| API will not start: "Missing env vars" | fill `MONGO_URI` and `JWT_SECRET` in `backend/.env` |
| Pages stuck loading, 429 "Too many requests" | rate limit; signed-in users get 3000 / 15 min, wait or restart the dev server |
| Everything ~300 ms | normal for a remote Atlas cluster (one round trip); use local MongoDB or a nearer region |
| "Pay online" missing at checkout | Razorpay keys empty in `backend/.env` |
| Changed `.env` but nothing changed | restart `npm run dev` (it watches code, not `.env`) |
| 401 on every request after a password change | expected: sessions end; log in again |
| Docker: "Cannot connect to the Docker daemon" | start or restart Docker Desktop |
