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

export const fetchAllOrders = createAsyncThunk('orders/fetchAll', wrap(async (params) => {
  const r = await api.get('/orders', params);
  return { items: r.data, meta: r.meta };
}));

export const placeOrder = createAsyncThunk('orders/place', wrap(async (body) => (await api.post('/orders', body)).data));
export const fetchOrder = createAsyncThunk('orders/fetchOne', wrap(async (id) => (await api.get(`/orders/${id}`)).data));
export const cancelOrder = createAsyncThunk('orders/cancel', wrap(async (id) => (await api.patch(`/orders/${id}/cancel`)).data));
export const updateOrderStatus = createAsyncThunk('orders/updateStatus', wrap(async ({ id, status }) => (
  (await api.patch(`/orders/${id}/status`, { status })).data
)));

const blank = { items: [], meta: null, loaded: false, error: '' };

const slice = createSlice({
  name: 'orders',
  initialState: { mine: { ...blank }, all: { ...blank } },
  reducers: {},
  extraReducers: (b) => {
    for (const [thunk, key] of [[fetchMyOrders, 'mine'], [fetchAllOrders, 'all']]) {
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
