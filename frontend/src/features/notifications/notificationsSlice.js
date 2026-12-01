import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';
import { logout } from '../auth/authSlice';

const wrap = (fn) => async (arg, thunk) => {
  try {
    return await fn(arg);
  } catch (e) {
    return thunk.rejectWithValue(e.message);
  }
};

export const fetchRecentNotifications = createAsyncThunk('notifications/fetchRecent', wrap(() => api.get('/notifications', { limit: 8 })));
export const markNotificationRead = createAsyncThunk('notifications/markRead', wrap(async (id) => {
  await api.patch(`/notifications/${id}/read`);
  return id;
}));
export const markAllNotificationsRead = createAsyncThunk('notifications/markAllRead', wrap(() => api.patch('/notifications/read-all')));

const initialState = { recent: [], unread: 0, loaded: false };

const slice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchRecentNotifications.fulfilled, (s, a) => {
      s.recent = a.payload.data;
      s.unread = a.payload.meta.unread;
      s.loaded = true;
    });
    b.addCase(markNotificationRead.fulfilled, (s, a) => {
      const n = s.recent.find((x) => x._id === a.payload);
      if (n && !n.read) {
        n.read = true;
        s.unread = Math.max(0, s.unread - 1);
      }
    });
    b.addCase(markAllNotificationsRead.fulfilled, (s) => {
      s.recent.forEach((n) => { n.read = true; });
      s.unread = 0;
    });
    b.addCase(logout, () => initialState);
  },
});

export default slice.reducer;
