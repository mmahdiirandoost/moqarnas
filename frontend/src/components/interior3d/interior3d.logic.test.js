import {
  ROOM_TYPES, ROOM_TYPE_IDS, SURFACES, SURFACE_IDS, MATERIALS, STYLES, DEFAULT_MATERIALS, ROOM_DEFAULTS,
  getMaterial, materialsForSurface, buildMaterials, buildParams, applyStyle, activeSurfaces,
} from './catalog';
import { FURNITURE, CATEGORIES, ROOM_FURNITURE, getFurniture, filterFurniture, furnitureForKind } from './furniture';
import { computeRoomLayout, freeIntervals, placeWindows, wallToWorld, DOOR, WALL_T } from './layout';
import {
  buildRoom, findSpot, addFurniture, footprint, heightRange, clampToRoom, dragTo, resizeRoom, sanitizeRoom,
  roomFromAnalysis, nextRoomName,
} from './rooms';
import { computeQuantities, estimateRoom, estimateHome, priceList, unitPrice, quoteCsv } from './estimate';
import { cameraPreset, VIEW_NAMES, roomSunVector, daylight } from './views';
import { medianColour } from './photo';
import { PATTERN_NAMES } from '../exterior3d/patterns';
import { MODEL_NAMES } from './FurnitureModel';

const ID_RE = /^[a-z0-9_]{1,40}$/;   // the backend validates the same pattern
const KINDS = [
  'sofa', 'corner_sofa', 'armchair', 'coffee_table', 'side_table', 'tv_unit', 'tv', 'bookshelf', 'floor_lamp',
  'rug', 'plant', 'pendant_light', 'dining_table', 'dining_chair', 'sideboard', 'bed_double', 'bed_single',
  'bunk_bed', 'nightstand', 'wardrobe', 'dresser', 'desk', 'office_chair', 'kitchen_cabinet', 'wall_cabinet',
  'kitchen_sink', 'cooker', 'fridge', 'kitchen_island', 'bar_stool', 'bathtub', 'shower', 'toilet', 'vanity',
  'mirror', 'radiator', 'console_table', 'shoe_cabinet', 'toy_storage',
];   // = interior_schema.FURNITURE_KINDS on the backend

const boxOf = (room, p) => {
  const d = getFurniture(p.item); const { hx, hz } = footprint(d, p.rot); const [y0, y1] = heightRange(d, room.params.height);
  return { d, x0: p.x - hx, x1: p.x + hx, z0: p.z - hz, z1: p.z + hz, y0, y1 };
};
const collide = (a, b) => a.x0 < b.x1 - 0.011 && a.x1 > b.x0 + 0.011 && a.z0 < b.z1 - 0.011 && a.z1 > b.z0 + 0.011 && a.y0 < b.y1 && a.y1 > b.y0;
const inside = (room, p) => { const b = boxOf(room, p); return b.x0 >= -room.params.width / 2 - 1e-6 && b.x1 <= room.params.width / 2 + 1e-6 && b.z0 >= -room.params.length / 2 - 1e-6 && b.z1 <= room.params.length / 2 + 1e-6; };

// ── catalogue ─────────────────────────────────────────────────────────

describe('catalogue', () => {
  test('materials are well formed and priced', () => {
    const ids = new Set();
    MATERIALS.forEach((m) => {
      expect(ids.has(m.id)).toBe(false); ids.add(m.id);
      expect(m.id).toMatch(ID_RE);
      expect(m.price).toBeGreaterThan(0);
      expect(['m2', 'm', 'pc']).toContain(m.unit);
      expect(m.base).toMatch(/^#[0-9a-f]{6}$/i);
      expect(PATTERN_NAMES).toContain(m.gen);
      m.uses.forEach((u) => expect(SURFACE_IDS).toContain(u));
    });
  });

  test('units match the surface they are used on', () => {
    MATERIALS.forEach((m) => m.uses.forEach((u) => {
      const want = u === 'skirting' ? 'm' : (u === 'door' || u === 'windows') ? 'pc' : 'm2';
      expect(`${m.id}:${m.unit}`).toBe(`${m.id}:${want}`);
    }));
  });

  test('every surface has materials, and every room type has defaults and furniture', () => {
    SURFACE_IDS.forEach((s) => expect(materialsForSurface(s).flatMap((g) => g.items).length).toBeGreaterThan(2));
    ROOM_TYPE_IDS.forEach((t) => { expect(ROOM_DEFAULTS[t]).toBeDefined(); expect(ROOM_FURNITURE[t].length).toBeGreaterThan(2); });
    expect(ROOM_TYPES).toHaveLength(9);
  });

  test('defaults, room defaults and styles only use materials allowed on that surface', () => {
    const check = (map) => Object.entries(map).forEach(([surface, spec]) => {
      const def = getMaterial(spec.material);
      expect(def).not.toBeNull();
      expect(def.uses).toContain(surface);
      if (spec.tint) expect(def.tintable).toBe(true);
    });
    check(DEFAULT_MATERIALS);
    Object.values(ROOM_DEFAULTS).forEach((d) => check(d.materials));
    STYLES.forEach((s) => check(s.materials));
  });

  test('furniture is well formed, priced and drawable', () => {
    const ids = new Set();
    FURNITURE.forEach((f) => {
      expect(ids.has(f.id)).toBe(false); ids.add(f.id);
      expect(f.id).toMatch(ID_RE);
      expect(f.price).toBeGreaterThan(0);
      expect(f.size.every((v) => v > 0)).toBe(true);
      expect(CATEGORIES.map((c) => c.id)).toContain(f.category);
      expect(MODEL_NAMES).toContain(f.model);
      expect(f.color).toMatch(/^#[0-9a-f]{6}$/i);
      f.rooms.forEach((r) => expect(ROOM_TYPE_IDS).toContain(r));
      f.kinds.forEach((k) => expect(KINDS).toContain(k));
    });
    Object.values(ROOM_FURNITURE).flat().forEach(([id]) => expect(getFurniture(id)).not.toBeNull());
  });

  test('every AI furniture word maps to a catalogue item', () => {
    KINDS.forEach((k) => expect(furnitureForKind(k)).not.toBeNull());
  });

  test('furniture picker: filter by category and text, items for the room first', () => {
    expect(filterFurniture({ category: 'beds' }).every((f) => f.category === 'beds')).toBe(true);
    expect(filterFurniture({ query: 'sofa' }).map((f) => f.id)).toEqual(expect.arrayContaining(['sofa_3', 'sofa_corner']));
    const list = filterFurniture({ roomType: 'bathroom' });
    expect(list).toHaveLength(FURNITURE.length);
    expect(list[0].rooms).toContain('bathroom');
  });

  test('buildMaterials falls back for unknown or misplaced materials and drops tints on natural ones', () => {
    const m = buildMaterials({ floor: { material: 'nope' }, walls: { material: 'oak_plank' }, accentWall: { material: 'brick_exposed', tint: '#123456' } }, 'bedroom');
    expect(m.floor.material).toBe('carpet_beige');            // bedroom default
    expect(m.walls.material).toBe('paint_matte');             // oak planks are not allowed on walls
    expect(m.accentWall).toEqual({ material: 'brick_exposed', tint: '' });
    expect(Object.keys(m).sort()).toEqual([...SURFACE_IDS].sort());
  });

  test('buildParams clamps and fills defaults; applyStyle keeps the room valid', () => {
    const p = buildParams({ width: 40, height: 1, doorWall: 'ceiling', windowsBack: 9 }, 'kitchen');
    expect(p).toMatchObject({ width: 12, height: 2.2, doorWall: 'front', windowsBack: 3, length: 3.6 });
    const s = applyStyle('industrial', buildMaterials({}, 'living'), 'living');
    expect(s.accentWall.material).toBe('brick_exposed');
    expect(applyStyle('nope', s, 'living')).toBe(s);
  });

  test('wall tiles only exist in kitchens and bathrooms; bathrooms have no skirting', () => {
    expect(activeSurfaces('living').map((s) => s.id)).not.toContain('backsplash');
    expect(activeSurfaces('kitchen').map((s) => s.id)).toContain('backsplash');
    expect(activeSurfaces('bathroom').map((s) => s.id)).not.toContain('skirting');
    expect(activeSurfaces('bedroom')).toHaveLength(SURFACES.length - 1);
  });
});

// ── layout ────────────────────────────────────────────────────────────

describe('room layout', () => {
  test('free intervals and window spreading', () => {
    expect(freeIntervals(4, [[-0.5, 0.5]])).toEqual([[-2, -0.5], [0.5, 2]]);
    expect(placeWindows([[-2, 2]], 2, 1.2)).toEqual([-1, 1]);
    expect(placeWindows([[-1, 1]], 3, 1.2)).toHaveLength(1);          // only one fits in 2 m
    expect(placeWindows([[-0.5, 0.5]], 2, 1.2)).toEqual([]);
  });

  test('door and windows end up on the right walls without overlapping', () => {
    const params = buildParams({ width: 5, length: 4, windowsBack: 2, windowsLeft: 1, doorWall: 'left', doorPos: -0.5 });
    const L = computeRoomLayout(params, 'living');
    expect(L.door.wall).toBe('left');
    expect(L.walls.left.openings.map((o) => o.kind).sort()).toEqual(['door', 'window']);
    expect(L.walls.back.openings).toHaveLength(2);
    expect(L.windowCount).toBe(3);
    Object.values(L.walls).forEach((w) => {
      const xs = w.openings.map((o) => [o.cx - o.w / 2, o.cx + o.w / 2]).sort((a, b) => a[0] - b[0]);
      xs.forEach(([a, b], i) => { expect(a).toBeGreaterThanOrEqual(-w.span / 2); expect(b).toBeLessThanOrEqual(w.span / 2); if (i) expect(a).toBeGreaterThan(xs[i - 1][1]); });
      w.openings.forEach((o) => expect(o.y0 + o.h).toBeLessThanOrEqual(params.height));
    });
    expect(L.walls.back.surface).toBe('accentWall');
    expect(L.walls.front.surface).toBe('walls');
  });

  test('skirting stops at the door; kitchen splashback stops at windows', () => {
    const L = computeRoomLayout(buildParams({ width: 4, length: 3, doorWall: 'front', doorPos: 0, windowsBack: 1 }, 'kitchen'), 'kitchen');
    const front = L.skirting.filter((k) => k.wall === 'front');
    expect(front).toHaveLength(2);
    expect(front[0].x1).toBeLessThanOrEqual(-DOOR.w / 2);
    const tiles = L.tiles.filter((t) => t.wall === 'back');
    expect(tiles).toHaveLength(2);                                   // split by the window
    expect(L.tiles.every((t) => t.wall === 'back')).toBe(true);
    const bath = computeRoomLayout(buildParams({}, 'bathroom'), 'bathroom');
    expect(bath.skirting).toEqual([]);
    expect(new Set(bath.tiles.map((t) => t.wall)).size).toBe(4);
  });

  test('wall frames map local coordinates onto the right walls', () => {
    const L = computeRoomLayout(buildParams({ width: 6, length: 4 }), 'living');
    const close = (a, b) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));
    close(wallToWorld(L.walls.back, 1, 0.5), [1, -1.5]);
    close(wallToWorld(L.walls.front, 1, 0.5), [-1, 1.5]);
    close(wallToWorld(L.walls.left, 1, 0.5), [-2.5, -1]);
    close(wallToWorld(L.walls.right, 1, 0.5), [2.5, 1]);
    expect(L.walls.back.geoSpan).toBeCloseTo(6 + 2 * WALL_T);
  });
});

// ── placement ─────────────────────────────────────────────────────────

describe('furniture placement', () => {
  test('every default room is furnished with pieces that fit and do not collide', () => {
    ROOM_TYPE_IDS.forEach((type) => {
      const room = buildRoom(type);
      expect(room.furniture.length).toBe(ROOM_FURNITURE[type].length);
      const solid = room.furniture.filter((p) => !getFurniture(p.item).flat);
      room.furniture.forEach((p) => expect(inside(room, p)).toBe(true));
      const hinted = new Set(ROOM_FURNITURE[type].map(([, h], i) => (typeof h === 'object' ? i : -1)));
      solid.forEach((a, i) => solid.forEach((b, j) => {
        const ai = room.furniture.indexOf(a); const bi = room.furniture.indexOf(b);
        if (i < j && !hinted.has(ai) && !hinted.has(bi)) expect(`${type}:${a.item}/${b.item}:${collide(boxOf(room, a), boxOf(room, b))}`).toBe(`${type}:${a.item}/${b.item}:false`);
      }));
    });
  });

  test('wall pieces go against the requested wall and face into the room', () => {
    const empty = buildRoom('bedroom', { furnished: false });
    const bed = findSpot(empty, getFurniture('bed_double'), 'back');
    expect(bed.rot).toBe(0);
    expect(bed.z - 2.15 / 2).toBeCloseTo(-empty.params.length / 2, 1);
    const ward = findSpot(empty, getFurniture('wardrobe'), 'left');
    expect(ward.rot).toBe(90);
    expect(ward.x - 0.6 / 2).toBeCloseTo(-empty.params.width / 2, 1);
    const right = findSpot(empty, getFurniture('wardrobe'), 'right');
    expect(right.rot).toBe(-90);
  });

  test('nightstands land beside the bed, wall cabinets above the base units', () => {
    const bedroom = buildRoom('bedroom');
    const bed = bedroom.furniture.find((p) => p.item === 'bed_double');
    const stands = bedroom.furniture.filter((p) => p.item === 'nightstand');
    stands.forEach((s) => { expect(Math.abs(s.x - bed.x)).toBeCloseTo(1.7 / 2 + 0.25, 1); expect(s.z).toBeLessThan(0); });
    const kitchen = buildRoom('kitchen');
    const walls = kitchen.furniture.filter((p) => p.item === 'kitchen_wall');
    const fridge = kitchen.furniture.find((p) => p.item === 'fridge');
    walls.forEach((w) => expect(collide(boxOf(kitchen, w), boxOf(kitchen, fridge))).toBe(false));
    walls.forEach((w) => expect(boxOf(kitchen, w).y0).toBe(1.5));
  });

  test('the door swing is kept clear', () => {
    const room = buildRoom('living', { furnished: false });
    room.params = buildParams({ ...room.params, doorWall: 'back', doorPos: 0 }, 'living');
    const spot = findSpot(room, getFurniture('sofa_3'), 'back');
    expect(Math.abs(spot.x)).toBeGreaterThan(DOOR.w / 2 + 1.0);
  });

  test('explicit positions are kept but held inside the room', () => {
    const room = buildRoom('dining', { furnished: false });
    expect(findSpot(room, getFurniture('dining_chair'), { x: 0.5, z: 0.66, rot: 180 })).toEqual({ x: 0.5, z: 0.66, rot: 180 });
    const out = findSpot(room, getFurniture('dining_table'), { x: 99, z: -99, rot: 0 });
    expect(out.x).toBeCloseTo(room.params.width / 2 - 0.9, 5);
    expect(out.z).toBeCloseTo(-room.params.length / 2 + 0.45, 5);
  });

  test('footprint follows rotation; height ranges by mount', () => {
    const sofa = getFurniture('sofa_3');
    expect(footprint(sofa, 0)).toEqual({ hx: 1.1, hz: 0.475 });
    const r = footprint(sofa, 90);
    expect(r.hx).toBeCloseTo(0.475); expect(r.hz).toBeCloseTo(1.1);
    expect(heightRange(getFurniture('mirror'), 2.7)).toEqual([1.05, 1.95]);
    expect(heightRange(getFurniture('pendant'), 2.7)[1]).toBe(2.7);
    expect(clampToRoom({ width: 4, length: 4 }, sofa, 10, 10, 0)).toEqual({ x: 0.9, z: 1.53 });
  });

  test('dragging: floor pieces stay inside, wall pieces snap to the nearest wall', () => {
    const params = buildParams({ width: 4, length: 4 });
    const table = { uid: 'a', item: 'coffee_table', x: 0, z: 0, rot: 0, tint: '' };
    expect(dragTo(params, table, 5, -5)).toMatchObject({ x: 1.4, z: -1.7, rot: 0 });
    const mirror = { uid: 'b', item: 'mirror', x: 0, z: 0, rot: 0, tint: '' };
    expect(dragTo(params, mirror, 1.8, 0.4)).toMatchObject({ rot: -90, z: 0.4 });
    expect(dragTo(params, mirror, 1.8, 0.4).x).toBeCloseTo(2 - 0.03, 5);
    expect(dragTo(params, mirror, 0.3, 1.9)).toMatchObject({ rot: 180, x: 0.3 });
  });

  test('resizing moves pieces that stand against a wall along with it', () => {
    const room = buildRoom('bedroom');
    const bed = room.furniture.find((p) => p.item === 'bed_double');
    const bigger = resizeRoom(room, buildParams({ ...room.params, length: room.params.length + 1 }, 'bedroom'));
    const moved = bigger.furniture.find((p) => p.uid === bed.uid);
    expect(moved.z).toBeCloseTo(bed.z - 0.5, 5);
    const smaller = resizeRoom(room, buildParams({ ...room.params, width: 2.2, length: 2.2 }, 'bedroom'));
    smaller.furniture
      .filter((p) => { const { hx, hz } = footprint(getFurniture(p.item), p.rot); return 2 * hx <= 2.2 && 2 * hz <= 2.2; })   // a 2.4 m rug cannot fit
      .forEach((p) => expect(inside(smaller, p)).toBe(true));
  });

  test('addFurniture ignores unknown items; room names are unique', () => {
    const room = buildRoom('office', { furnished: false });
    expect(addFurniture(room, 'spaceship')).toBe(room);
    expect(addFurniture(room, 'desk').furniture).toHaveLength(1);
    expect(nextRoomName([{ name: 'Bedroom' }, { name: 'Bedroom 2' }], 'bedroom')).toBe('Bedroom 3');
    expect(nextRoomName([], 'kids')).toBe('Kids room');
  });

  test('sanitizeRoom repairs saved data', () => {
    const r = sanitizeRoom({
      id: 'bad id!', name: '  ', type: 'castle', params: { width: 100 },
      materials: { floor: { material: 'xxx' } },
      furniture: [{ uid: 'a', item: 'sofa_3', x: 50, z: 0, rot: 450, tint: '#ABCDEF' }, { uid: 'a', item: 'desk', x: 0, z: 0 }, { uid: 'z', item: 'ufo', x: 0, z: 0 }],
      photo: 'data:image/jpeg;base64,AA',
    }, 0);
    expect(r.type).toBe('living');
    expect(r.id).not.toBe('bad id!');
    expect(r.name).toBe('Living room');
    expect(r.params.width).toBe(12);
    expect(r.materials.floor.material).toBe('oak_plank');
    expect(r.furniture.map((p) => p.item)).toEqual(['sofa_3', 'desk']);
    expect(r.furniture[0]).toMatchObject({ rot: 90, tint: '#abcdef' });
    expect(r.furniture[0].x).toBeLessThanOrEqual(6);
    expect(new Set(r.furniture.map((p) => p.uid)).size).toBe(2);
    expect(r.photo).toBe('data:image/jpeg;base64,AA');
  });

  test('roomFromAnalysis applies type, size, finishes and furniture from a photo reading', () => {
    const room = buildRoom('living');
    const next = roomFromAnalysis(room, {
      room_type: 'bedroom', width_m: 4.2, length_m: 3.8, height_m: 2.6, wall_color: '#E7C6B5', floor: 'carpet',
      furniture: [{ kind: 'bed_double', count: 1 }, { kind: 'nightstand', count: 2 }, { kind: 'unknown', count: 1 }],
    });
    expect(next.type).toBe('bedroom');
    expect(next.params).toMatchObject({ width: 4.2, length: 3.8, height: 2.6 });
    expect(next.materials.walls).toEqual({ material: 'paint_matte', tint: '#e7c6b5' });
    expect(next.materials.floor.material).toBe('carpet_beige');
    expect(next.furniture.map((p) => p.item).sort()).toEqual(['bed_double', 'nightstand', 'nightstand']);
    expect(next.id).toBe(room.id);
  });
});

// ── estimate ──────────────────────────────────────────────────────────

describe('estimate', () => {
  test('quantities come from the layout', () => {
    const params = buildParams({ width: 5, length: 4, height: 2.5, windowsBack: 1, windowsLeft: 0, windowsRight: 0, windowsFront: 0, windowWidth: 1.2, doorWall: 'front' });
    const L = computeRoomLayout(params, 'living');
    const q = computeQuantities(L);
    const win = L.walls.back.openings[0];
    expect(q.floor).toBeCloseTo(20); expect(q.ceiling).toBeCloseTo(20);
    expect(q.accentWall).toBeCloseTo(5 * 2.5 - win.w * win.h);
    expect(q.walls).toBeCloseTo((5 + 4 + 4) * 2.5 - DOOR.w * L.door.h);
    expect(q.skirting).toBeCloseTo(2 * (5 + 4) - (DOOR.w + 0.12), 5);
    expect(q.door).toBe(1); expect(q.windows).toBe(1); expect(q.backsplash).toBe(0);
  });

  test('room cost = finishes × unit price + furniture, with the user’s own prices', () => {
    const room = buildRoom('living');
    const est = estimateRoom(room);
    const floor = est.surfaces.find((l) => l.id === 'floor');
    expect(floor.cost).toBeCloseTo(room.params.width * room.params.length * 65);
    expect(floor.unitLabel).toBe('m²');
    const sofa = est.furniture.find((l) => l.id === 'sofa_3');
    expect(sofa).toMatchObject({ qty: 1, unitPrice: 1450, cost: 1450 });
    expect(est.total).toBeCloseTo(est.materialsTotal + est.furnitureTotal);
    expect(est.surfaces.map((l) => l.id)).not.toContain('backsplash');

    const custom = estimateRoom(room, { oak_plank: 40, sofa_3: 999 });
    expect(custom.surfaces.find((l) => l.id === 'floor').unitPrice).toBe(40);
    expect(custom.furniture.find((l) => l.id === 'sofa_3').cost).toBe(999);
    expect(unitPrice(getMaterial('oak_plank'), { oak_plank: -5 })).toBe(65);   // invalid override ignored
  });

  test('home estimate sums every room; price list and CSV quote', () => {
    const rooms = [buildRoom('living'), buildRoom('kitchen'), buildRoom('bathroom')];
    const home = estimateHome(rooms);
    expect(home.rooms).toHaveLength(3);
    expect(home.total).toBeCloseTo(home.rooms.reduce((s, r) => s + r.total, 0));
    expect(home.rooms[1].surfaces.map((l) => l.id)).toContain('backsplash');

    const list = priceList({ fridge: 1200 });
    expect(list).toHaveLength(MATERIALS.length + FURNITURE.length);
    expect(list.find((r) => r.id === 'fridge')).toMatchObject({ price: 1200, listPrice: 1400, custom: true, unitLabel: 'pc' });
    expect(list.find((r) => r.id === 'skirt_oak').unitLabel).toBe('m');

    const csv = quoteCsv(rooms).split('\n');
    expect(csv[0]).toContain('Unit price');
    expect(csv.some((l) => l.startsWith('Kitchen,Furniture,Fridge freezer'))).toBe(true);
    expect(csv[csv.length - 1]).toContain(home.total.toFixed(2));
  });
});

// ── views & photo ─────────────────────────────────────────────────────

describe('views and photo helpers', () => {
  test('camera presets', () => {
    const p = buildParams({ width: 5, length: 4, height: 2.7 });
    VIEW_NAMES.forEach((v) => { const c = cameraPreset(v, p); expect(c.pos).toHaveLength(3); expect(c.target).toHaveLength(3); });
    const eye = cameraPreset('eye', p);
    expect(Math.abs(eye.pos[0])).toBeLessThan(2.5); expect(Math.abs(eye.pos[2])).toBeLessThan(2); expect(eye.pos[1]).toBeCloseTo(1.6);
    expect(cameraPreset('top', p).pos[1]).toBeGreaterThan(8);
  });

  test('sun comes from the window side; night is dark', () => {
    expect(roomSunVector(13)[2]).toBeLessThan(0);
    expect(daylight(13)).toBeGreaterThan(0.9);
    expect(daylight(21)).toBeLessThan(0.1);
  });

  test('median colour ignores outliers', () => {
    expect(medianColour([[250, 250, 250], [240, 240, 240], [10, 10, 10]])).toBe('#f0f0f0');
    expect(medianColour([])).toBeNull();
  });
});
