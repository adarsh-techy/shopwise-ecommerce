import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';

const KEY = 'shop_cart';

export function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export const saveCart = (items) => localStorage.setItem(KEY, JSON.stringify(items));

export const loadServerCart = createAsyncThunk('cart/loadServer', async (_, { getState }) => {
  const r = await api.get('/cart');
  const merged = new Map(getState().cart.items.map((i) => [i._id, { ...i }]));
  for (const s of r.data.items) {
    const found = merged.get(s.product);
    if (found) {
      found.qty = Math.min(Math.max(found.qty, s.quantity), found.stock);
    } else {
      merged.set(s.product, { _id: s.product, name: s.name, sku: s.sku, image: s.image || '', category: '', price: s.unitPrice, stock: s.stock, qty: Math.min(s.quantity, s.stock) });
    }
  }
  return [...merged.values()].filter((i) => i.stock > 0);
});

export const pushCart = createAsyncThunk('cart/push', async (items) => {
  await api.put('/cart', { items: items.map((i) => ({ productId: i._id, quantity: i.qty })) });
});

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
        image: product.image || '',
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
  extraReducers: (b) => {
    b.addCase(loadServerCart.fulfilled, (s, a) => {
      s.items = a.payload;
    });
    b.addCase('auth/logout', (s) => {
      s.items = [];
    });
  },
});

export const { addItem, setQty, removeItem, clearCart } = slice.actions;
export const selectCartItems = (s) => s.cart.items;
export const selectCartCount = (s) => s.cart.items.reduce((n, i) => n + i.qty, 0);
export const selectCartSubtotal = (s) => s.cart.items.reduce((n, i) => n + i.qty * i.price, 0);
export default slice.reducer;
