import * as THREE from 'three';
import { drawPattern, hashString } from './patterns';

const cache = new Map();
const swatches = new Map();

const hasCanvas = () =>
  typeof document !== 'undefined' &&
  !(typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')); // jsdom has no 2D canvas

function tile(def, tint, px) {
  const canvas = document.createElement('canvas');
  canvas.width = px; canvas.height = px;
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return null;
  drawPattern(def.gen, ctx, px, px, tint || def.base, def.opts || {}, hashString(def.id));
  return canvas;
}

/**
 * Repeating, tinted texture for a material (cached). Returns null where there is
 * no canvas (tests) or the material is plain glass — callers fall back to a flat colour.
 */
export function getTexture(def, tint) {
  if (!def || !def.gen || !hasCanvas()) return null;
  const key = `${def.id}|${tint || ''}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = tile(def, tint, def.px || 256);
  if (!canvas) { cache.set(key, null); return null; }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / def.size[0], 1 / def.size[1]); // UVs are metres; one tile = def.size metres
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

/** small preview image (data URL) of a material for the picker; null when there is no canvas */
export function swatchDataUrl(def, tint, px = 72) {
  if (!def || !hasCanvas()) return null;
  const key = `${def.id}|${tint || ''}|${px}`;
  if (swatches.has(key)) return swatches.get(key);
  let url = null;
  if (def.gen) {
    const t = tile(def, tint, 192);
    if (t) {
      const c = document.createElement('canvas');
      c.width = px; c.height = px;
      c.getContext('2d').drawImage(t, 0, 0, px, px);
      url = c.toDataURL('image/png');
    }
  } else {
    const c = document.createElement('canvas');
    c.width = px; c.height = px;
    const ctx = c.getContext && c.getContext('2d');
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, px, px);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, def.base); g.addColorStop(1, def.base);
      ctx.fillStyle = g; ctx.fillRect(0, 0, px, px);
      url = c.toDataURL('image/png');
    }
  }
  swatches.set(key, url);
  return url;
}
