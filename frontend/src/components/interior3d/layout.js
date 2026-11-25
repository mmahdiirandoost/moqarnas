/**
 * Room layout — everything the 3D model and the estimate need, computed from the room parameters.
 * Pure functions so they can be unit-tested.
 *
 * Coordinates: metres, room centred on the origin, floor at y = 0.
 *   x ∈ [-W/2, W/2]   (left → right)
 *   z ∈ [-L/2, L/2]   (back → front; the camera starts on the front side)
 *
 * Each wall has a local frame: local x runs along the wall, local +z points INTO the room,
 * and the inner face of the wall is at local z = 0.
 */

export const WALL_T = 0.15;
export const DOOR = { w: 0.9, h: 2.1 };
export const SKIRTING_H = 0.1;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r3 = (v) => Math.round(v * 1000) / 1000;

/** window sill and height for a room type, kept below the ceiling */
export function windowSpec(roomType, H) {
  const spec = roomType === 'bathroom' ? { sill: 1.3, h: 0.8 }
    : roomType === 'kitchen' ? { sill: 1.05, h: 1.2 }
      : { sill: 0.85, h: 1.45 };
  return { sill: spec.sill, h: Math.max(0.5, Math.min(spec.h, H - 0.25 - spec.sill)) };
}

/** where the tile band sits: kitchen = splashback on the back wall, bathroom = tiling on every wall */
export function tileSpec(roomType, H) {
  if (roomType === 'kitchen') return { walls: ['back'], y0: 0.92, y1: Math.min(1.5, H - 0.3) };
  if (roomType === 'bathroom') return { walls: ['back', 'front', 'left', 'right'], y0: 0, y1: Math.min(1.2, H - 0.3) };
  return null;
}

/** parts of [-span/2, span/2] not covered by any of the [x0, x1] blocks */
export function freeIntervals(span, blocks) {
  let free = [[-span / 2, span / 2]];
  blocks.forEach(([b0, b1]) => {
    const next = [];
    free.forEach(([a0, a1]) => {
      if (b1 <= a0 || b0 >= a1) { next.push([a0, a1]); return; }
      if (b0 > a0) next.push([a0, b0]);
      if (b1 < a1) next.push([b1, a1]);
    });
    free = next;
  });
  return free.filter(([a0, a1]) => a1 - a0 > 0.02);
}

/** spread `count` windows of width `ww` over the free intervals; returns centre positions (fewer if they do not fit) */
export function placeWindows(intervals, count, ww) {
  const need = ww + 0.3;                               // window + some wall on each side
  const caps = intervals.map(([a, b]) => Math.max(0, Math.floor((b - a) / need)));
  const n = Math.min(count, caps.reduce((s, c) => s + c, 0));
  if (!n) return [];
  const total = intervals.reduce((s, [a, b], i) => s + (caps[i] ? b - a : 0), 0);
  const per = intervals.map(([a, b], i) => (caps[i] ? Math.min(caps[i], Math.round((n * (b - a)) / total)) : 0));
  let diff = n - per.reduce((s, c) => s + c, 0);
  for (let i = 0; diff !== 0 && i < 50; i++) {        // fix rounding so exactly n windows are placed
    const k = i % per.length;
    if (diff > 0 && per[k] < caps[k]) { per[k]++; diff--; } else if (diff < 0 && per[k] > 0) { per[k]--; diff++; }
  }
  const out = [];
  intervals.forEach(([a, b], i) => {
    for (let j = 0; j < per[i]; j++) out.push(r3(a + ((j + 0.5) * (b - a)) / per[i]));
  });
  return out;
}

/**
 * links (optional, from the home floor plan — see plan.js):
 *   doors: [{ wall, cx, leaf, id }]   doorways to connected rooms (leaf: this side draws the door leaf)
 *   solid: { wall: [[x0, x1]] }        parts of a wall shared with a neighbour — no windows there
 */
export function computeRoomLayout(params, roomType = 'living', links = null) {
  const W = params.width; const L = params.length; const H = params.height; const T = WALL_T;
  const win = windowSpec(roomType, H);
  const ww = params.windowWidth;

  const base = {
    back: { span: W, geoSpan: W + 2 * T, frame: { pos: [0, 0, -L / 2], rotY: 0 }, normal: [0, 0, -1], surface: 'accentWall', count: params.windowsBack },
    front: { span: W, geoSpan: W + 2 * T, frame: { pos: [0, 0, L / 2], rotY: Math.PI }, normal: [0, 0, 1], surface: 'walls', count: params.windowsFront },
    left: { span: L, geoSpan: L, frame: { pos: [-W / 2, 0, 0], rotY: Math.PI / 2 }, normal: [-1, 0, 0], surface: 'walls', count: params.windowsLeft },
    right: { span: L, geoSpan: L, frame: { pos: [W / 2, 0, 0], rotY: -Math.PI / 2 }, normal: [1, 0, 0], surface: 'walls', count: params.windowsRight },
  };

  const walls = {};
  let door = null;
  let windowCount = 0;
  let doorCount = 0;
  const dh = Math.min(DOOR.h, H - 0.2);
  Object.entries(base).forEach(([id, w]) => {
    const openings = [];
    const blocks = [];
    const linkDoors = ((links && links.doors) || []).filter((d) => d.wall === id);
    linkDoors.forEach((d) => {
      const cx = r3(clamp(d.cx, -w.span / 2 + DOOR.w / 2 + 0.05, w.span / 2 - DOOR.w / 2 - 0.05));
      openings.push({ kind: 'door', cx, w: DOOR.w, h: dh, y0: 0, leaf: d.leaf !== false, link: d.id });
      blocks.push([cx - DOOR.w / 2 - 0.25, cx + DOOR.w / 2 + 0.25]);
      if (d.leaf !== false) doorCount += 1;
    });
    if (params.doorWall === id) {
      const room = Math.max(0, w.span / 2 - DOOR.w / 2 - 0.12);
      const cx = r3(clamp(params.doorPos, -1, 1) * room);
      // a doorway to a neighbouring room takes priority over the room's own door at the same spot
      if (!linkDoors.some((d) => Math.abs(d.cx - cx) < DOOR.w + 0.1)) {
        door = { wall: id, cx, w: DOOR.w, h: dh };
        openings.push({ kind: 'door', cx, w: DOOR.w, h: dh, y0: 0, leaf: true });
        blocks.push([cx - DOOR.w / 2 - 0.25, cx + DOOR.w / 2 + 0.25]);
        doorCount += 1;
      }
    }
    ((links && links.solid && links.solid[id]) || []).forEach(([a, b]) => blocks.push([a, b]));
    placeWindows(freeIntervals(w.span, blocks), w.count, ww).forEach((cx) => {
      openings.push({ kind: 'window', cx, w: ww, h: win.h, y0: win.sill });
    });
    windowCount += openings.filter((o) => o.kind === 'window').length;
    openings.sort((a, b) => a.cx - b.cx);
    walls[id] = { id, ...w, openings };
  });

  // skirting runs along every wall except across the door; bathrooms are tiled instead
  const skirting = [];
  if (roomType !== 'bathroom') {
    Object.values(walls).forEach((w) => {
      const blocks = w.openings.filter((o) => o.kind === 'door').map((o) => [o.cx - o.w / 2 - 0.06, o.cx + o.w / 2 + 0.06]);
      freeIntervals(w.span, blocks).forEach(([x0, x1]) => skirting.push({ wall: w.id, x0: r3(x0), x1: r3(x1) }));
    });
  }

  // tiles: a band on some walls, interrupted wherever a door or window crosses it
  const tiles = [];
  const ts = tileSpec(roomType, H);
  if (ts) {
    ts.walls.forEach((wid) => {
      const w = walls[wid];
      const blocks = w.openings
        .filter((o) => o.y0 < ts.y1 && o.y0 + o.h > ts.y0)
        .map((o) => [o.cx - o.w / 2 - 0.04, o.cx + o.w / 2 + 0.04]);
      freeIntervals(w.span, blocks).forEach(([x0, x1]) => tiles.push({ wall: wid, x0: r3(x0), x1: r3(x1), y0: ts.y0, y1: ts.y1 }));
    });
  }

  return { W, L, H, T, walls, door, doorCount, windowCount, win, skirting, tiles };
}

/** world position of a point given in a wall's local frame (x along the wall, z into the room) */
export function wallToWorld(wall, x, z = 0) {
  const [px, , pz] = wall.frame.pos; const a = wall.frame.rotY;
  return [px + x * Math.cos(a) + z * Math.sin(a), pz - x * Math.sin(a) + z * Math.cos(a)];
}

/**
 * Extruded wall (inner face at z = 0 after the caller shifts it by -T) with every door cut as a notch
 * in the bottom edge and every window as a hole. Openings are sorted by cx and must not overlap.
 */
export function wallOutlinePoints(span, H, openings) {
  const s = span / 2;
  const pts = [[-s, 0]];
  openings.filter((o) => o.y0 <= 0.001).forEach((o) => {
    const a = Math.max(-s + 0.01, o.cx - o.w / 2); const b = Math.min(s - 0.01, o.cx + o.w / 2);
    pts.push([a, 0], [a, o.h], [b, o.h], [b, 0]);
  });
  pts.push([s, 0], [s, H], [-s, H]);
  return pts;
}
