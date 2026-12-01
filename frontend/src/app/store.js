import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { api, SESSION_EXPIRED } from '../common/api/client';
import auth, { logout } from '../features/auth/authSlice';
import cart, { saveCart } from '../features/cart/cartSlice';
import products from '../features/products/productsSlice';
import categories from '../features/categories/categoriesSlice';
import orders from '../features/orders/ordersSlice';
import users from '../features/users/usersSlice';
import dashboard from '../features/dashboard/dashboardSlice';
import notifications from '../features/notifications/notificationsSlice';

const sessions = createListenerMiddleware();
sessions.startListening({
  actionCreator: logout,
  effect: (action) => {
    if (!action.payload?.expired) api.post('/auth/logout').catch(() => {});
  },
});

export const store = configureStore({
  reducer: { auth, cart, products, categories, orders, users, dashboard, notifications },
  middleware: (getDefault) => getDefault().prepend(sessions.middleware),
});

window.addEventListener(SESSION_EXPIRED, () => {
  if (store.getState().auth.user) store.dispatch(logout({ expired: true }));
});

let lastItems = store.getState().cart.items;
store.subscribe(() => {
  const items = store.getState().cart.items;
  if (items !== lastItems) {
    lastItems = items;
    saveCart(items);
  }
});
