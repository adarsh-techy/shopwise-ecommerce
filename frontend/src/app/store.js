import { configureStore } from '@reduxjs/toolkit';
import auth from '../features/auth/authSlice';
import cart, { saveCart } from '../features/cart/cartSlice';
import products from '../features/products/productsSlice';
import categories from '../features/categories/categoriesSlice';
import orders from '../features/orders/ordersSlice';
import users from '../features/users/usersSlice';
import dashboard from '../features/dashboard/dashboardSlice';

export const store = configureStore({
  reducer: { auth, cart, products, categories, orders, users, dashboard },
});

// keep the cart in localStorage
let lastItems = store.getState().cart.items;
store.subscribe(() => {
  const items = store.getState().cart.items;
  if (items !== lastItems) {
    lastItems = items;
    saveCart(items);
  }
});
