/**
 * Rooms and furniture placement — pure functions so they can be unit-tested.
 *
 * A room: { id, name, type, params, materials, furniture: [{ uid, item, x, z, rot, tint }], photo }
 * x / z are the centre of the piece in metres from the room centre, rot is in degrees (0 = front faces +z).
 */
import { buildMaterials, buildParams, roomTypeInfo, ROOM_TYPE_IDS } from './catalog';
import { getFurniture, ROOM_FURNITURE, furnitureForKind } from './furniture';
import { computeRoomLayout, DOOR } from './layout';

let counter = 0;
export const newId = (prefix = 'f') => `${prefix}${Date.now().toString(36).slice(-4)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const snap = (v) => Math.round(v * 100) / 100;          // centimetre grid, no float noise
const r3 = (v) => Math.round(v * 1000) / 1000;
const normRot = (r) => { const x = ((Math.round(r) % 360) + 360) % 360; return x > 180 ? x - 360 : x; };

/** half extents on the floor of a piece rotated by rot degrees */
export function footprint(def, rot = 0) {
  const a = (rot * Math.PI) / 180; const c = Math.abs(Math.cos(a)); const s = Math.abs(Math.sin(a));
  const [w, d] = def.size;
  return { hx: (w * c + d * s) / 2, hz: (w * s + d * c) / 2 };
}

/** vertical range a piece occupies in a room of height H */
export function heightRange(def, H) {
  if (def.mount === 'ceiling') return [r3(H - def.size[2] - 0.45), H];      // pendant + its cord
  const y0 = def.mount === 'wall' ? def.elev : 0;
  return [y0, r3(y0 + def.size[2])];
}

/** keep a piece fully inside the room */
export function clampToRoom(params, def, x, z, rot) {
  const { hx, hz } = footprint(def, rot);
  const mx = Math.max(0, params.width / 2 - hx); const mz = Math.max(0, params.length / 2 - hz);
  return { x: snap(clamp(x, -mx, mx)), z: snap(clamp(z, -mz, mz)) };
}

export function box(params, def, x, z, rot) {
  const { hx, hz } = footprint(def, rot);
  const [y0, y1] = heightRange(def, params.height);
  return { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y0, y1 };
}

/** walking space needed in front of a piece (metres), by model — shared by placement and the design review */
export const FRONT_CLEARANCE = {
  wardrobe: 0.7, drawers: 0.6, kitchenBase: 0.9, sinkUnit: 0.9, cooker: 0.9, fridge: 0.9,
  toilet: 0.6, vanity: 0.6, bathtub: 0.6, shower: 0.6, desk: 0.7, shelf: 0.5, bed: 0.5, bunkBed: 0.6,
};
/** pieces that may stand in someone else's clearance (you pull them out / step over them) */
export const MAY_BE_IN_FRONT = new Set(['chair', 'stool', 'officeChair', 'rug']);
export const LOW = 0.9;           // anything starting above this height does not block walking

/** rectangle in front of a piece (its local +z side) — or beside it when sideways is ±1 — as a room-space box */
export function frontZone(def, p, depth, sideways = 0) {
  const [w, d] = def.size;
  const a = (p.rot * Math.PI) / 180;
  const xs = sideways ? (sideways > 0 ? [w / 2, w / 2 + depth] : [-w / 2 - depth, -w / 2]) : [-w / 2, w / 2];
  const zs = sideways ? [-d / 2 + 0.3, d / 2] : [d / 2, d / 2 + depth];
  const pts = [];
  xs.forEach((lx) => zs.forEach((lz) => pts.push([p.x + lx * Math.cos(a) + lz * Math.sin(a), p.z - lx * Math.sin(a) + lz * Math.cos(a)])));
  return {
    x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])),
    z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])),
  };
}

const overlap = (a, b, pad = 0.01) => a.x0 < b.x1 - pad && a.x1 > b.x0 + pad && a.z0 < b.z1 - pad && a.z1 > b.z0 + pad && a.y0 < b.y1 && a.y1 > b.y0;

/** areas that must stay clear: the door swing, and windows (a headboard or sofa back may rise 25 cm above the sill) */
function keepClear(params, roomType, layout) {
  const zones = [];
  Object.values(layout.walls).forEach((w) => {
    w.openings.forEach((o) => {
      const inward = o.kind === 'door' ? 0.95 : 0.25;
      const [ax, az] = wallPoint(params, w.id, o.cx - o.w / 2 - 0.05, 0);
      const [bx, bz] = wallPoint(params, w.id, o.cx + o.w / 2 + 0.05, inward);
      zones.push({
        x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz),
        y0: o.kind === 'door' ? 0 : o.y0 + 0.25, y1: o.kind === 'door' ? DOOR.h : o.y0 + o.h,
      });
    });
  });
  return zones;
}

/** point `along` metres along a wall (from its centre, in the wall's local x) and `inward` metres into the room */
export function wallPoint(params, wallId, along, inward) {
  const W = params.width / 2; const L = params.length / 2;
  switch (wallId) {
    case 'back': return [along, -L + inward];
    case 'front': return [-along, L - inward];
    case 'left': return [-W + inward, -along];
    default: return [W - inward, along];
  }
}

const WALL_ROT = { back: 0, front: 180, left: 90, right: -90 };

/** candidate positions for a piece against a wall: from the centre outwards, or from one end when fromStart */
function wallCandidates(params, def, wallId, fromStart) {
  const rot = WALL_ROT[wallId];
  const span = wallId === 'back' || wallId === 'front' ? params.width : params.length;
  const half = Math.max(0, span / 2 - def.size[0] / 2);
  const inward = def.size[1] / 2 + 0.01;
  const steps = [];
  if (fromStart) for (let a = -half; a <= half + 1e-6; a += 0.05) steps.push(a);
  else { steps.push(0); for (let a = 0.05; a <= half + 1e-6; a += 0.05) steps.push(a, -a); }
  return steps.map((a) => { const [x, z] = wallPoint(params, wallId, a, inward); return { x, z, rot }; });
}

function centreCandidates(params, def) {
  const out = [{ x: 0, z: 0, rot: 0 }];
  for (let r = 0.1; r < Math.max(params.width, params.length); r += 0.1) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, rot: 0 });
    }
  }
  return out;
}

/**
 * Pick a free spot for a new piece.
 * hint: 'back' | 'front' | 'left' | 'right' (against that wall, centre first), 'back<' (from the left end),
 *       'center', or an explicit { x, z, rot } (used as is, only kept inside the room).
 */
export function findSpot(room, def, hint) {
  const { params } = room;
  if (hint && typeof hint === 'object') {
    const rot = normRot(hint.rot || 0);
    return { ...clampToRoom(params, def, hint.x, hint.z, rot), rot };
  }
  const layout = computeRoomLayout(params, room.type, room.links);
  const placed = room.furniture
    .map((p) => ({ p, d: getFurniture(p.item) }))
    .filter(({ d }) => d && !d.flat);
  const taken = placed.map(({ p, d }) => box(params, d, p.x, p.z, p.rot));
  const blocked = [...taken, ...keepClear(params, room.type, layout)];
  // the walking space in front of pieces already placed (a new piece should not stand in it)…
  const clearances = MAY_BE_IN_FRONT.has(def.model) ? [] : placed
    .filter(({ d }) => FRONT_CLEARANCE[d.model] && d.mount === 'floor')
    .map(({ p, d }) => ({ ...frontZone(d, p, FRONT_CLEARANCE[d.model]), y0: 0, y1: LOW }));
  const inRoom = (z) => z.x0 >= -params.width / 2 - 0.02 && z.x1 <= params.width / 2 + 0.02 && z.z0 >= -params.length / 2 - 0.02 && z.z1 <= params.length / 2 + 0.02;
  const lowTaken = placed.filter(({ d }) => !MAY_BE_IN_FRONT.has(d.model)).map(({ p, d }) => box(params, d, p.x, p.z, p.rot)).filter((b) => b.y0 < LOW);
  const fits = (c, strict) => {
    const { x, z } = clampToRoom(params, def, c.x, c.z, c.rot);
    if (Math.abs(x - c.x) > 0.02 || Math.abs(z - c.z) > 0.02) return false;
    if (def.flat) return true;
    const b = box(params, def, x, z, c.rot);
    if (blocked.some((o) => overlap(b, o))) return false;
    if (!strict) return true;
    // …and its own walking space must be free and inside the room
    if (b.y0 < LOW && clearances.some((o) => overlap(b, o))) return false;
    const need = def.mount === 'floor' && FRONT_CLEARANCE[def.model];
    if (need) {
      const zone = { ...frontZone(def, { x, z, rot: c.rot }, need), y0: 0, y1: LOW };
      if (!inRoom(zone) || lowTaken.some((o) => overlap(zone, o))) return false;
    }
    return true;
  };

  let order = [];
  const h = typeof hint === 'string' ? hint : '';
  const wantWall = h.replace('<', '');
  if (['back', 'front', 'left', 'right'].includes(wantWall)) {
    order = [wantWall, ...['back', 'left', 'right', 'front'].filter((w) => w !== wantWall)]
      .flatMap((w) => wallCandidates(params, def, w, h.endsWith('<')));
  } else if (def.wall && h !== 'center') {
    order = ['back', 'left', 'right', 'front'].flatMap((w) => wallCandidates(params, def, w, false));
  }
  order = [...order, ...centreCandidates(params, def)];
  const spot = order.find((c) => fits(c, true)) || order.find((c) => fits(c, false));
  const c = spot || { x: 0, z: 0, rot: 0 };
  return { ...clampToRoom(params, def, c.x, c.z, c.rot), rot: c.rot };
}

/** add one catalogue item to a room at a free spot; returns the new room */
export function addFurniture(room, itemId, hint) {
  const def = getFurniture(itemId);
  if (!def) return room;
  const spot = findSpot(room, def, hint);
  return { ...room, furniture: [...room.furniture, { uid: newId(), item: itemId, ...spot, tint: '' }] };
}

/** a unique room name such as "Bedroom 2" */
export function nextRoomName(rooms, type) {
  const base = roomTypeInfo(type).label;
  const names = new Set(rooms.map((r) => r.name));
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}

/** a new room of a type with its default size, finishes and (optionally) furniture */
export function buildRoom(type = 'living', { name, furnished = true, rooms = [], params } = {}) {
  const t = ROOM_TYPE_IDS.includes(type) ? type : 'living';
  let room = {
    id: newId('r'), name: name || nextRoomName(rooms, t), type: t,
    params: buildParams(params || {}, t), materials: buildMaterials({}, t), furniture: [], photo: '', plan: { x: 0, z: 0 },
  };
  if (furnished) (ROOM_FURNITURE[t] || []).forEach(([itemId, hint]) => { room = addFurniture(room, itemId, hint); });
  return room;
}

const UID_RE = /^[A-Za-z0-9_-]{1,24}$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;

/** a saved room made safe: unknown furniture dropped, values clamped, every surface has a material */
export function sanitizeRoom(raw = {}, i = 0) {
  const type = ROOM_TYPE_IDS.includes(raw.type) ? raw.type : 'living';
  const params = buildParams(raw.params || {}, type);
  const seen = new Set();
  const furniture = (Array.isArray(raw.furniture) ? raw.furniture : [])
    .filter((p) => p && getFurniture(p.item))
    .map((p) => {
      const def = getFurniture(p.item);
      const rot = normRot(Number(p.rot) || 0);
      let uid = UID_RE.test(p.uid || '') && !seen.has(p.uid) ? p.uid : newId();
      seen.add(uid);
      return { uid, item: p.item, ...clampToRoom(params, def, Number(p.x) || 0, Number(p.z) || 0, rot), rot, tint: def.tintable && HEX_RE.test(p.tint || '') ? p.tint.toLowerCase() : '' };
    });
  return {
    id: UID_RE.test(raw.id || '') ? raw.id : newId('r'),
    name: (raw.name || '').trim() || `${roomTypeInfo(type).label}${i ? ` ${i + 1}` : ''}`,
    type, params, materials: buildMaterials(raw.materials || {}, type), furniture,
    photo: typeof raw.photo === 'string' ? raw.photo : '',
    plan: {
      x: Number.isFinite(Number(raw.plan && raw.plan.x)) ? Number(raw.plan.x) : 0,
      z: Number.isFinite(Number(raw.plan && raw.plan.z)) ? Number(raw.plan.z) : 0,
    },
  };
}

/**
 * New position of a piece being dragged to (x, z). Floor pieces keep their rotation and stay inside the room;
 * wall-mounted pieces (mirrors, wall cabinets, TVs) snap flat against the nearest wall and turn to face the room.
 */
export function dragTo(params, piece, x, z) {
  const def = getFurniture(piece.item);
  if (!def) return piece;
  if (def.mount !== 'wall') return { ...piece, ...clampToRoom(params, def, x, z, piece.rot) };
  const W = params.width / 2; const L = params.length / 2;
  const dist = { back: z + L, front: L - z, left: x + W, right: W - x };
  const wall = Object.keys(dist).reduce((a, b) => (dist[b] < dist[a] ? b : a));
  const rot = WALL_ROT[wall];
  const inward = def.size[1] / 2 + 0.01;
  const nx = wall === 'left' ? -W + inward : wall === 'right' ? W - inward : x;
  const nz = wall === 'back' ? -L + inward : wall === 'front' ? L - inward : z;
  return { ...piece, rot, ...clampToRoom(params, def, nx, nz, rot) };
}

/** change the room size: pieces standing against a wall move with that wall, the rest stay inside */
export function resizeRoom(room, nextParams) {
  const a = room.params; const b = nextParams;
  const dW = (b.width - a.width) / 2; const dL = (b.length - a.length) / 2;
  const furniture = room.furniture.map((p) => {
    const def = getFurniture(p.item);
    if (!def) return p;
    const { hx, hz } = footprint(def, p.rot);
    let { x, z } = p;
    if (Math.abs(p.x - hx + a.width / 2) < 0.03) x -= dW;          // touching the left wall
    else if (Math.abs(p.x + hx - a.width / 2) < 0.03) x += dW;     // right wall
    if (Math.abs(p.z - hz + a.length / 2) < 0.03) z -= dL;         // back wall
    else if (Math.abs(p.z + hz - a.length / 2) < 0.03) z += dL;    // front wall
    return dragTo(b, p, x, z);
  });
  return { ...room, params: b, furniture };
}

// ── AI photo analysis → room ──────────────────────────────────────────

const FLOOR_FOR = {
  wood_light: 'oak_plank', wood_dark: 'walnut_plank', tile_light: 'tile_light', tile_dark: 'tile_dark',
  stone: 'marble_white', carpet: 'carpet_beige', concrete: 'concrete_polished', vinyl: 'vinyl_plank',
};

/** apply an analysis {room_type, width_m, …, furniture:[{kind,count}]} to a room; furniture is replaced */
export function roomFromAnalysis(room, a) {
  const type = ROOM_TYPE_IDS.includes(a.room_type) ? a.room_type : room.type;
  const params = buildParams({ ...room.params, width: a.width_m, length: a.length_m, height: a.height_m }, type);
  const materials = { ...room.materials };
  if (FLOOR_FOR[a.floor]) materials.floor = { material: FLOOR_FOR[a.floor], tint: '' };
  if (HEX_RE.test(a.wall_color || '')) materials.walls = { material: 'paint_matte', tint: a.wall_color.toLowerCase() };
  let next = { ...room, type, params, materials: buildMaterials(materials, type), furniture: [] };
  (a.furniture || []).forEach(({ kind, count }) => {
    const def = furnitureForKind(kind);
    for (let i = 0; def && i < Math.min(8, count || 1); i++) next = addFurniture(next, def.id);
  });
  return next;
}

