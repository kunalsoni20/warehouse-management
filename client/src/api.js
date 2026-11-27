// One small helper for every call to the backend.
// It adds the login token, turns the body into JSON and throws a readable error on failure.
// A slash at the end of the address is removed, so "https://api.example.com/" also works.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Check that the backend is running.');
  }
  const data = await res.json().catch(() => ({}));

  // Token expired or invalid: forget it and go back to the login page.
  if (res.status === 401 && token) {
    localStorage.removeItem('token');
    if (window.location.pathname !== '/login') window.location.href = '/login';
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

// Build a query string, skipping empty values: qs({ page: 1, search: '' }) -> "?page=1"
export function qs(params) {
  const clean = Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false);
  return clean.length ? `?${new URLSearchParams(clean)}` : '';
}

export const money = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

export const dateTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
