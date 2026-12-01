# Shopwise frontend

React 18, Vite, React Router, Redux Toolkit, Tailwind CSS 4.

```bash
npm install
npm run dev       # dev server on :5173, /api is proxied to http://localhost:3000
npm run build     # static build in dist/
```

Set `API_URL` to proxy to a different backend. In production, serve `dist/` behind the same host as the
API (see `nginx.conf`).

Imports use `@/` for `src/`, for example `import { getToken } from '@/api/client'`.

```
src/
  App.jsx         routes
  main.jsx        entry
  app/            Redux store, hooks, thunk helper
  features/       one Redux slice per area: auth, cart, products, categories, orders, users, dashboard, notifications
  api/            fetch client, tokens, automatic refresh
  lib/            razorpay.js (online payment)
  components/
    ui/           shared UI: buttons, inputs, modal, toast, logo, password fields, image cropper
    catalog/      product card/row, category tree
    cart/         cart sync
    orders/       order status, checkout steps, pay now
    admin/        notification bell, date range picker, stat card
  layouts/        StoreLayout, AdminLayout
  pages/
    store/        shop, product, cart, checkout, orders, profile
    auth/         login, register, forgot/reset/set password
    admin/        admin panel pages
    NotFound.jsx
  constants/      order statuses, payment methods, states, sort options
  utils/          formatters (money, dates, plural), access rules, class names
  styles/         main.css, classes.js (shared Tailwind class sets)
```
