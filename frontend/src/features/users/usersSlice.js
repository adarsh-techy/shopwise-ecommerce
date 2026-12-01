import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '@/api/client';
import { wrap } from '@/app/thunk';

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

const slice = createSlice({
  name: 'users',
  initialState: { items: [], meta: null, loaded: false, error: '' },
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
  },
});

export default slice.reducer;
