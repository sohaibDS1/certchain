const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '') + '/api';

export async function api(path, { body, method, raw } = {}) {
  const headers = {};
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  let res;
  try { res = await fetch(BASE + path, { method: method || (body ? 'POST' : 'GET'), headers, body }); }
  catch { throw new Error('Cannot reach the server. A free server can take a minute to wake up, so try again.'); }
  if (res.ok) return raw ? res.blob() : res.json();
  const data = await res.json().catch(() => ({}));
  throw new Error(data.error || 'Request failed');
}
