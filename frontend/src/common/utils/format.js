export const money = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const dateTime = (d) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const shortId = (id) => `#${id.slice(-8).toUpperCase()}`;

// thunks reject with a plain string, other errors are Error objects
export const errMsg = (e) => (typeof e === 'string' ? e : e?.message || 'Something went wrong');
