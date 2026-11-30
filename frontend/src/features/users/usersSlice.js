import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';

export const fetchUsers = createAsyncThunk('users/fetch', async (params, { rejectWithValue }) => {
  try {
    const r = await api.get('/users', params);
    return { items: r.data, meta: r.meta };
  } catch (e) {
    return rejectWithValue(e.message);
  }
});

export const setUserActive = createAsyncThunk('users/setActive', async ({ id, isActive }, { rejectWithValue }) => {
  try {
    return (await api.patch(`/users/${id}/status`, { isActive })).data;
  } catch (e) {
    return rejectWithValue(e.message);
  }
});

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
