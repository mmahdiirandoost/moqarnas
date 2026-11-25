/**
 * Pure geometry/layout maths for the parametric house — no three.js, no React.
 * Units are metres. Plan axes: +x = right, +z = towards the viewer (front of house),
 * y = up. The house is centred on x = 0, z = 0.
 *
 * Wall facades use a local frame: origin at the OUTER face of the wall, local +z points
 * out of the building, local x runs along the wall, local y is height above the wall's base.
 */

export const BASE_H = 0.45;     // foundation height — walls start on top of it
export const WALL_T = 0.28;     // wall thickness
export const GARAGE_W = 3.8;
export const DOOR_W = 1.1;
export const DOOR_H = 2.2;
const DEG = Math.PI / 180;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** evenly spaced windows on every floor; `skipIdx` leaves the ground-floor column free (front door) */
function windowRow({ span, count, floors, FH, maxW, skipIdx = -1 }) {
  const out = [];
  const colW = span / count;
  const w = Math.min(maxW, colW * 0.55);
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < count; i++) {
      if (f === 0 && i === skipIdx) continue;
      out.push({ kind: 'window', cx: -span / 2 + colW * (i + 0.5), y0: f * FH + 0.85, w, h: 1.4 });
    }
  }
  return out;
}

export function computeLayout(p) {
  const W = p.width; const D = p.depth; const F = p.floors; const FH = p.floorHeight;
  const H = F * FH;
  const pitch = p.roofPitch * DEG; const tan = Math.tan(pitch);
  const type = p.roofType;
  const ov = p.overhang;

  let rise = 0;
  if (type === 'gable') rise = (D / 2) * tan;
  else if (type === 'hip') rise = (Math.min(W, D) / 2) * tan;
  else if (type === 'shed') rise = D * tan;

  const roof = { type, tan, pitch, rise, ov, H, eaveY: H - ov * tan, ridgeY: H + rise, slabT: 0.22 };
  if (type === 'hip') {
    roof.hip = { A: Math.max(W, D) / 2, B: Math.min(W, D) / 2, L: Math.abs(W - D) / 2, alongX: W >= D };
  }

  // ── front door + windows ──
  const n = p.windowsPerFloor;
  const colW = W / n;
  const doorIdx = Math.floor(n / 2);
  const door = { kind: 'door', cx: -W / 2 + colW * (doorIdx + 0.5), y0: 0, w: DOOR_W, h: DOOR_H };

  const gSide = p.garage === 'left' ? -1 : p.garage === 'right' ? 1 : 0;
  const nb = Math.max(2, n - 1);
  const ns = D >= 9 ? 2 : 1;
  const sideWindows = (side) => (gSide === side ? [] : windowRow({ span: D, count: ns, floors: F, FH, maxW: 1.3 }));

  let rightProfile = { type: 'rect', h: H };
  let leftProfile = { type: 'rect', h: H };
  let backProfile = { type: 'rect', h: H };
  if (type === 'gable') {
    rightProfile = { type: 'gable', h: H, rise };
    leftProfile = { type: 'gable', h: H, rise };
  } else if (type === 'shed') {
    // local x runs front -> back on the right wall and back -> front on the left wall
    rightProfile = { type: 'slope', hStart: H, hEnd: H + rise };
    leftProfile = { type: 'slope', hStart: H + rise, hEnd: H };
    backProfile = { type: 'rect', h: H + rise };
  }

  const wall = (id, span, profile, openings, pos, rotY) => ({ id, span, profile, openings, frame: { pos, rotY } });
  const walls = {
    front: wall('front', W, { type: 'rect', h: H }, [door, ...windowRow({ span: W, count: n, floors: F, FH, maxW: 1.5, skipIdx: doorIdx })], [0, BASE_H, D / 2], 0),
    back: wall('back', W, backProfile, windowRow({ span: W, count: nb, floors: F, FH, maxW: 1.5 }), [0, BASE_H, -D / 2], Math.PI),
    right: wall('right', D, rightProfile, sideWindows(1), [W / 2, BASE_H, 0], Math.PI / 2),
    left: wall('left', D, leftProfile, sideWindows(-1), [-W / 2, BASE_H, 0], -Math.PI / 2),
  };

  // ── porch / entry landing ──
  const pw = p.porch ? 3.8 : 1.8;
  const pd = p.porch ? 2.0 : 1.1;
  const pcx = clamp(door.cx, -W / 2 + pw / 2 + 0.3, W / 2 - pw / 2 - 0.3);
  const yBack = BASE_H + FH - 0.25;
  const roofDrop = (pd + 0.3) * Math.tan(12 * DEG);
  const roofYAt = (z) => yBack - roofDrop * ((z - D / 2) / (pd + 0.3));
  const porch = {
    enabled: p.porch, cx: pcx, w: pw, d: pd, topY: 0.35,
    step: { w: pw * 0.7, d: 0.4, h: 0.18, z: D / 2 + pd + 0.2 },
    roof: p.porch ? { x0: pcx - pw / 2 - 0.3, x1: pcx + pw / 2 + 0.3, zBack: D / 2, zFront: D / 2 + pd + 0.3, yBack, yFront: yBack - roofDrop } : null,
    columns: p.porch
      ? [-1, 1].map((s) => {
          const z = D / 2 + pd - 0.2;
          return { x: pcx + s * (pw / 2 - 0.2), z, y0: 0.35, y1: roofYAt(z), size: 0.2 };
        })
      : [],
  };

  // ── garage (a one-storey volume beside the house) ──
  let garage = { enabled: false };
  if (gSide !== 0) {
    const gD = Math.min(D, 6.5);
    const top = Math.min(3.2, BASE_H + FH - 0.3);
    const cx = gSide * (W / 2 + GARAGE_W / 2);
    const frontZ = -D / 2 + gD;
    const x0 = gSide > 0 ? W / 2 : -(W / 2 + GARAGE_W + 0.3);
    const x1 = gSide > 0 ? W / 2 + GARAGE_W + 0.3 : -W / 2;
    garage = {
      enabled: true, side: gSide, w: GARAGE_W, d: gD, h: top, cx, cz: -D / 2 + gD / 2, frontZ,
      door: { w: Math.min(GARAGE_W - 0.8, 3.0), h: Math.min(2.3, top - 0.4) },
      roof: type === 'flat'
        ? { type: 'flat', y: top, x0, x1, zBack: -D / 2 - 0.3, zFront: frontZ + 0.3 }
        : { type: 'shed', x0, x1, zBack: -D / 2 - 0.3, zFront: frontZ + 0.4, yBack: top + 0.5, yFront: top + 0.05 },
    };
  }

  // ── lot, drive, path, fence ──
  const zFront = D / 2 + 11;
  const zBack = -D / 2 - 6;
  const gl = gSide < 0 ? GARAGE_W : 0;
  const gr = gSide > 0 ? GARAGE_W : 0;
  const lot = { xMin: -(W / 2 + gl + 5.5), xMax: W / 2 + gr + 5.5, zBack, zFront };
  const driveway = garage.enabled ? { x: garage.cx, z0: garage.frontZ, z1: zFront - 0.5, w: GARAGE_W - 0.5 } : null;
  const path = { x: pcx, z0: D / 2 + pd + 0.4, z1: zFront - 0.5, w: 1.3 };
  const fence = {
    enabled: p.fence, h: 1.5, t: 0.06,
    segments: [
      { id: 'left', x1: lot.xMin, z1: zBack, x2: lot.xMin, z2: zFront },
      { id: 'right', x1: lot.xMax, z1: zBack, x2: lot.xMax, z2: zFront },
      { id: 'back', x1: lot.xMin, z1: zBack, x2: lot.xMax, z2: zBack },
    ],
  };

  const L = {
    W, D, F, FH, H, roof, walls, door, porch, garage, lot, driveway, path, fence,
    center: { x: (gr - gl) / 2 },
    params: p,
  };
  L.chimney = placeChimney(L, p.chimney && type !== 'flat');
  L.trim = roofTrimBoxes(L);
  return L;
}

/** roof surface height above the wall base at plan position (x, z) */
export function roofHeightAt(L, x, z) {
  const { W, D, roof } = L;
  const { type, tan, H } = roof;
  if (type === 'gable') return H + tan * Math.max(0, D / 2 - Math.abs(z));
  if (type === 'hip') return H + tan * Math.max(0, Math.min(D / 2 - Math.abs(z), W / 2 - Math.abs(x)));
  if (type === 'shed') return H + tan * Math.max(0, D / 2 - z);
  return H + roof.slabT;
}

function placeChimney(L, enabled) {
  if (!enabled) return { enabled: false };
  const { W, D, roof } = L;
  const size = 0.9;
  let x = W * 0.22; let z = 0;
  if (roof.type === 'hip') {
    const { L: len, alongX } = roof.hip;
    x = alongX && len > 0.8 ? len * 0.5 : 0;
    z = !alongX && len > 0.8 ? len * 0.5 : 0;
  } else if (roof.type === 'shed') {
    z = -D * 0.25;
  }
  const hs = [-1, 1].flatMap((a) => [-1, 1].map((b) => roofHeightAt(L, x + (a * size) / 2, z + (b * size) / 2)));
  return { enabled: true, x, z, size, y0: Math.min(...hs) - 0.9, y1: Math.max(...hs) + 0.85 };
}

/**
 * Trim boards: corner boards, floor-line bands and the roof edge (fascia / rakes / parapet).
 * Positions are relative to the wall base (add BASE_H for world height).
 */
export function roofTrimBoxes(L) {
  const { W, D, F, FH, H, roof } = L;
  const { ov, tan, eaveY, ridgeY, type } = roof;
  const X = W / 2 + ov; const Z = D / 2 + ov;
  const boxes = [];
  const add = (size, position, rotation = [0, 0, 0]) => boxes.push({ size, position, rotation });

  // corner boards
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => add([0.14, H, 0.14], [sx * W / 2, H / 2, sz * D / 2])));

  // floor-line bands
  for (let k = 1; k < F; k++) {
    [-1, 1].forEach((s) => {
      add([W + 0.12, 0.14, 0.06], [0, k * FH, s * (D / 2 + 0.03)]);
      add([0.06, 0.14, D + 0.12], [s * (W / 2 + 0.03), k * FH, 0]);
    });
  }

  if (type === 'gable') {
    const dy = ridgeY - eaveY;
    const alpha = Math.atan2(dy, Z);
    const len = Math.hypot(Z, dy) + 0.1;
    add([X * 2 + 0.1, 0.2, 0.06], [0, eaveY - 0.08, Z + 0.02]);
    add([X * 2 + 0.1, 0.2, 0.06], [0, eaveY - 0.08, -(Z + 0.02)]);
    [-1, 1].forEach((sx) => {
      add([0.06, 0.2, len], [sx * (X + 0.02), (eaveY + ridgeY) / 2 - 0.02, Z / 2], [alpha, 0, 0]);
      add([0.06, 0.2, len], [sx * (X + 0.02), (eaveY + ridgeY) / 2 - 0.02, -Z / 2], [-alpha, 0, 0]);
    });
  } else if (type === 'shed') {
    const yF = eaveY; const yB = H + (D + ov) * tan;
    const alpha = Math.atan2(yB - yF, 2 * Z);
    const len = Math.hypot(2 * Z, yB - yF) + 0.1;
    add([X * 2 + 0.1, 0.2, 0.06], [0, yF - 0.08, Z + 0.02]);
    add([X * 2 + 0.1, 0.2, 0.06], [0, yB - 0.08, -(Z + 0.02)]);
    [-1, 1].forEach((sx) => add([0.06, 0.2, len], [sx * (X + 0.02), (yF + yB) / 2 - 0.02, 0], [alpha, 0, 0]));
  } else if (type === 'hip') {
    add([X * 2 + 0.1, 0.2, 0.06], [0, eaveY - 0.08, Z + 0.02]);
    add([X * 2 + 0.1, 0.2, 0.06], [0, eaveY - 0.08, -(Z + 0.02)]);
    add([0.06, 0.2, Z * 2 + 0.1], [X + 0.02, eaveY - 0.08, 0]);
    add([0.06, 0.2, Z * 2 + 0.1], [-(X + 0.02), eaveY - 0.08, 0]);
  } else {
    const y = H + roof.slabT + 0.175;
    add([X * 2 + 0.1, 0.35, 0.1], [0, y, Z]);
    add([X * 2 + 0.1, 0.35, 0.1], [0, y, -Z]);
    add([0.1, 0.35, Z * 2], [X, y, 0]);
    add([0.1, 0.35, Z * 2], [-X, y, 0]);
  }
  return boxes;
}

/** vertex lists (x, y, z; y relative to the wall base) of the main pitched roof planes */
export function roofFaces(L) {
  const { W, D, roof } = L;
  const { type, eaveY, ridgeY, ov, tan, H } = roof;
  const X = W / 2 + ov; const Z = D / 2 + ov;
  if (type === 'gable') {
    return [
      [[-X, eaveY, Z], [X, eaveY, Z], [X, ridgeY, 0], [-X, ridgeY, 0]],
      [[X, eaveY, -Z], [-X, eaveY, -Z], [-X, ridgeY, 0], [X, ridgeY, 0]],
    ];
  }
  if (type === 'shed') {
    const yB = H + (D + ov) * tan;
    return [[[-X, eaveY, Z], [X, eaveY, Z], [X, yB, -Z], [-X, yB, -Z]]];
  }
  if (type === 'hip') {
    const { A, B, L: len, alongX } = roof.hip;
    const Ao = A + ov; const Bo = B + ov;
    const faces = [
      [[-Ao, eaveY, Bo], [Ao, eaveY, Bo], [len, ridgeY, 0], [-len, ridgeY, 0]],
      [[Ao, eaveY, -Bo], [-Ao, eaveY, -Bo], [-len, ridgeY, 0], [len, ridgeY, 0]],
      [[Ao, eaveY, Bo], [Ao, eaveY, -Bo], [len, ridgeY, 0]],
      [[-Ao, eaveY, -Bo], [-Ao, eaveY, Bo], [-len, ridgeY, 0]],
    ];
    // ridge runs along z when the house is deeper than it is wide
    return alongX ? faces : faces.map((f) => f.map(([x, y, z]) => [z, y, x]));
  }
  return []; // flat roofs are a slab
}
