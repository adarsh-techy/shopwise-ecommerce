import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';

const wrap = (fn) => async (arg, thunk) => {
  try {
    return await fn(arg);
  } catch (e) {
    return thunk.rejectWithValue(e.message);
  }
};

export const fetchMyOrders = createAsyncThunk('orders/fetchMine', wrap(async (params) => {
  const r = await api.get('/orders', params);
  return { items: r.data, meta: r.meta };
}));

export const fetchAllOrders = createAsyncThunk('orders/fetchAll', wrap(async ({ append, ...params }) => {
  const r = await api.get('/orders', params);
  return { items: r.data, meta: r.meta };
}));

export const placeOrder = createAsyncThunk('orders/place', wrap(async (body) => {
  const r = await api.post('/orders', body);
  return r.checkout ? { ...r.data, checkout: r.checkout } : r.data;
}));
export const fetchOrder = createAsyncThunk('orders/fetchOne', wrap(async (id) => (await api.get(`/orders/${id}`)).data));
export const cancelOrder = createAsyncThunk('orders/cancel', wrap(async (id) => (await api.patch(`/orders/${id}/cancel`)).data));
export const updateOrderStatus = createAsyncThunk('orders/updateStatus', wrap(async ({ id, status }) => (
  (await api.patch(`/orders/${id}/status`, { status })).data
)));

const blank = { items: [], meta: null, loaded: false, loading: false, loadingMore: false, error: '', requestId: null };

const slice = createSlice({
  name: 'orders',
  initialState: { mine: { ...blank }, all: { ...blank } },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchAllOrders.pending, (s, a) => {
      s.all.requestId = a.meta.requestId;
      s.all.error = '';
      if (a.meta.arg?.append) s.all.loadingMore = true;
      else s.all.loading = true;
    });
    b.addCase(fetchAllOrders.fulfilled, (s, a) => {
      if (a.meta.requestId !== s.all.requestId) return;
      const { items, meta } = a.payload;
      if (a.meta.arg?.append) {
        const seen = new Set(s.all.items.map((o) => o._id));
        s.all.items.push(...items.filter((o) => !seen.has(o._id)));
      } else {
        s.all.items = items;
      }
      s.all.meta = meta;
      s.all.loaded = true;
      s.all.loading = false;
      s.all.loadingMore = false;
    });
    b.addCase(fetchAllOrders.rejected, (s, a) => {
      if (a.meta.requestId !== s.all.requestId) return;
      s.all.error = a.payload || a.error.message;
      s.all.loaded = true;
      s.all.loading = false;
      s.all.loadingMore = false;
    });
    b.addCase(updateOrderStatus.fulfilled, (s, a) => {
      const i = s.all.items.findIndex((o) => o._id === a.payload._id);
      if (i !== -1) s.all.items[i] = { ...a.payload, user: s.all.items[i].user };
    });
    for (const [thunk, key] of [[fetchMyOrders, 'mine']]) {
      b.addCase(thunk.pending, (s) => {
        s[key].error = '';
      });
      b.addCase(thunk.fulfilled, (s, a) => {
        s[key] = { items: a.payload.items, meta: a.payload.meta, loaded: true, error: '' };
      });
      b.addCase(thunk.rejected, (s, a) => {
        s[key].error = a.payload || a.error.message;
        s[key].loaded = true;
      });
    }
  },
});

export default slice.reducer;
