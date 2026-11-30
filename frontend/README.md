# Shopwise frontend

React 18 + Vite + React Router, plain CSS. No UI library, no state library.

```bash
npm install
npm run dev       # dev server on :5173, /api is proxied to http://localhost:3000
npm run build     # static build in dist/
```

Set `API_URL` to proxy to a different backend. For a production build, serve `dist/` behind
the same host as the API (or add the API base URL in `src/api.js`).

```
src/
  api.js          fetch wrapper, token storage, formatters
  auth.jsx        login state
  cart.jsx        cart state (localStorage)
  pages/          storefront pages
  admin/          admin panel pages
  components/     layout, category tree, shared UI bits
  styles.css
```
