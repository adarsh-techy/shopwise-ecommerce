export const wrap = (fn) => async (arg, thunk) => {
  try {
    return await fn(arg);
  } catch (e) {
    return thunk.rejectWithValue(e.message);
  }
};
