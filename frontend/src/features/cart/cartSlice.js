import { createSlice } from '@reduxjs/toolkit';

const KEY = 'shop_cart';

export function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export const saveCart = (items) => localStorage.setItem(KEY, JSON.stringify(items));

const slice = createSlice({
  name: 'cart',
  initialState: { items: loadCart() },
  reducers: {
    addItem(state, { payload: { product, qty = 1 } }) {
      const found = state.items.find((i) => i._id === product._id);
      if (found) {
        found.qty = Math.min(found.qty + qty, product.stock);
        return;
      }
      state.items.push({
        _id: product._id,
        name: product.name,
        sku: product.sku,
        category: product.category?.name || '',
        price: product.salePrice ?? product.price,
        stock: product.stock,
        qty: Math.min(qty, product.stock),
      });
    },
    setQty(state, { payload: { id, qty } }) {
      const item = state.items.find((i) => i._id === id);
      if (item) item.qty = Math.max(1, Math.min(qty, item.stock));
    },
    removeItem(state, { payload }) {
      state.items = state.items.filter((i) => i._id !== payload);
    },
    clearCart(state) {
      state.items = [];
    },
  },
});

export const { addItem, setQty, removeItem, clearCart } = slice.actions;
export const selectCartItems = (s) => s.cart.items;
export const selectCartCount = (s) => s.cart.items.reduce((n, i) => n + i.qty, 0);
export const selectCartSubtotal = (s) => s.cart.items.reduce((n, i) => n + i.qty * i.price, 0);
export default slice.reducer;
