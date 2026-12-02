/**
 * Procedural, seamlessly-tiling material patterns drawn on a 2D canvas.
 * Pure canvas code (no three.js) so it can be unit-tested and previewed anywhere.
 *
 *   drawPattern(name, ctx, w, h, baseColor, opts, seed)
 *
 * Every pattern wraps around: the left edge continues on the right edge and
 * the top edge on the bottom, so the texture can repeat across a wall.
 */

// ── deterministic randomness ──────────────────────────────────────────

export function mulberry32(a) {
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** stable pseudo-random number for a grid cell — same cell => same value (needed for seamless tiling) */
export function hash2(a, b, s = 0) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ── colour helpers ────────────────────────────────────────────────────

export const hexToRgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgbToHex = (c) =>
  '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** amt in -1..1: negative darkens, positive lightens */
export const shade = (hex, amt) =>
  rgbToHex(hexToRgb(hex).map((v) => (amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
export const jitter = (hex, rnd, amt) => shade(hex, (rnd - 0.5) * 2 * amt);
export const mix = (a, b, t) => {
  const x = hexToRgb(a); const y = hexToRgb(b);
  return rgbToHex(x.map((v, i) => v + (y[i] - v) * t));
};

const mod = (n, m) => ((n % m) + m) % m;

// ── drawing helpers ───────────────────────────────────────────────────

function fill(ctx, w, h, color) { ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); }

function speckle(ctx, w, h, count, rng, alpha = 0.06) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rng() < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    const s = rng() < 0.8 ? 1 : 2;
    ctx.fillRect(rng() * w, rng() * h, s, s);
  }
}

/** draws fn(dx,dy) at the 9 wrapped offsets so shapes crossing an edge reappear on the other side */
function wrapped(w, h, fn) {
  for (let dx = -w; dx <= w; dx += w) for (let dy = -h; dy <= h; dy += h) fn(dx, dy);
}

function blotches(ctx, w, h, count, rng, alpha, rMin, rMax) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w; const y = rng() * h;
    const r = rMin + rng() * (rMax - rMin);
    const rgb = rng() < 0.5 ? '255,255,255' : '0,0,0';
    wrapped(w, h, (dx, dy) => {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, `rgba(${rgb},${alpha})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    });
  }
}

function vGradRect(ctx, x, y, w, h, top, bottom) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function hGradRect(ctx, x, y, w, h, left, right) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, left); g.addColorStop(1, right);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

// ── patterns ──────────────────────────────────────────────────────────

const P = {};

P.flat = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  speckle(ctx, w, h, Math.round((w * h) / 140), rng, 0.04);
};

P.stucco = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  blotches(ctx, w, h, 14, rng, 0.05, w * 0.15, w * 0.4);
  speckle(ctx, w, h, Math.round((w * h) / 10), rng, 0.1);
};

P.concrete = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  blotches(ctx, w, h, 26, rng, 0.07, w * 0.08, w * 0.3);
  speckle(ctx, w, h, Math.round((w * h) / 28), rng, 0.08);
  ctx.fillStyle = 'rgba(0,0,0,0.10)'; // form-work joint
  ctx.fillRect(0, 0, w, 2);
  ctx.fillRect(0, h / 2, w, 2);
};

P.brick = (ctx, w, h, base, rng, o) => {
  const cols = o.cols || 2; const rows = o.rows || 8;
  const bw = w / cols; const bh = h / rows;
  const m = Math.max(2, Math.round(bh * 0.13));
  fill(ctx, w, h, o.mortar || '#cdc7ba');
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw / 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + off; const y = r * bh;
      ctx.fillStyle = jitter(base, hash2(r, mod(c, cols), 1), 0.12);
      ctx.fillRect(x + m / 2, y + m / 2, bw - m, bh - m);
      ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(x + m / 2, y + m / 2, bw - m, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(x + m / 2, y + bh - m / 2 - 2, bw - m, 2);
    }
  }
  speckle(ctx, w, h, Math.round((w * h) / 36), rng, 0.08);
};

const STONE_ROWS = [0.16, 0.12, 0.18, 0.14, 0.15, 0.13, 0.12];
const STONE_WIDTHS = [
  [0.35, 0.25, 0.4], [0.2, 0.45, 0.35], [0.4, 0.3, 0.3], [0.3, 0.3, 0.4],
  [0.25, 0.4, 0.35], [0.45, 0.2, 0.35], [0.3, 0.35, 0.35],
];
P.stone = (ctx, w, h, base, rng, o) => {
  const m = o.mt || 4; const varAmt = o.var || 0.14;
  fill(ctx, w, h, o.mortar || '#7f7b72');
  let y = 0;
  STONE_ROWS.forEach((fh, r) => {
    const rh = fh * h; let x = 0;
    STONE_WIDTHS[r].forEach((fw, i) => {
      const bw = fw * w;
      ctx.fillStyle = jitter(base, hash2(r, i, 2), varAmt);
      ctx.fillRect(x + m / 2, y + m / 2, bw - m, rh - m);
      vGradRect(ctx, x + m / 2, y + m / 2, bw - m, rh - m, 'rgba(255,255,255,0.13)', 'rgba(0,0,0,0.12)');
      x += bw;
    });
    y += rh;
  });
  speckle(ctx, w, h, Math.round((w * h) / 30), rng, 0.09);
};

P.clapboard = (ctx, w, h, base, rng, o) => {
  const boards = o.boards || 8; const bh = h / boards;
  for (let i = 0; i < boards; i++) {
    const y = i * bh;
    vGradRect(ctx, 0, y, w, bh, shade(base, 0.07), shade(base, -0.07));
    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(0, y + bh - Math.max(2, bh * 0.1), w, Math.max(2, bh * 0.1));
    ctx.fillStyle = 'rgba(255,255,255,0.20)'; ctx.fillRect(0, y, w, 1.5);
    for (let k = 0; k < 5; k++) { ctx.fillStyle = 'rgba(0,0,0,0.04)'; ctx.fillRect(0, y + rng() * bh, w, 1); }
  }
};

P.boardBatten = (ctx, w, h, base, rng, o) => {
  const boards = o.boards || 4; const bw = w / boards; const bat = bw * 0.16;
  for (let i = 0; i < boards; i++) {
    ctx.fillStyle = jitter(base, hash2(i, 0, 3), 0.03);
    ctx.fillRect(i * bw, 0, bw, h);
    for (let k = 0; k < 5; k++) { ctx.fillStyle = 'rgba(0,0,0,0.035)'; ctx.fillRect(i * bw + rng() * bw, 0, 1, h); }
  }
  for (let i = 0; i <= boards; i++) {
    const x = i * bw;
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x - bat / 2 - 2, 0, 2, h);
    ctx.fillRect(x + bat / 2, 0, 2.5, h);
    ctx.fillStyle = shade(base, 0.06); ctx.fillRect(x - bat / 2, 0, bat, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x - bat / 2, 0, 1.5, h);
  }
};

P.wood = (ctx, w, h, base, rng, o) => {
  const planks = o.planks || 6; const horiz = !!o.horizontal;
  const len = horiz ? w : h; const thick = (horiz ? h : w) / planks;
  const R = (a, b, c, d) => (horiz ? ctx.fillRect(a, b, c, d) : ctx.fillRect(b, a, d, c)); // (along, across, alongLen, acrossLen)
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = jitter(base, hash2(i, 0, 4), 0.1);
    R(0, i * thick, len, thick);
    for (let k = 0; k < 16; k++) {
      ctx.fillStyle = `rgba(0,0,0,${0.05 + rng() * 0.09})`;
      R(0, i * thick + rng() * thick, len, 1 + (rng() < 0.3 ? 1 : 0));
    }
    for (let k = 0; k < 4; k++) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; R(0, i * thick + rng() * thick, len, 1); }
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; R(0, i * thick, len, 2); // gap between boards
  }
};

P.shingle = (ctx, w, h, base, rng, o) => {
  const rows = o.rows || 8; const tabs = o.tabs || 4; const rh = h / rows;
  const varAmt = o.var || 0.1;
  fill(ctx, w, h, shade(base, -0.45));
  for (let r = 0; r < rows; r++) {
    const widths = o.irregular
      ? [[0.2, 0.3, 0.25, 0.25], [0.3, 0.2, 0.3, 0.2], [0.25, 0.25, 0.2, 0.3], [0.2, 0.35, 0.2, 0.25]][r % 4]
      : new Array(tabs).fill(1 / tabs);
    const off = o.irregular ? 0 : (r % 2) * (w / tabs / 2);
    let x = off - (o.irregular ? 0 : w / tabs);
    const loops = o.irregular ? widths.length : tabs + 2;
    for (let i = 0; i < loops; i++) {
      const tw = (o.irregular ? widths[i] : widths[0]) * w;
      ctx.fillStyle = jitter(base, hash2(r, mod(i - (o.irregular ? 0 : 1), tabs), 5), varAmt);
      ctx.fillRect(x + 1, r * rh, tw - 2, rh);
      x += tw;
    }
    vGradRect(ctx, 0, r * rh, w, rh * 0.38, 'rgba(0,0,0,0.38)', 'rgba(0,0,0,0)'); // shadow under the row above
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, r * rh + rh - 2, w, 2);
  }
  speckle(ctx, w, h, Math.round((w * h) / 14), rng, 0.1);
};

P.slate = (ctx, w, h, base, rng) => P.shingle(ctx, w, h, base, rng, { rows: 7, tabs: 3, var: 0.1 });
P.shake = (ctx, w, h, base, rng) => P.shingle(ctx, w, h, base, rng, { rows: 8, irregular: true, var: 0.16 });

P.clayTile = (ctx, w, h, base, rng, o) => {
  const cols = o.cols || 4; const rows = o.rows || 5; const cw = w / cols; const rh = h / rows;
  fill(ctx, w, h, shade(base, -0.4));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const col = jitter(base, hash2(r, c, 6), 0.09);
      const g = ctx.createLinearGradient(c * cw, 0, (c + 1) * cw, 0);
      g.addColorStop(0, shade(col, -0.32)); g.addColorStop(0.5, shade(col, 0.14)); g.addColorStop(1, shade(col, -0.34));
      ctx.fillStyle = g; ctx.fillRect(c * cw + 1, r * rh, cw - 2, rh);
    }
    vGradRect(ctx, 0, r * rh + rh * 0.72, w, rh * 0.28, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.42)');
  }
  speckle(ctx, w, h, Math.round((w * h) / 22), rng, 0.08);
};

P.standingSeam = (ctx, w, h, base, rng, o) => {
  const ribs = o.ribs || 6; const pw = w / ribs;
  for (let i = 0; i < ribs; i++) hGradRect(ctx, i * pw, 0, pw, h, shade(base, 0.05), shade(base, -0.05));
  for (let i = 0; i <= ribs; i++) {
    const x = i * pw;
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(x - 5, 0, 3, h);
    ctx.fillStyle = shade(base, 0.12); ctx.fillRect(x - 2, 0, 4, h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x - 2, 0, 1.5, h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 2, 0, 2, h);
  }
  speckle(ctx, w, h, Math.round((w * h) / 90), rng, 0.04);
};

P.corrugated = (ctx, w, h, base, rng, o) => {
  const periods = o.periods || 8;
  for (let x = 0; x < w; x++) {
    ctx.fillStyle = shade(base, Math.sin(((x / w) * periods) * Math.PI * 2) * 0.13);
    ctx.fillRect(x, 0, 1, h);
  }
  speckle(ctx, w, h, Math.round((w * h) / 80), rng, 0.04);
};

P.membrane = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  speckle(ctx, w, h, Math.round((w * h) / 30), rng, 0.06);
  ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(0, 0, w, 2); ctx.fillRect(0, h / 2, w, 2);
};

P.pavers = (ctx, w, h, base, rng, o) => {
  const cols = o.cols || 3; const rows = o.rows || 6; const bw = w / cols; const bh = h / rows; const m = 3;
  fill(ctx, w, h, shade(base, -0.38));
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw / 2);
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = jitter(base, hash2(r, mod(c, cols), 7), 0.1);
      ctx.fillRect(c * bw + off + m / 2, r * bh + m / 2, bw - m, bh - m);
    }
  }
  speckle(ctx, w, h, Math.round((w * h) / 24), rng, 0.08);
};

P.gravel = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, shade(base, -0.3));
  const n = Math.round((w * h) / 16);
  for (let i = 0; i < n; i++) {
    const x = rng() * w; const y = rng() * h; const r = 1 + rng() * 2.8;
    ctx.fillStyle = shade(base, (rng() - 0.5) * 0.6);
    wrapped(w, h, (dx, dy) => { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill(); });
  }
};

P.asphalt = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  const n = Math.round((w * h) / 12);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = shade(base, (rng() - 0.5) * 0.5);
    ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5);
  }
};

P.sand = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  blotches(ctx, w, h, 10, rng, 0.05, w * 0.2, w * 0.45);
  speckle(ctx, w, h, Math.round((w * h) / 6), rng, 0.13);
};

P.grass = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, shade(base, -0.12));
  blotches(ctx, w, h, 18, rng, 0.08, w * 0.1, w * 0.35);
  const n = Math.round((w * h) / 7);
  for (let i = 0; i < n; i++) {
    const x = rng() * w; const y = rng() * h; const len = 4 + rng() * 6; const lean = (rng() - 0.5) * 3;
    ctx.strokeStyle = shade(base, (rng() - 0.45) * 0.45);
    ctx.lineWidth = 1.2;
    wrapped(w, h, (dx, dy) => {
      ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx + lean, y + dy - len); ctx.stroke();
    });
  }
};

P.metalPanel = (ctx, w, h, base, rng) => {
  // light -> dark -> light, so the gradient is continuous where the tile repeats
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, shade(base, 0.05)); g.addColorStop(0.5, shade(base, -0.05)); g.addColorStop(1, shade(base, 0.05));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, y, w, 1);
  }
};

P.doorPanels = (ctx, w, h, base) => {
  fill(ctx, w, h, base);
  const sx = w * 0.11; const gx = w * 0.07; const colW = (w - 2 * sx - gx) / 2;
  const rails = [[0.06, 0.22], [0.32, 0.30], [0.68, 0.26]]; // [y, height] as fractions
  rails.forEach(([fy, fh]) => {
    [0, 1].forEach((c) => {
      const x = sx + c * (colW + gx); const y = fy * h; const ph = fh * h;
      ctx.fillStyle = shade(base, -0.07); ctx.fillRect(x, y, colW, ph);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y, colW, 3); ctx.fillRect(x, y, 3, ph);
      ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(x, y + ph - 3, colW, 3); ctx.fillRect(x + colW - 3, y, 3, ph);
      ctx.fillStyle = shade(base, 0.02); ctx.fillRect(x + colW * 0.18, y + ph * 0.14, colW * 0.64, ph * 0.72);
    });
  });
};

P.garagePanels = (ctx, w, h, base, rng, o) => {
  const sections = o.sections || 4; const sh = h / sections;
  for (let s = 0; s < sections; s++) {
    const y = s * sh;
    vGradRect(ctx, 0, y, w, sh, shade(base, 0.04), shade(base, -0.05));
    for (let p = 0; p < 3; p++) {
      const px = w * (0.05 + p * 0.31); const pw = w * 0.27;
      ctx.fillStyle = shade(base, -0.045); ctx.fillRect(px, y + sh * 0.18, pw, sh * 0.64);
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(px, y + sh * 0.18, pw, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px, y + sh * 0.82 - 2, pw, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, y, w, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, y + 3, w, 1.5);
  }
};

P.picket = (ctx, w, h, base) => {
  const n = 6; const pw = w / n;
  fill(ctx, w, h, shade(base, -0.55));
  ctx.fillStyle = shade(base, -0.25);
  ctx.fillRect(0, h * 0.2, w, h * 0.07); ctx.fillRect(0, h * 0.72, w, h * 0.07);
  for (let i = 0; i < n; i++) {
    const x = i * pw + pw * 0.08; const bw = pw * 0.84; const top = h * 0.12;
    ctx.fillStyle = jitter(base, hash2(i, 0, 8), 0.04);
    ctx.beginPath();
    ctx.moveTo(x, h); ctx.lineTo(x, top); ctx.lineTo(x + bw / 2, h * 0.02); ctx.lineTo(x + bw, top); ctx.lineTo(x + bw, h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + bw - 2, top, 2, h - top);
  }
};

// ── interior finishes ─────────────────────────────────────────────────

P.tiles = (ctx, w, h, base, rng, o) => {
  const cols = o.cols || 2; const rows = o.rows || 2; const cw = w / cols; const rh = h / rows;
  const g = Math.max(1.5, (o.grout || 0.03) * Math.min(cw, rh));
  fill(ctx, w, h, o.groutColor || shade(base, base === '#ffffff' ? -0.15 : -0.25));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const col = jitter(o.checker && (r + c) % 2 ? o.checker : base, hash2(r, c, 9), o.var === undefined ? 0.04 : o.var);
      vGradRect(ctx, c * cw + g / 2, r * rh + g / 2, cw - g, rh - g, shade(col, 0.04), shade(col, -0.03));
    }
  }
  speckle(ctx, w, h, Math.round((w * h) / 60), rng, 0.04);
};

P.herringbone = (ctx, w, h, base, rng, o) => {
  // 1 x k planks; the pattern repeats every 2k plank widths in x and y, so the tile is seamless
  const k = o.k || 4; const period = 2 * k; const pw = w / period; const ph = h / period;
  fill(ctx, w, h, shade(base, -0.45));
  const plank = (x, y, pwid, plen, horiz, id) => {
    const col = jitter(base, hash2(id, horiz ? 0 : 1, 10), 0.12);
    const [rw, rh] = horiz ? [plen, pwid] : [pwid, plen];
    ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, rw - 2, rh - 2);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.04 + rng() * 0.06})`;
      if (horiz) ctx.fillRect(x + 1, y + 1 + rng() * (rh - 2), rw - 2, 1); else ctx.fillRect(x + 1 + rng() * (rw - 2), y + 1, 1, rh - 2);
    }
  };
  for (let b = -3; b <= 3; b++) {
    for (let a = -3 * k; a <= 4 * k; a++) {
      const ox = a + b * k; const oy = a - b * k;
      if (ox < -k - 1 || ox > period + 1 || oy < -k - 1 || oy > period + 1) continue;
      const id = mod(a - b * k, period);
      plank(ox * pw, oy * ph, ph, k * pw, true, id);            // horizontal plank [ox, ox+k) x [oy, oy+1)
      plank(ox * pw, (oy + 1) * ph, pw, k * ph, false, id);     // vertical plank [ox, ox+1) x [oy+1, oy+1+k)
    }
  }
};

P.marble = (ctx, w, h, base, rng, o) => {
  fill(ctx, w, h, base);
  blotches(ctx, w, h, 12, rng, 0.05, w * 0.15, w * 0.45);
  const vein = o.vein || shade(base, -0.4);
  for (let v = 0; v < (o.veins || 7); v++) {
    let x = rng() * w; let y = rng() * h; let ang = rng() * Math.PI * 2;
    const pts = [[x, y]];
    for (let s = 0; s < 40; s++) {
      ang += (rng() - 0.5) * 0.7; x += Math.cos(ang) * w * 0.03; y += Math.sin(ang) * h * 0.03; pts.push([x, y]);
    }
    const width = 0.6 + rng() * (v < 2 ? 2.4 : 1.1);
    const alpha = v < 2 ? 0.55 : 0.28;
    wrapped(w, h, (dx, dy) => {
      ctx.strokeStyle = vein; ctx.globalAlpha = alpha; ctx.lineWidth = width;
      ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy))); ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }
};

P.upholstery = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  const threads = 4;
  for (let y = 0; y < h; y += threads) {
    for (let x = 0; x < w; x += threads) {
      const horizontal = ((x + y) / threads) % 2 === 0;
      const tone = (rng() - 0.5) * 0.09;
      ctx.fillStyle = shade(base, tone + 0.06);
      ctx.fillRect(x, y, horizontal ? threads : 2, horizontal ? 2 : threads);
      ctx.fillStyle = shade(base, tone - 0.045);
      ctx.fillRect(x + 2, y + 2, horizontal ? 2 : 1, horizontal ? 1 : 2);
    }
  }
};

P.carpet = (ctx, w, h, base, rng) => {
  fill(ctx, w, h, base);
  blotches(ctx, w, h, 16, rng, 0.04, w * 0.1, w * 0.3);
  const n = Math.round((w * h) / 3);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = shade(base, (rng() - 0.5) * 0.22);
    ctx.fillRect(rng() * w, rng() * h, 1, 1);
  }
};

P.stripes = (ctx, w, h, base, rng, o) => {
  const n = o.stripes || 6; const sw = w / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? shade(base, -0.09) : base;
    ctx.fillRect(i * sw, 0, sw, h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(i * sw, 0, 1.5, h);
  }
  speckle(ctx, w, h, Math.round((w * h) / 50), rng, 0.03);
};

P.terrazzo = (ctx, w, h, base, rng, o) => {
  fill(ctx, w, h, base);
  speckle(ctx, w, h, Math.round((w * h) / 12), rng, 0.06);
  const chips = o.chips || ['#8f8a80', '#c9b8a0', '#5d6066', '#e6e2da', '#b36a4e'];
  const n = Math.round((w * h) / 260);
  for (let i = 0; i < n; i++) {
    const x = rng() * w; const y = rng() * h; const r = 1.5 + rng() * 5; const sides = 4 + Math.floor(rng() * 3);
    const rot = rng() * Math.PI; const col = chips[Math.floor(rng() * chips.length)];
    wrapped(w, h, (dx, dy) => {
      ctx.fillStyle = col; ctx.beginPath();
      for (let s = 0; s < sides; s++) {
        const a = rot + (s / sides) * Math.PI * 2; const rr = r * (0.7 + 0.3 * hash2(i, s, 11));
        const px = x + dx + Math.cos(a) * rr; const py = y + dy + Math.sin(a) * rr;
        if (s) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    });
  }
};

export const PATTERN_NAMES = Object.keys(P);

export function drawPattern(name, ctx, w, h, base, opts = {}, seed = 1) {
  const fn = P[name] || P.flat;
  fn(ctx, w, h, base, mulberry32(seed), opts || {});
}
