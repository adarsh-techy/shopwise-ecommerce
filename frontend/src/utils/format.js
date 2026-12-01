export const money = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const dateTime = (d) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const shortId = (id) => `#${id.slice(-8).toUpperCase()}`;

export const errMsg = (e) => (typeof e === 'string' ? e : e?.message || 'Something went wrong');

export const isNotFound = (e) =>
  e?.status === 404 || (e?.status === 400 && /^id:/i.test(e.message || '')) || /not found|^id:/i.test(typeof e === 'string' ? e : '');

export function timeAgo(date) {
  const secs = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000));
  if (secs < 60) return 'just now';
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return day(date);
}
