import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';
import { LOW_STOCK_LIMIT } from '../../common/constants';

export const fetchDashboard = createAsyncThunk('dashboard/fetch', async (_, { rejectWithValue }) => {
  try {
    const safe = (call, fallback) => call.catch(() => fallback);
    const empty = { data: [], meta: { total: 0 } };
    const [users, products, orders, pending, recent, all] = await Promise.all([
      safe(api.get('/users', { limit: 1 }), empty),
      api.get('/products', { limit: 1 }),
      safe(api.get('/orders', { limit: 1 }), empty),
      safe(api.get('/orders', { limit: 1, status: 'pending' }), empty),
      safe(api.get('/orders', { limit: 6 }), empty),
      api.get('/products', { limit: 100, sort: 'name_asc' }),
    ]);
    return {
      stats: {
        users: users.meta.total,
        products: products.meta.total,
        orders: orders.meta.total,
        pending: pending.meta.total,
        low: all.data.filter((p) => p.stock <= LOW_STOCK_LIMIT),
      },
      recent: recent.data,
    };
  } catch (e) {
    return rejectWithValue(e.message);
  }
});

const slice = createSlice({
  name: 'dashboard',
  initialState: { stats: null, recent: [] },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchDashboard.fulfilled, (s, a) => {
      s.stats = a.payload.stats;
      s.recent = a.payload.recent;
    });
  },
});

export default slice.reducer;
