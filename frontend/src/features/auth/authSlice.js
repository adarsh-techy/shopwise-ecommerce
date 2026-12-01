import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, cacheUser, getCachedUser, getToken, setToken } from '@/api/client';

const fail = (e, { rejectWithValue }) => rejectWithValue(e.message);

export const bootstrapAuth = createAsyncThunk('auth/bootstrap', async () => {
  if (!getToken()) return null;
  try {
    const user = (await api.get('/users/me')).data;
    cacheUser(user);
    return user;
  } catch {
    setToken(null);
    return null;
  }
});

export const login = createAsyncThunk('auth/login', async ({ email, password }, thunk) => {
  try {
    const r = await api.post('/auth/login', { email, password });
    setToken(r.data.token);
    cacheUser(r.data.user);
    return r.data.user;
  } catch (e) {
    return fail(e, thunk);
  }
});

export const register = createAsyncThunk('auth/register', async (form, thunk) => {
  try {
    const r = await api.post('/auth/register', form);
    setToken(r.data.token);
    cacheUser(r.data.user);
    return r.data.user;
  } catch (e) {
    return fail(e, thunk);
  }
});

export const forgotPassword = createAsyncThunk('auth/forgot', async (email, thunk) => {
  try {
    const r = await api.post('/auth/forgot-password', { email });
    return r.data || null;
  } catch (e) {
    return fail(e, thunk);
  }
});

export const resetPassword = createAsyncThunk('auth/reset', async (body, thunk) => {
  try {
    return (await api.post('/auth/reset-password', body)).message;
  } catch (e) {
    return fail(e, thunk);
  }
});

export const updateProfile = createAsyncThunk('auth/updateProfile', async (body, thunk) => {
  try {
    const r = await api.patch('/users/me', body);
    if (r.token) setToken(r.token);
    cacheUser(r.data);
    return r.data;
  } catch (e) {
    return fail(e, thunk);
  }
});

const slice = createSlice({
  name: 'auth',
  initialState: (() => {
    const cached = getCachedUser();
    return { user: cached, loading: !!getToken() && !cached };
  })(),
  reducers: {
    logout(state) {
      setToken(null);
      state.user = null;
    },
  },
  extraReducers: (b) => {
    b.addCase(bootstrapAuth.fulfilled, (s, a) => {
      s.user = a.payload;
      s.loading = false;
    });
    b.addCase(login.fulfilled, (s, a) => {
      s.user = a.payload;
    });
    b.addCase(register.fulfilled, (s, a) => {
      s.user = a.payload;
    });
    b.addCase(updateProfile.fulfilled, (s, a) => {
      s.user = a.payload;
    });
  },
});

export const { logout } = slice.actions;
export const selectUser = (s) => s.auth.user;
export const selectAuthLoading = (s) => s.auth.loading;
export default slice.reducer;
