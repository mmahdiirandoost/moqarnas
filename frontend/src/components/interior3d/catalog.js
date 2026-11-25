/**
 * Everything the interior designer lets the user pick from (furniture is in ./furniture.js).
 *
 *  ROOM_TYPES – the parts of the home a room can be (living room, kitchen, bathroom…)
 *  SURFACES   – the parts of a room a material can be assigned to
 *  MATERIALS  – the material list with an INDICATIVE supply+install price per unit
 *  STYLES     – one-click material schemes for the current room
 *
 * Material `size` is the real-world size in metres covered by one texture tile.
 * `unit` says how the price is counted: per m² (floors, walls), per metre (skirting) or per piece (doors, windows).
 */

export const ROOM_TYPES = [
  { id: 'living', label: 'Living room', emoji: '🛋️' },
  { id: 'bedroom', label: 'Bedroom', emoji: '🛏️' },
  { id: 'kitchen', label: 'Kitchen', emoji: '🍳' },
  { id: 'bathroom', label: 'Bathroom', emoji: '🛁' },
  { id: 'dining', label: 'Dining room', emoji: '🍽️' },
  { id: 'office', label: 'Home office', emoji: '💻' },
  { id: 'kids', label: 'Kids room', emoji: '🧸' },
  { id: 'hallway', label: 'Hallway', emoji: '🚪' },
  { id: 'utility', label: 'Utility & storage', emoji: '🧺' },
];
export const ROOM_TYPE_IDS = ROOM_TYPES.map((r) => r.id);
export const roomTypeInfo = (id) => ROOM_TYPES.find((r) => r.id === id) || ROOM_TYPES[0];

export const SURFACES = [
  { id: 'floor', label: 'Floor', hint: 'The whole floor of the room' },
  { id: 'walls', label: 'Walls', hint: 'Front, left and right walls' },
  { id: 'accentWall', label: 'Feature wall', hint: 'The back wall — give it a different finish' },
  { id: 'ceiling', label: 'Ceiling', hint: 'Seen from inside the room (eye-level view)' },
  { id: 'skirting', label: 'Skirting boards', hint: 'Along the bottom of every wall' },
  { id: 'door', label: 'Door', hint: 'Room door and its frame' },
  { id: 'windows', label: 'Window frames', hint: 'Every window in this room' },
  { id: 'backsplash', label: 'Wall tiles', hint: 'Kitchen splashback / bathroom wall tiling' },
];
export const SURFACE_IDS = SURFACES.map((s) => s.id);

/** which surfaces a room of this type has */
export function activeSurfaces(roomType) {
  return SURFACES.filter((s) => {
    if (s.id === 'backsplash') return roomType === 'kitchen' || roomType === 'bathroom';
    if (s.id === 'skirting') return roomType !== 'bathroom';   // bathrooms are tiled down to the floor
    return true;
  });
}

export const UNIT_LABEL = { m2: 'm²', m: 'm', pc: 'pc' };

const m = (o) => ({ rough: 0.85, metal: 0, size: [1, 1], tintable: false, unit: 'm2', uses: [], ...o });

const WALL_USES = ['walls', 'accentWall'];

export const MATERIALS = [
  // ── Flooring ────────────────────────────────────────────────────────
  m({ id: 'oak_plank', name: 'Oak planks', group: 'Wood flooring', gen: 'wood', opts: { horizontal: true, planks: 6 }, base: '#b98a5a', size: [1.6, 1.1], rough: 0.6, price: 65, uses: ['floor'] }),
  m({ id: 'walnut_plank', name: 'Walnut planks', group: 'Wood flooring', gen: 'wood', opts: { horizontal: true, planks: 6 }, base: '#6b4a32', size: [1.6, 1.1], rough: 0.55, price: 85, uses: ['floor'] }),
  m({ id: 'herringbone_oak', name: 'Herringbone parquet', group: 'Wood flooring', gen: 'herringbone', base: '#b58552', size: [0.72, 0.72], rough: 0.5, price: 95, uses: ['floor'] }),
  m({ id: 'whitewash_plank', name: 'Whitewashed oak', group: 'Wood flooring', gen: 'wood', opts: { horizontal: true, planks: 6 }, base: '#d8cbb6', size: [1.6, 1.1], rough: 0.6, price: 70, uses: ['floor'] }),
  m({ id: 'laminate_grey', name: 'Grey laminate', group: 'Laminate & vinyl', gen: 'wood', opts: { horizontal: true, planks: 5 }, base: '#a59d92', size: [1.3, 1.0], rough: 0.5, price: 30, uses: ['floor'] }),
  m({ id: 'vinyl_plank', name: 'Vinyl plank (LVT)', group: 'Laminate & vinyl', gen: 'wood', opts: { horizontal: true, planks: 5 }, base: '#c8b59a', size: [1.3, 1.0], rough: 0.45, price: 28, uses: ['floor'] }),
  m({ id: 'carpet_beige', name: 'Wool carpet, beige', group: 'Carpet', gen: 'carpet', base: '#cbbda5', size: [1, 1], rough: 1, price: 35, uses: ['floor'] }),
  m({ id: 'carpet_grey', name: 'Wool carpet, grey', group: 'Carpet', gen: 'carpet', base: '#7d8088', size: [1, 1], rough: 1, price: 35, uses: ['floor'] }),
  m({ id: 'tile_light', name: 'Large porcelain, light', group: 'Tiles & stone', gen: 'tiles', opts: { cols: 2, rows: 2 }, base: '#e8e4dc', size: [1.2, 1.2], rough: 0.35, price: 55, uses: ['floor', 'backsplash'] }),
  m({ id: 'tile_dark', name: 'Large porcelain, anthracite', group: 'Tiles & stone', gen: 'tiles', opts: { cols: 2, rows: 2 }, base: '#4b4b4d', size: [1.2, 1.2], rough: 0.35, price: 55, uses: ['floor', 'backsplash'] }),
  m({ id: 'tile_checker', name: 'Checkerboard tile', group: 'Tiles & stone', gen: 'tiles', opts: { cols: 4, rows: 4, var: 0, checker: '#2d2f33' }, base: '#efece6', size: [1.2, 1.2], rough: 0.3, price: 75, tintable: true, uses: ['floor'] }),
  m({ id: 'marble_white', name: 'Carrara marble', group: 'Tiles & stone', gen: 'marble', base: '#ecebe7', size: [1.4, 1.4], rough: 0.15, price: 140, uses: ['floor', 'backsplash', 'accentWall'] }),
  m({ id: 'terrazzo', name: 'Terrazzo', group: 'Tiles & stone', gen: 'terrazzo', base: '#d9d3c7', size: [1, 1], rough: 0.3, price: 110, uses: ['floor', 'backsplash'] }),
  m({ id: 'concrete_polished', name: 'Polished concrete', group: 'Tiles & stone', gen: 'concrete', base: '#a8a7a3', size: [2, 2], rough: 0.4, price: 70, uses: ['floor', 'accentWall', 'ceiling'] }),

  // ── Wall finishes ───────────────────────────────────────────────────
  m({ id: 'paint_matte', name: 'Matt emulsion paint', group: 'Paint', gen: 'flat', base: '#f1ede6', size: [1, 1], tintable: true, rough: 0.95, price: 12, uses: [...WALL_USES, 'ceiling'] }),
  m({ id: 'paint_satin', name: 'Washable satin paint', group: 'Paint', gen: 'flat', base: '#e9e4da', size: [1, 1], tintable: true, rough: 0.6, price: 16, uses: WALL_USES }),
  m({ id: 'limewash', name: 'Limewash', group: 'Paint', gen: 'stucco', base: '#e6dccb', size: [1.5, 1.5], tintable: true, price: 28, uses: [...WALL_USES, 'ceiling'] }),
  m({ id: 'wallpaper_stripe', name: 'Striped wallpaper', group: 'Wallpaper & panelling', gen: 'stripes', base: '#dfe5dc', size: [0.6, 1], tintable: true, price: 35, uses: WALL_USES }),
  m({ id: 'wall_panel_white', name: 'Painted wall panelling', group: 'Wallpaper & panelling', gen: 'boardBatten', base: '#f3f1ec', size: [0.8, 1], tintable: true, price: 60, uses: WALL_USES }),
  m({ id: 'wood_slat', name: 'Oak slat panels', group: 'Wallpaper & panelling', gen: 'wood', opts: { planks: 10 }, base: '#a87a4f', size: [0.9, 1.2], rough: 0.6, price: 90, uses: [...WALL_USES, 'ceiling'] }),
  m({ id: 'brick_exposed', name: 'Exposed brick', group: 'Brick & concrete', gen: 'brick', base: '#a3503a', size: [0.45, 0.6], bump: 1.2, price: 85, uses: WALL_USES }),
  m({ id: 'brick_white', name: 'Painted brick', group: 'Brick & concrete', gen: 'brick', base: '#ece8df', size: [0.45, 0.6], bump: 1.0, tintable: true, price: 70, uses: WALL_USES }),
  m({ id: 'concrete_wall', name: 'Micro-cement', group: 'Brick & concrete', gen: 'concrete', base: '#b4b1aa', size: [2, 2], price: 75, uses: [...WALL_USES, 'backsplash'] }),
  m({ id: 'acoustic_tile', name: 'Acoustic ceiling tiles', group: 'Ceiling', gen: 'tiles', opts: { cols: 2, rows: 2, grout: 0.02 }, base: '#efeeea', size: [1.2, 1.2], price: 40, uses: ['ceiling'] }),

  // ── Wall tiles (splashback / bathroom) ──────────────────────────────
  m({ id: 'subway_white', name: 'White metro tiles', group: 'Wall tiles', gen: 'brick', opts: { mortar: '#d9d7d2', cols: 2, rows: 8 }, base: '#f6f5f2', size: [0.3, 0.6], rough: 0.2, price: 90, uses: ['backsplash'] }),
  m({ id: 'subway_green', name: 'Sage metro tiles', group: 'Wall tiles', gen: 'brick', opts: { mortar: '#d9d7d2', cols: 2, rows: 8 }, base: '#7f9b86', size: [0.3, 0.6], rough: 0.2, price: 95, uses: ['backsplash'] }),
  m({ id: 'mosaic_blue', name: 'Blue mosaic', group: 'Wall tiles', gen: 'tiles', opts: { cols: 8, rows: 8, var: 0.12, grout: 0.06 }, base: '#6f9fb3', size: [0.4, 0.4], rough: 0.2, price: 120, uses: ['backsplash'] }),
  m({ id: 'zellige_white', name: 'Zellige, handmade', group: 'Wall tiles', gen: 'tiles', opts: { cols: 4, rows: 4, var: 0.1 }, base: '#efe9df', size: [0.4, 0.4], rough: 0.15, price: 160, uses: ['backsplash'] }),

  // ── Skirting (per metre) ────────────────────────────────────────────
  m({ id: 'skirt_white', name: 'Painted MDF skirting', group: 'Skirting', gen: 'flat', base: '#f4f2ee', size: [1, 0.12], tintable: true, unit: 'm', price: 14, uses: ['skirting'] }),
  m({ id: 'skirt_oak', name: 'Solid oak skirting', group: 'Skirting', gen: 'wood', opts: { horizontal: true, planks: 1 }, base: '#b98a5a', size: [1, 0.12], unit: 'm', price: 24, uses: ['skirting'] }),
  m({ id: 'skirt_metal', name: 'Black aluminium skirting', group: 'Skirting', gen: 'metalPanel', base: '#25272a', size: [1, 0.12], metal: 0.7, rough: 0.4, unit: 'm', price: 30, uses: ['skirting'] }),

  // ── Doors (per piece) ───────────────────────────────────────────────
  m({ id: 'door_white_panel', name: 'Painted panel door', group: 'Doors', gen: 'doorPanels', base: '#f2f0eb', size: [0.9, 2.1], tintable: true, unit: 'pc', price: 450, uses: ['door'] }),
  m({ id: 'door_oak', name: 'Solid oak door', group: 'Doors', gen: 'wood', opts: { planks: 4 }, base: '#a87a4f', size: [0.9, 2.1], rough: 0.6, unit: 'pc', price: 650, uses: ['door'] }),
  m({ id: 'door_flush', name: 'Flush slab door', group: 'Doors', gen: 'flat', base: '#5a6168', size: [0.9, 2.1], tintable: true, rough: 0.5, unit: 'pc', price: 380, uses: ['door'] }),
  m({ id: 'door_black_metal', name: 'Black steel door', group: 'Doors', gen: 'metalPanel', base: '#25272a', size: [0.9, 2.1], metal: 0.7, rough: 0.4, unit: 'pc', price: 900, uses: ['door'] }),

  // ── Windows (per piece) ─────────────────────────────────────────────
  m({ id: 'win_white', name: 'White uPVC window', group: 'Windows', gen: 'flat', base: '#f4f2ee', size: [1, 1], rough: 0.5, unit: 'pc', price: 600, uses: ['windows'] }),
  m({ id: 'win_black_alu', name: 'Black aluminium window', group: 'Windows', gen: 'metalPanel', base: '#25272a', size: [1, 1], metal: 0.7, rough: 0.4, unit: 'pc', price: 850, uses: ['windows'] }),
  m({ id: 'win_oak', name: 'Oak timber window', group: 'Windows', gen: 'wood', opts: { planks: 2 }, base: '#a87a4f', size: [1, 1], rough: 0.6, unit: 'pc', price: 950, uses: ['windows'] }),
];

const BY_ID = Object.fromEntries(MATERIALS.map((x) => [x.id, x]));
export const getMaterial = (id) => BY_ID[id] || null;

/** materials that can be used on a surface, grouped for the picker */
export function materialsForSurface(surfaceId) {
  const groups = [];
  MATERIALS.filter((x) => x.uses.includes(surfaceId)).forEach((mat) => {
    let g = groups.find((x) => x.name === mat.group);
    if (!g) { g = { name: mat.group, items: [] }; groups.push(g); }
    g.items.push(mat);
  });
  return groups;
}

/** quick paint colours offered for tintable materials and furniture */
export const TINT_PALETTE = [
  '#f4f2ee', '#efe6d8', '#e3d5c0', '#d8d2c4', '#b9b3a6', '#8d9399', '#5a6168', '#2d2f33',
  '#dfe5dc', '#9cb39b', '#5f7f6b', '#2f5d50', '#1f3a5f', '#6f8fb0', '#c4694a', '#a0522d',
  '#e7c6b5', '#c9a227', '#6b2d2d', '#3b2f2a',
];

// ── defaults per room type ────────────────────────────────────────────

const mat = (material, tint = '') => ({ material, tint });

export const DEFAULT_MATERIALS = {
  floor: mat('oak_plank'),
  walls: mat('paint_matte'),
  accentWall: mat('paint_matte', '#9cb39b'),
  ceiling: mat('paint_matte', '#f7f5f0'),
  skirting: mat('skirt_white'),
  door: mat('door_white_panel'),
  windows: mat('win_white'),
  backsplash: mat('subway_white'),
};

export const ROOM_DEFAULTS = {
  living: { params: { width: 5.5, length: 4.5 }, materials: {} },
  bedroom: { params: { width: 4.2, length: 4, height: 2.6, windowsBack: 1, windowWidth: 1.6 }, materials: { floor: mat('carpet_beige'), accentWall: mat('wallpaper_stripe', '#dfe5dc') } },
  kitchen: { params: { width: 4.4, length: 3.6, windowsBack: 0, windowsLeft: 1, doorWall: 'right', doorPos: 0 }, materials: { floor: mat('tile_light'), accentWall: mat('paint_satin'), backsplash: mat('subway_white') } },
  bathroom: { params: { width: 2.8, length: 2.4, height: 2.5, windowsBack: 1, windowWidth: 0.8, doorWall: 'front', doorPos: 0.5 }, materials: { floor: mat('tile_dark'), walls: mat('paint_satin'), accentWall: mat('paint_satin'), backsplash: mat('tile_light') } },
  dining: { params: { width: 4.4, length: 4, windowsBack: 2 }, materials: { floor: mat('herringbone_oak'), accentWall: mat('wall_panel_white', '#5f7f6b') } },
  office: { params: { width: 3.4, length: 3.2, windowsBack: 1, windowWidth: 1.6 }, materials: { floor: mat('vinyl_plank'), accentWall: mat('wood_slat') } },
  kids: { params: { width: 3.6, length: 3.4, windowsBack: 1 }, materials: { floor: mat('laminate_grey'), accentWall: mat('paint_matte', '#e7c6b5') } },
  hallway: { params: { width: 4.5, length: 1.8, windowsBack: 0, doorWall: 'left', doorPos: 0 }, materials: { floor: mat('tile_checker'), accentWall: mat('paint_matte', '#1f3a5f') } },
  utility: { params: { width: 2.6, length: 2.2, windowsBack: 0 }, materials: { floor: mat('vinyl_plank'), accentWall: mat('paint_satin') } },
};

export const DEFAULT_PARAMS = {
  width: 5, length: 4.5, height: 2.7,
  doorWall: 'front', doorPos: 0.5,
  windowsFront: 0, windowsBack: 2, windowsLeft: 0, windowsRight: 0, windowWidth: 1.2,
  lightsOn: true, timeOfDay: 14,
};

export const PARAM_LIMITS = {
  width: [2, 12, 0.1], length: [2, 12, 0.1], height: [2.2, 4, 0.05], doorPos: [-1, 1, 0.05],
  windows: [0, 3, 1], windowWidth: [0.6, 2.4, 0.1], timeOfDay: [6, 21, 0.5],
};

export const WALL_IDS = ['front', 'back', 'left', 'right'];
export const DOOR_WALL_IDS = [...WALL_IDS, 'none'];   // 'none': only reached through a connected room

// ── style schemes (materials only — furniture stays) ──────────────────

export const STYLES = [
  {
    id: 'scandi', name: 'Scandinavian', emoji: '🌿', description: 'Pale oak, white walls and a sage feature wall.',
    materials: { floor: mat('whitewash_plank'), walls: mat('paint_matte', '#f4f2ee'), accentWall: mat('paint_matte', '#9cb39b'), ceiling: mat('paint_matte', '#f7f5f0'), skirting: mat('skirt_white'), door: mat('door_white_panel'), windows: mat('win_white'), backsplash: mat('subway_white') },
  },
  {
    id: 'industrial', name: 'Industrial loft', emoji: '🏭', description: 'Exposed brick, concrete floor and black steel.',
    materials: { floor: mat('concrete_polished'), walls: mat('paint_matte', '#d8d2c4'), accentWall: mat('brick_exposed'), ceiling: mat('concrete_polished'), skirting: mat('skirt_metal'), door: mat('door_black_metal'), windows: mat('win_black_alu'), backsplash: mat('concrete_wall') },
  },
  {
    id: 'classic', name: 'Classic elegance', emoji: '🏛️', description: 'Herringbone parquet with painted panelling.',
    materials: { floor: mat('herringbone_oak'), walls: mat('paint_matte', '#efe6d8'), accentWall: mat('wall_panel_white', '#1f3a5f'), ceiling: mat('paint_matte', '#f7f5f0'), skirting: mat('skirt_white'), door: mat('door_white_panel'), windows: mat('win_white'), backsplash: mat('zellige_white') },
  },
  {
    id: 'japandi', name: 'Japandi', emoji: '🍵', description: 'Warm limewash, oak slats and soft neutrals.',
    materials: { floor: mat('oak_plank'), walls: mat('limewash', '#e6dccb'), accentWall: mat('wood_slat'), ceiling: mat('limewash', '#efe9df'), skirting: mat('skirt_oak'), door: mat('door_oak'), windows: mat('win_oak'), backsplash: mat('terrazzo') },
  },
  {
    id: 'luxury', name: 'Marble luxe', emoji: '✨', description: 'Marble, walnut and deep green.',
    materials: { floor: mat('marble_white'), walls: mat('paint_satin', '#e9e4da'), accentWall: mat('paint_satin', '#2f5d50'), ceiling: mat('paint_matte', '#f7f5f0'), skirting: mat('skirt_white'), door: mat('door_flush', '#2d2f33'), windows: mat('win_black_alu'), backsplash: mat('marble_white') },
  },
];

/** merge saved / preset materials over the defaults so every surface always has a valid material */
export function buildMaterials(partial = {}, roomType = 'living') {
  const base = { ...DEFAULT_MATERIALS, ...((ROOM_DEFAULTS[roomType] || {}).materials || {}) };
  const out = {};
  SURFACE_IDS.forEach((id) => {
    const want = partial && partial[id];
    const def = want && getMaterial(want.material);
    out[id] = def && def.uses.includes(id)
      ? { material: want.material, tint: def.tintable && want.tint ? want.tint : '' }
      : { ...base[id] };
  });
  return out;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** room size and openings with defaults; values are clamped to the allowed ranges */
export function buildParams(partial = {}, roomType = 'living') {
  const p = { ...DEFAULT_PARAMS, ...((ROOM_DEFAULTS[roomType] || {}).params || {}), ...(partial || {}) };
  const L = PARAM_LIMITS;
  return {
    width: clamp(num(p.width, 5), L.width[0], L.width[1]),
    length: clamp(num(p.length, 4.5), L.length[0], L.length[1]),
    height: clamp(num(p.height, 2.7), L.height[0], L.height[1]),
    doorWall: DOOR_WALL_IDS.includes(p.doorWall) ? p.doorWall : 'front',
    doorPos: clamp(num(p.doorPos, 0.5), -1, 1),
    windowsFront: clamp(Math.round(num(p.windowsFront, 0)), 0, 3),
    windowsBack: clamp(Math.round(num(p.windowsBack, 2)), 0, 3),
    windowsLeft: clamp(Math.round(num(p.windowsLeft, 0)), 0, 3),
    windowsRight: clamp(Math.round(num(p.windowsRight, 0)), 0, 3),
    windowWidth: clamp(num(p.windowWidth, 1.2), L.windowWidth[0], L.windowWidth[1]),
    lightsOn: p.lightsOn !== false,
    timeOfDay: clamp(num(p.timeOfDay, 14), L.timeOfDay[0], L.timeOfDay[1]),
  };
}

/** the material scheme of a style, keeping surfaces the style does not mention */
export function applyStyle(styleId, materials, roomType) {
  const s = STYLES.find((x) => x.id === styleId);
  return s ? buildMaterials({ ...materials, ...s.materials }, roomType) : materials;
}
