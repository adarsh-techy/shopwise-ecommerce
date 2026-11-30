# Shopwise frontend

React 18, Vite, React Router, Redux Toolkit, plain CSS. No UI library.

```bash
npm install
npm run dev       # dev server on :5173, /api is proxied to http://localhost:3000
npm run build     # static build in dist/
```

Set `API_URL` to proxy to a different backend. For a production build, serve `dist/` behind
the same host as the API (or add the API base URL in `src/api.js`).

```
src/
  app/            store and typed hooks
  features/       one folder per slice: auth, cart, products, categories, orders, users, dashboard
  common/
    api/          fetch client and token storage
    components/   shared UI (badges, modal, pager, category tree, product tile)
    constants.js  order statuses, sort options, page sizes
    utils/        formatters
    styles/       main.css
  layouts/        storefront and admin shells
  pages/          customer pages
  admin/          admin pages
```
