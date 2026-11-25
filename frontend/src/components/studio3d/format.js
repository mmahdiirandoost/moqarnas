/** Text helpers for the 3D designers — kept free of three.js so light pages can import them. */

export const money = (n, step = 100) => '$' + (Math.round(n / step) * step).toLocaleString('en-US');
export const slug = (s, fallback = 'design') =>
  (s || fallback).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback;

/** first human-readable message out of a DRF error response */
export function firstError(err) {
  const d = err && err.response && err.response.data;
  if (!d) return 'Could not reach the server.';
  if (typeof d === 'string') return d;
  const [field, val] = Object.entries(d)[0] || [];
  const msg = Array.isArray(val) ? val[0] : (typeof val === 'object' ? JSON.stringify(val) : val);
  return field && field !== 'detail' && field !== 'non_field_errors' && field !== 'error' ? `${field}: ${msg}` : String(msg || 'Could not save.');
}
