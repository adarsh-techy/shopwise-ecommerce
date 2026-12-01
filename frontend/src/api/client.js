const TOKEN_KEY = 'shop_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
const USER_KEY = 'shop_user';

export const setToken = (t) => {
  if (t) return localStorage.setItem(TOKEN_KEY, t);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export const cacheUser = (u) => (u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY));

export function getCachedUser() {
  if (!getToken()) return null;
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null;
  } catch {
    return null;
  }
}

export const SESSION_EXPIRED = 'auth:expired';

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

let refreshing = null;

export function refreshSession() {
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.data?.token) throw new ApiError(json.message || 'Your session has ended', res.status);
        setToken(json.data.token);
        return json.data;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function send(path, init) {
  const attempt = () => {
    const token = getToken();
    const headers = { ...init.headers, ...(token && { Authorization: `Bearer ${token}` }) };
    return fetch(`/api${path}`, { ...init, headers, credentials: 'same-origin' });
  };

  const used = getToken();
  let res = await attempt();
  if (res.status === 401 && used && !path.startsWith('/auth/')) {
    if (getToken() === used) {
      try {
        await refreshSession();
      } catch {
        await new Promise((r) => setTimeout(r, 1500));
        if (getToken() === used) {
          setToken(null);
          window.dispatchEvent(new Event(SESSION_EXPIRED));
          return res;
        }
      }
    }
    res = await attempt();
  }
  return res;
}

async function request(method, path, { body, query } = {}) {
  let url = path;
  if (query) {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const s = qs.toString();
    if (s) url += `?${s}`;
  }

  const res = await send(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return {};

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = json.errors && json.errors[0] ? `${json.errors[0].field}: ${json.errors[0].message}` : '';
    throw new ApiError(detail || json.message || 'Something went wrong', res.status, json.errors);
  }
  return json;
}

async function upload(path, formData) {
  const res = await send(path, { method: 'POST', body: formData });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.message || 'Upload failed', res.status, json.errors);
  return json;
}

export const api = {
  upload,
  get: (p, query) => request('GET', p, { query }),
  post: (p, body) => request('POST', p, { body }),
  put: (p, body) => request('PUT', p, { body }),
  patch: (p, body) => request('PATCH', p, { body }),
  del: (p) => request('DELETE', p),
};
