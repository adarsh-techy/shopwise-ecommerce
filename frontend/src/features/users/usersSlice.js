import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';

const wrap = (fn) => async (arg, thunk) => {
  try {
    return await fn(arg);
  } catch (e) {
    return thunk.rejectWithValue(e.message);
  }
};

export const fetchUsers = createAsyncThunk('users/fetch', wrap(async (params) => {
  const r = await api.get('/users', params);
  return { items: r.data, meta: r.meta };
}));

export const setUserActive = createAsyncThunk('users/setActive', wrap(async ({ id, isActive }) => (
  (await api.patch(`/users/${id}/status`, { isActive })).data
)));

export const createUser = createAsyncThunk('users/create', wrap(async (body) => (await api.post('/users', body)).data));

export const setUserRole = createAsyncThunk('users/setRole', wrap(async ({ id, role }) => (
  (await api.patch(`/users/${id}/role`, { role })).data
)));

export const fetchRoles = createAsyncThunk('users/fetchRoles', wrap(async () => (await api.get('/roles')).data));
export const fetchPermissions = createAsyncThunk('users/fetchPermissions', wrap(async () => (await api.get('/permissions')).data));

export const saveRole = createAsyncThunk('users/saveRole', wrap(async ({ name, body, isNew }) => (
  isNew ? api.post('/roles', body) : api.put(`/roles/${name}`, body)
)));

export const deleteRole = createAsyncThunk('users/deleteRole', wrap((name) => api.del(`/roles/${name}`)));

export const fetchCarts = createAsyncThunk('users/fetchCarts', wrap(async (params) => {
  const r = await api.get('/carts', params);
  return { items: r.data, meta: r.meta };
}));

const slice = createSlice({
  name: 'users',
  initialState: { items: [], meta: null, loaded: false, error: '', roles: [], permissions: [], carts: { items: [], meta: null, loaded: false, error: '' } },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchUsers.fulfilled, (s, a) => {
      s.items = a.payload.items;
      s.meta = a.payload.meta;
      s.loaded = true;
      s.error = '';
    });
    b.addCase(fetchUsers.rejected, (s, a) => {
      s.error = a.payload || a.error.message;
      s.loaded = true;
    });
    b.addCase(fetchRoles.fulfilled, (s, a) => {
      s.roles = a.payload;
    });
    b.addCase(fetchPermissions.fulfilled, (s, a) => {
      s.permissions = a.payload;
    });
    b.addCase(fetchCarts.fulfilled, (s, a) => {
      s.carts = { items: a.payload.items, meta: a.payload.meta, loaded: true, error: '' };
    });
    b.addCase(fetchCarts.rejected, (s, a) => {
      s.carts = { ...s.carts, loaded: true, error: a.payload || a.error.message };
    });
  },
});

export default slice.reducer;
