const API = '/api';

export function getToken() { return localStorage.getItem('a360_token'); }
export function setSession(token, user) {
  localStorage.setItem('a360_token', token);
  localStorage.setItem('a360_user', JSON.stringify(user));
}
export function getStoredUser() {
  try { return JSON.parse(localStorage.getItem('a360_user')); } catch { return null; }
}
export function clearSession() {
  localStorage.removeItem('a360_token');
  localStorage.removeItem('a360_user');
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON (e.g. CSV handled separately) */ }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function downloadCsv(from, to) {
  const res = await fetch(`${API}/admin/reports/access.csv?from=${from}&to=${to}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Could not download the report.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'access-report.csv'; a.click();
  URL.revokeObjectURL(url);
}

export const SVCE_QUERY = 'Sri Venkateswara College of Engineering, Sriperumbudur, Tamil Nadu';
export const MAP_EMBED = `https://maps.google.com/maps?q=${encodeURIComponent(SVCE_QUERY)}&z=15&output=embed`;
export const MAP_OPEN = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SVCE_QUERY)}`;
export const MAP_DIRECTIONS = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(SVCE_QUERY)}`;
