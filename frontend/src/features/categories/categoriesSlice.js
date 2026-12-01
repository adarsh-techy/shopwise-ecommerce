import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../common/api/client';

const wrap = (fn) => async (arg, thunk) => {
  try {
    return await fn(arg);
  } catch (e) {
    return thunk.rejectWithValue(e.message);
  }
};

export const fetchCategoryTree = createAsyncThunk('categories/fetchTree', wrap(async () => (await api.get('/categories/tree')).data), {
  condition: (_, { getState }) => !getState().categories.loading,
});

export const saveCategory = createAsyncThunk('categories/save', wrap(async ({ id, body }, ) => (
  id ? api.put(`/categories/${id}`, body) : api.post('/categories', body)
)));

export const deleteCategory = createAsyncThunk('categories/delete', wrap((id) => api.del(`/categories/${id}`)));

const slice = createSlice({
  name: 'categories',
  initialState: { tree: null, error: '', loading: false },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchCategoryTree.pending, (s) => {
      s.loading = true;
    });
    b.addCase(fetchCategoryTree.fulfilled, (s, a) => {
      s.tree = a.payload;
      s.error = '';
      s.loading = false;
    });
    b.addCase(fetchCategoryTree.rejected, (s, a) => {
      s.error = a.payload || a.error.message;
      s.loading = false;
    });
  },
});

export default slice.reducer;
