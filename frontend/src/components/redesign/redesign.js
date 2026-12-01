/** Options and small pure helpers for the "Redesign my room" page (kept in sync with redesign_service.py). */

export const ROOM_TYPES = [
  { value: 'living_room', label: 'Living room', emoji: '🛋️' },
  { value: 'bedroom', label: 'Bedroom', emoji: '🛏️' },
  { value: 'kitchen', label: 'Kitchen', emoji: '🍳' },
  { value: 'bathroom', label: 'Bathroom', emoji: '🛁' },
  { value: 'dining_room', label: 'Dining room', emoji: '🍽️' },
  { value: 'home_office', label: 'Home office', emoji: '💻' },
  { value: 'basement', label: 'Basement', emoji: '🏚️' },
];

// swatches give each style card a recognisable look without needing stock photos
export const STYLES = [
  { value: 'Modern', blurb: 'Clean lines, neutral tones', swatch: ['#f5f5f4', '#a8a29e', '#1c1917'] },
  { value: 'Scandinavian', blurb: 'Light wood, white, cosy', swatch: ['#faf7f2', '#d6c7a8', '#6b7f6a'] },
  { value: 'Japandi', blurb: 'Calm, natural, minimal', swatch: ['#efe9df', '#b59f84', '#3f3a34'] },
  { value: 'Mid-Century Modern', blurb: 'Walnut, mustard, teal', swatch: ['#f1e4c8', '#c98b2b', '#2f6f73'] },
  { value: 'Industrial', blurb: 'Brick, metal, concrete', swatch: ['#d4d0cb', '#8c5a3c', '#2b2b2b'] },
  { value: 'Farmhouse', blurb: 'Shiplap, rustic warmth', swatch: ['#fbf8f1', '#c2a27a', '#4b5a47'] },
  { value: 'Coastal', blurb: 'Breezy blues and sand', swatch: ['#f7f4ec', '#9cc3d5', '#2e5c7a'] },
  { value: 'Bohemian', blurb: 'Layered, plants, pattern', swatch: ['#f3e3cf', '#c26a3d', '#5f7a3c'] },
  { value: 'Traditional', blurb: 'Classic, rich, symmetric', swatch: ['#efe6d8', '#8a5a44', '#2c3e57'] },
  { value: 'Transitional', blurb: 'Classic meets modern', swatch: ['#f2efe9', '#b9b0a2', '#4a4f57'] },
  { value: 'Mediterranean', blurb: 'Terracotta, plaster, sun', swatch: ['#f6ecdc', '#c56b3f', '#3c6e8f'] },
  { value: 'Art Deco', blurb: 'Bold, brass, geometric', swatch: ['#1f2a37', '#c9a227', '#2f5d50'] },
];

export const MAX_STYLES = 3;

/** select / unselect a style, never more than MAX_STYLES */
export function toggleStyle(selected, style) {
  if (selected.includes(style)) return selected.filter((s) => s !== style);
  if (selected.length >= MAX_STYLES) return selected;
  return [...selected, style];
}

export const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');

export const priceRange = (lo, hi) => (lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`);

/** sanitized SVG string from the server -> <img> src (an <img> never runs scripts) */
export const svgSrc = (svg) => (svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : '');

/** best message for a failed request */
export function errorMessage(err) {
  const d = err?.response?.data;
  if (d?.error) return d.error;
  if (d && typeof d === 'object') {
    const first = Object.values(d)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
  }
  if (err?.code === 'ECONNABORTED') return 'The AI took too long. Try fewer styles.';
  return 'Something went wrong. Please try again.';
}
