import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';

const wrap = (fn) => async (arg, thunk) => {
  try {
    return await fn(arg);
  } catch (e) {
    return thunk.rejectWithValue(e.message);
  }
};

export const fetchProducts = createAsyncThunk('products/fetchList', wrap(async (params) => {
  const r = await api.get('/products', params);
  return { items: r.data, meta: r.meta };
}));

export const fetchRow = createAsyncThunk('products/fetchRow', wrap(async ({ key, params }) => {
  const r = await api.get('/products', params);
  return { key, items: r.data };
}), {
  condition: ({ key }, { getState }) => getState().products.rows[key]?.status !== 'loading',
});

export const fetchRelated = createAsyncThunk('products/fetchRelated', wrap(async ({ id, category }) => {
  const rel = await api.get('/products', { category, limit: 5 });
  return { id, related: rel.data.filter((p) => p._id !== id).slice(0, 4) };
}));

export const fetchProduct = createAsyncThunk('products/fetchOne', async (id, thunk) => {
  try {
    const product = (await api.get(`/products/${id}`)).data;
    if (product.category?._id) thunk.dispatch(fetchRelated({ id, category: product.category._id }));
    return { product };
  } catch (e) {
    return thunk.rejectWithValue(e.message);
  }
});

export const saveProduct = createAsyncThunk('products/save', wrap(async ({ id, body }) => (
  id ? api.put(`/products/${id}`, body) : api.post('/products', body)
)));

export const deleteProduct = createAsyncThunk('products/delete', wrap((id) => api.del(`/products/${id}`)));

const slice = createSlice({
  name: 'products',
  initialState: { items: [], meta: null, listStatus: 'idle', listError: '', current: null, related: [], currentError: '', rows: {} },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchProducts.pending, (s) => {
      s.listStatus = 'loading';
      s.listError = '';
    });
    b.addCase(fetchProducts.fulfilled, (s, a) => {
      s.listStatus = 'ready';
      s.items = a.payload.items;
      s.meta = a.payload.meta;
    });
    b.addCase(fetchProducts.rejected, (s, a) => {
      s.listStatus = 'error';
      s.listError = a.payload || a.error.message;
    });
    b.addCase(fetchRow.pending, (s, a) => {
      const row = s.rows[a.meta.arg.key];
      s.rows[a.meta.arg.key] = { status: 'loading', items: row?.items || [] };
    });
    b.addCase(fetchRow.fulfilled, (s, a) => {
      s.rows[a.payload.key] = { status: 'ready', items: a.payload.items };
    });
    b.addCase(fetchRow.rejected, (s, a) => {
      s.rows[a.meta.arg.key] = { status: 'ready', items: [] };
    });
    b.addCase(fetchProduct.pending, (s) => {
      s.current = null;
      s.related = [];
      s.currentError = '';
    });
    b.addCase(fetchProduct.fulfilled, (s, a) => {
      s.current = a.payload.product;
    });
    b.addCase(fetchRelated.fulfilled, (s, a) => {
      if (s.current?._id === a.payload.id) s.related = a.payload.related;
    });
    b.addCase(fetchProduct.rejected, (s, a) => {
      s.currentError = a.payload || a.error.message;
    });
  },
});

export default slice.reducer;
