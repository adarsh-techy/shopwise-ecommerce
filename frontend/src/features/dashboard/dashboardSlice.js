import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';
import { logout } from '../auth/authSlice';

export const fetchDashboard = createAsyncThunk('dashboard/fetch', async (range, { rejectWithValue }) => {
  try {
    return (await api.get('/dashboard', range)).data;
  } catch (e) {
    return rejectWithValue(e.message);
  }
});

const initialState = { data: null, loading: false, error: '', updatedAt: null, requestId: null };

const slice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchDashboard.pending, (s, a) => {
      s.loading = true;
      s.error = '';
      s.requestId = a.meta.requestId;
    });
    b.addCase(fetchDashboard.fulfilled, (s, a) => {
      if (a.meta.requestId !== s.requestId) return;
      s.data = a.payload;
      s.loading = false;
      s.updatedAt = Date.now();
    });
    b.addCase(fetchDashboard.rejected, (s, a) => {
      if (a.meta.requestId !== s.requestId) return;
      s.loading = false;
      s.error = a.payload || 'Could not load the dashboard';
    });
    b.addCase(logout, () => initialState);
  },
});

export default slice.reducer;
