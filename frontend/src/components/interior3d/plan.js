/**
 * The home floor plan — pure functions so they can be unit-tested.
 *
 * Every room sits on the plan at room.plan = {x, z}: the inside back-left corner of the room, in metres
 * (x → right, z → towards the front). Walls are WALL_T thick and drawn outside each room, so two rooms
 * that share a wall are exactly GAP = 2 × WALL_T apart. A connection {id, a, b, offset, kind} puts a
 * doorway in the wall rooms a and b share; offset (-1..1) slides it along that wall.
 */
import { WALL_T, DOOR } from './layout';
import { buildRoom, newId } from './rooms';
import { buildParams } from './catalog';

export const GAP = 2 * WALL_T;
const TOL = 0.03;                 // how close counts as "touching"
const SNAP = 0.35;                // magnet distance while dragging
const MIN_SHARED = DOOR.w + 0.3;  // a doorway needs this much shared wall
const r2 = (v) => Math.round(v * 100) / 100;

export const planOf = (room) => room.plan || { x: 0, z: 0 };

export function rectOf(room) {
  const { x, z } = planOf(room);
  return { x0: x, x1: x + room.params.width, z0: z, z1: z + room.params.length };
}

/** the wall rooms a and b share, or null: {wallA, wallB, axis, from, to} (from/to in plan metres along axis) */
export function sharedWall(a, b) {
  const A = rectOf(a); const B = rectOf(b);
  const overlap = (p0, p1, q0, q1) => [Math.max(p0, q0), Math.min(p1, q1)];
  const make = (wallA, wallB, axis, [from, to]) => (to - from >= MIN_SHARED - 1e-6 ? { wallA, wallB, axis, from: r2(from), to: r2(to) } : null);
  if (Math.abs(B.x0 - (A.x1 + GAP)) < TOL) return make('right', 'left', 'z', overlap(A.z0, A.z1, B.z0, B.z1));
  if (Math.abs(A.x0 - (B.x1 + GAP)) < TOL) return make('left', 'right', 'z', overlap(A.z0, A.z1, B.z0, B.z1));
  if (Math.abs(B.z0 - (A.z1 + GAP)) < TOL) return make('front', 'back', 'x', overlap(A.x0, A.x1, B.x0, B.x1));
  if (Math.abs(A.z0 - (B.z1 + GAP)) < TOL) return make('back', 'front', 'x', overlap(A.x0, A.x1, B.x0, B.x1));
  return null;
}

/** plan coordinate along a wall → that wall's local x (see layout.js frames) */
export function toWallX(room, wall, along) {
  const { x, z } = planOf(room);
  const cx = x + room.params.width / 2; const cz = z + room.params.length / 2;
  const v = wall === 'back' ? along - cx : wall === 'front' ? cx - along : wall === 'left' ? cz - along : along - cz;
  return Math.round(v * 1000) / 1000 + 0;                 // mm precision, and never -0
}

/** centre of a connection's doorway along the shared wall, in plan metres */
export function doorAlong(shared, offset = 0) {
  const mid = (shared.from + shared.to) / 2;
  const room = Math.max(0, (shared.to - shared.from) / 2 - DOOR.w / 2 - 0.1);
  return mid + Math.max(-1, Math.min(1, offset)) * room;
}

/**
 * Per-room links for the layout: doorways to connected rooms and the wall spans shared with any
 * neighbour (no windows there). Also returns the connections that no longer have a shared wall.
 */
export function computeLinks(rooms, connections = []) {
  const links = Object.fromEntries(rooms.map((r) => [r.id, { doors: [], solid: {} }]));
  const byId = Object.fromEntries(rooms.map((r) => [r.id, r]));
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i]; const b = rooms[j];
      const sh = sharedWall(a, b);
      if (!sh) continue;
      const add = (room, wall) => {
        const p = toWallX(room, wall, sh.from); const q = toWallX(room, wall, sh.to);
        (links[room.id].solid[wall] = links[room.id].solid[wall] || []).push([Math.min(p, q), Math.max(p, q)]);
      };
      add(a, sh.wallA); add(b, sh.wallB);
    }
  }
  const broken = [];
  connections.forEach((c) => {
    const a = byId[c.a]; const b = byId[c.b];
    const sh = a && b && sharedWall(a, b);
    if (!sh) { broken.push(c.id); return; }
    const at = doorAlong(sh, c.offset);
    links[a.id].doors.push({ id: c.id, wall: sh.wallA, cx: toWallX(a, sh.wallA, at), leaf: c.kind !== 'opening' });
    links[b.id].doors.push({ id: c.id, wall: sh.wallB, cx: toWallX(b, sh.wallB, at), leaf: false });
  });
  return { links, broken };
}

/** rooms with their transient `links` attached (stripped again before saving) */
export function withLinks(rooms, connections) {
  const { links } = computeLinks(rooms, connections);
  return rooms.map((r) => ({ ...r, links: links[r.id] }));
}

export const stripLinks = (rooms) => rooms.map((r) => { const out = { ...r }; delete out.links; return out; });

/** try to connect two rooms; returns {connection} or {error} */
export function connectRooms(rooms, connections, aId, bId) {
  if (aId === bId) return { error: 'Pick two different rooms.' };
  const a = rooms.find((r) => r.id === aId); const b = rooms.find((r) => r.id === bId);
  if (!a || !b) return { error: 'Room not found.' };
  if (!sharedWall(a, b)) return { error: `${a.name} and ${b.name} must share a wall (at least ${MIN_SHARED.toFixed(1)} m) — move them next to each other on the plan.` };
  if (connections.some((c) => (c.a === aId && c.b === bId) || (c.a === bId && c.b === aId))) return { error: `${a.name} and ${b.name} are already connected.` };
  return { connection: { id: newId('c'), a: aId, b: bId, offset: 0, kind: 'door' } };
}

/** snap a room being dragged to neighbouring walls (wall-to-wall) and aligned edges; 5 cm grid otherwise */
export function snapPosition(rooms, roomId, x, z) {
  const me = rooms.find((r) => r.id === roomId);
  const W = me.params.width; const L = me.params.length;
  let bx = Math.round(x * 20) / 20; let bz = Math.round(z * 20) / 20;
  let dx = SNAP; let dz = SNAP;
  rooms.filter((r) => r.id !== roomId).forEach((o) => {
    const R = rectOf(o);
    [R.x1 + GAP, R.x0 - GAP - W, R.x0, R.x1 - W].forEach((cand) => { if (Math.abs(cand - x) < dx) { dx = Math.abs(cand - x); bx = cand; } });
    [R.z1 + GAP, R.z0 - GAP - L, R.z0, R.z1 - L].forEach((cand) => { if (Math.abs(cand - z) < dz) { dz = Math.abs(cand - z); bz = cand; } });
  });
  return { x: r2(bx), z: r2(bz) };
}

/** do two rooms overlap on the plan (walls included)? */
export function overlaps(a, b) {
  const A = rectOf(a); const B = rectOf(b);
  return A.x0 < B.x1 + GAP - TOL && A.x1 + GAP - TOL > B.x0 && A.z0 < B.z1 + GAP - TOL && A.z1 + GAP - TOL > B.z0;
}

/** lay rooms out in rows (wall to wall) and connect each room to its neighbour in the row */
export function autoArrange(rooms, maxRowWidth = 16) {
  let x = 0; let z = 0; let rowDepth = 0;
  const placed = [];
  const rowOf = [];
  let row = 0;
  rooms.forEach((r) => {
    if (placed.length && x + r.params.width > maxRowWidth) { z += rowDepth + GAP; x = 0; rowDepth = 0; row += 1; }
    placed.push({ ...r, plan: { x: r2(x), z: r2(z) } });
    rowOf.push(row);
    x += r.params.width + GAP;
    rowDepth = Math.max(rowDepth, r.params.length);
  });
  const connections = [];
  for (let i = 1; i < placed.length; i++) {
    if (rowOf[i] === rowOf[i - 1] && sharedWall(placed[i - 1], placed[i])) connections.push({ id: newId('c'), a: placed[i - 1].id, b: placed[i].id, offset: 0, kind: 'door' });
  }
  // first room of each new row connects to a room above it when they share a wall
  for (let i = 1; i < placed.length; i++) {
    if (rowOf[i] !== rowOf[i - 1]) {
      const above = placed.find((p, k) => rowOf[k] === rowOf[i] - 1 && sharedWall(p, placed[i]));
      if (above) connections.push({ id: newId('c'), a: above.id, b: placed[i].id, offset: 0, kind: 'door' });
    }
  }
  return { rooms: placed, connections };
}

/** a free spot for a new room: to the right of everything already on the plan */
export function nextFreeSpot(rooms) {
  if (!rooms.length) return { x: 0, z: 0 };
  const maxX = Math.max(...rooms.map((r) => rectOf(r).x1));
  const minZ = Math.min(...rooms.map((r) => rectOf(r).z0));
  return { x: r2(maxX + GAP), z: r2(minZ) };
}

export function homeBounds(rooms) {
  if (!rooms.length) return { x0: 0, x1: 1, z0: 0, z1: 1, w: 1, d: 1, cx: 0.5, cz: 0.5 };
  const rs = rooms.map(rectOf);
  const b = { x0: Math.min(...rs.map((r) => r.x0)) - WALL_T, x1: Math.max(...rs.map((r) => r.x1)) + WALL_T, z0: Math.min(...rs.map((r) => r.z0)) - WALL_T, z1: Math.max(...rs.map((r) => r.z1)) + WALL_T };
  return { ...b, w: b.x1 - b.x0, d: b.z1 - b.z0, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2 };
}

/** plan position → 3D world position of a room's centre (the whole home is centred on the origin) */
export function roomOffset(room, bounds) {
  const R = rectOf(room);
  return [(R.x0 + R.x1) / 2 - bounds.cx, 0, (R.z0 + R.z1) / 2 - bounds.cz];
}

// ── floor plan from the AI floor-plan tool → 3D home ──────────────────

const TYPE_FROM_PLAN = {
  living: 'living', kitchen: 'kitchen', dining: 'dining', bedroom: 'bedroom', bathroom: 'bathroom', toilet: 'bathroom',
  hallway: 'hallway', entry: 'hallway', office: 'office', storage: 'utility', laundry: 'utility', utility: 'utility',
  balcony: 'utility', garage: 'utility', other: 'utility',
};

/**
 * plan = {rooms: [{id, name, type, x, y, w, h}], openings: [{kind, x, y, length, orientation}]} (metres, y down)
 * Rooms are drawn wall-centre to wall-centre, so each is shrunk by one wall thickness to fit the 3D walls.
 * Doors that lie on the line between two rooms become connections; rooms without any detected door
 * are joined to a neighbouring hallway or living room so every room can be reached.
 */
export function homeFromFloorPlan(plan, { furnished = true, maxRooms = 16 } = {}) {
  const src = (plan.rooms || []).filter((r) => r.w >= 1.4 && r.h >= 1.4).slice(0, maxRooms);
  const rooms = [];
  src.forEach((r) => {
    const type = TYPE_FROM_PLAN[r.type] || 'utility';
    const params = buildParams({ width: r.w - GAP, length: r.h - GAP, doorWall: type === 'hallway' ? 'front' : 'none', windowsBack: 0, windowsFront: 0, windowsLeft: 0, windowsRight: 0 }, type);
    const room = buildRoom(type, { name: (r.name || '').trim().slice(0, 60) || undefined, furnished, rooms, params });
    rooms.push({ ...room, plan: { x: r2(r.x + WALL_T), z: r2(r.y + WALL_T) } });
  });

  // windows from the plan: an opening of kind window on a room's outer edge
  (plan.openings || []).filter((o) => o.kind === 'window').forEach((o) => {
    rooms.forEach((room, k) => {
      const s = src[k];
      const horiz = o.orientation !== 'vertical';
      const near = (a, b) => Math.abs(a - b) < 0.25;
      const along = horiz ? [o.x, o.x + o.length] : [o.y, o.y + o.length];
      const within = horiz ? along[0] >= s.x - 0.1 && along[1] <= s.x + s.w + 0.1 : along[0] >= s.y - 0.1 && along[1] <= s.y + s.h + 0.1;
      if (!within) return;
      const key = horiz ? (near(o.y, s.y) ? 'windowsBack' : near(o.y, s.y + s.h) ? 'windowsFront' : null)
        : (near(o.x, s.x) ? 'windowsLeft' : near(o.x, s.x + s.w) ? 'windowsRight' : null);
      if (key) rooms[k] = { ...rooms[k], params: { ...rooms[k].params, [key]: Math.min(3, rooms[k].params[key] + 1) } };
    });
  });

  const connections = [];
  const pairKey = (a, b) => [a, b].sort().join('|');
  const seen = new Set();
  const tryConnect = (a, b, offset = 0) => {
    const k = pairKey(a.id, b.id);
    if (seen.has(k) || !sharedWall(a, b)) return false;
    seen.add(k);
    connections.push({ id: newId('c'), a: a.id, b: b.id, offset, kind: 'door' });
    return true;
  };
  (plan.openings || []).filter((o) => o.kind !== 'window').forEach((o) => {
    const cxp = o.orientation === 'vertical' ? o.x : o.x + o.length / 2;
    const czp = o.orientation === 'vertical' ? o.y + o.length / 2 : o.y;
    const touching = rooms.filter((room) => {
      const R = rectOf(room);
      return cxp >= R.x0 - GAP - 0.2 && cxp <= R.x1 + GAP + 0.2 && czp >= R.z0 - GAP - 0.2 && czp <= R.z1 + GAP + 0.2;
    });
    for (let i = 0; i < touching.length; i++) for (let j = i + 1; j < touching.length; j++) tryConnect(touching[i], touching[j]);
  });
  const hubs = rooms.filter((r) => r.type === 'hallway' || r.type === 'living');
  rooms.forEach((r) => {
    if (connections.some((c) => c.a === r.id || c.b === r.id)) return;
    const hub = hubs.find((h) => h.id !== r.id && sharedWall(h, r)) || rooms.find((o) => o.id !== r.id && sharedWall(o, r));
    if (hub) tryConnect(hub, r);
  });
  if (!rooms.some((r) => r.params.doorWall !== 'none') && rooms.length) {
    rooms[0] = { ...rooms[0], params: { ...rooms[0].params, doorWall: 'front' } };    // the home needs a way in
  }
  return { rooms, connections };
}
