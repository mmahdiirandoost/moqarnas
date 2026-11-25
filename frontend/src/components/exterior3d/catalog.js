/**
 * Everything the exterior designer lets the user pick from.
 *
 *  SURFACES   – the parts of the building a material can be assigned to
 *  MATERIALS  – the material list (each one says which surfaces it can be used on)
 *  PRESETS    – one-click complete designs
 *
 * Material `size` is the real-world size in metres covered by one texture tile,
 * so brick looks like brick at any wall size. `price` is an INDICATIVE supply+install
 * cost per m² (USD) used only for the rough estimate.
 */

export const SURFACES = [
  { id: 'walls', label: 'Walls', hint: 'Main walls of the house and garage' },
  { id: 'roof', label: 'Roof', hint: 'Main roof, garage roof and porch roof' },
  { id: 'foundation', label: 'Foundation', hint: 'Base around the house' },
  { id: 'trim', label: 'Trim & frames', hint: 'Window frames, door frame, fascia, corner boards' },
  { id: 'door', label: 'Front door', hint: 'Entrance door' },
  { id: 'glass', label: 'Windows (glass)', hint: 'All window glazing' },
  { id: 'garageDoor', label: 'Garage door', hint: 'Only when a garage is added' },
  { id: 'porch', label: 'Porch & steps', hint: 'Entry platform and step' },
  { id: 'columns', label: 'Porch columns', hint: 'Only when the porch has a roof' },
  { id: 'chimney', label: 'Chimney', hint: 'Only on pitched roofs' },
  { id: 'driveway', label: 'Driveway', hint: 'Only when a garage is added' },
  { id: 'path', label: 'Front path', hint: 'Walkway to the entrance' },
  { id: 'ground', label: 'Ground / lawn', hint: 'The plot around the house' },
  { id: 'fence', label: 'Fence', hint: 'Only when the fence is switched on' },
];

export const SURFACE_IDS = SURFACES.map((s) => s.id);

const m = (o) => ({ rough: 0.9, metal: 0, size: [1, 1], tintable: false, uses: [], ...o });

const MASONRY_USES = ['walls', 'foundation', 'chimney'];

export const MATERIALS = [
  // ── Masonry ─────────────────────────────────────────────────────────
  m({ id: 'brick_red', name: 'Red brick', group: 'Masonry', gen: 'brick', base: '#a3503a', size: [0.45, 0.6], bump: 1.2, price: 95, uses: [...MASONRY_USES, 'columns'] }),
  m({ id: 'brick_brown', name: 'Brown brick', group: 'Masonry', gen: 'brick', base: '#7a4a35', size: [0.45, 0.6], bump: 1.2, price: 95, uses: [...MASONRY_USES, 'columns'] }),
  m({ id: 'brick_white', name: 'Whitewashed brick', group: 'Masonry', gen: 'brick', base: '#e6e1d6', size: [0.45, 0.6], bump: 1.0, price: 105, uses: MASONRY_USES }),
  m({ id: 'brick_charcoal', name: 'Charcoal brick', group: 'Masonry', gen: 'brick', base: '#4a4744', opts: { mortar: '#8a867d' }, size: [0.45, 0.6], bump: 1.2, price: 110, uses: MASONRY_USES }),
  m({ id: 'stone_ashlar', name: 'Grey stone', group: 'Masonry', gen: 'stone', base: '#9a9a96', size: [1.2, 0.9], bump: 1.4, price: 180, uses: [...MASONRY_USES, 'porch', 'columns'] }),
  m({ id: 'stone_sandstone', name: 'Sandstone', group: 'Masonry', gen: 'stone', base: '#c4a77d', size: [1.2, 0.9], bump: 1.4, price: 170, uses: [...MASONRY_USES, 'porch', 'columns'] }),
  m({ id: 'stucco_white', name: 'Stucco / render', group: 'Masonry', gen: 'stucco', base: '#efeae0', size: [1.5, 1.5], tintable: true, price: 55, uses: [...MASONRY_USES, 'columns'] }),
  m({ id: 'concrete_smooth', name: 'Architectural concrete', group: 'Masonry', gen: 'concrete', base: '#a9a8a4', size: [2, 2], bump: 0.4, price: 90, uses: [...MASONRY_USES, 'columns', 'porch', 'driveway', 'path'] }),

  // ── Siding & cladding ───────────────────────────────────────────────
  m({ id: 'clapboard', name: 'Lap siding', group: 'Siding & cladding', gen: 'clapboard', base: '#e9e6df', size: [1, 0.8], bump: 0.8, tintable: true, price: 60, uses: ['walls'] }),
  m({ id: 'board_batten', name: 'Board & batten', group: 'Siding & cladding', gen: 'boardBatten', base: '#f3f1ec', size: [0.8, 1], bump: 0.8, tintable: true, price: 70, uses: ['walls'] }),
  m({ id: 'cedar_cladding', name: 'Cedar cladding', group: 'Siding & cladding', gen: 'wood', opts: { horizontal: true, planks: 8 }, base: '#a8744a', size: [1, 1], price: 110, uses: ['walls', 'fence'] }),
  m({ id: 'cedar_vertical', name: 'Vertical timber', group: 'Siding & cladding', gen: 'wood', opts: { planks: 6 }, base: '#8f5f3b', size: [0.9, 1.2], price: 105, uses: ['walls', 'fence', 'columns'] }),
  m({ id: 'charred_timber', name: 'Charred timber', group: 'Siding & cladding', gen: 'wood', opts: { horizontal: true, planks: 8 }, base: '#2e2a27', size: [1, 1], price: 140, uses: ['walls', 'fence'] }),
  m({ id: 'metal_wall', name: 'Corrugated metal', group: 'Siding & cladding', gen: 'corrugated', base: '#8d9399', size: [1, 1], metal: 0.7, rough: 0.45, tintable: true, price: 75, uses: ['walls'] }),

  // ── Roofing ─────────────────────────────────────────────────────────
  m({ id: 'shingle_asphalt', name: 'Asphalt shingles', group: 'Roofing', gen: 'shingle', base: '#4a4a4d', size: [1.0, 0.9], bump: 1.0, tintable: true, price: 45, uses: ['roof'] }),
  m({ id: 'shingle_cedar', name: 'Cedar shakes', group: 'Roofing', gen: 'shake', base: '#8a6a4b', size: [1.0, 0.9], bump: 1.0, price: 120, uses: ['roof'] }),
  m({ id: 'tile_clay', name: 'Clay barrel tile', group: 'Roofing', gen: 'clayTile', base: '#b4562f', size: [1.0, 0.9], bump: 1.2, price: 110, uses: ['roof'] }),
  m({ id: 'slate', name: 'Natural slate', group: 'Roofing', gen: 'slate', base: '#4b5560', size: [1.0, 0.9], bump: 0.9, price: 160, uses: ['roof'] }),
  m({ id: 'metal_seam', name: 'Standing-seam metal', group: 'Roofing', gen: 'standingSeam', base: '#2f3338', size: [1.2, 1.2], metal: 0.75, rough: 0.35, tintable: true, price: 105, uses: ['roof'] }),
  m({ id: 'metal_roof_corr', name: 'Corrugated metal roof', group: 'Roofing', gen: 'corrugated', base: '#7d868f', size: [1, 1], metal: 0.75, rough: 0.4, tintable: true, price: 65, uses: ['roof'] }),
  m({ id: 'membrane_flat', name: 'Flat roof membrane', group: 'Roofing', gen: 'membrane', base: '#8b8d90', size: [2, 2], price: 40, uses: ['roof'] }),
  m({ id: 'green_roof', name: 'Sedum green roof', group: 'Roofing', gen: 'grass', base: '#6b8e4e', size: [1.5, 1.5], price: 150, uses: ['roof'] }),

  // ── Paint & wood & metal (trim, columns, fence, foundation) ──────────
  m({ id: 'paint_flat', name: 'Painted finish', group: 'Paint & finishes', gen: 'flat', base: '#f4f2ee', size: [1, 1], tintable: true, price: 18, uses: ['trim', 'columns', 'fence', 'foundation', 'door'] }),
  m({ id: 'wood_stained', name: 'Stained wood', group: 'Paint & finishes', gen: 'wood', opts: { planks: 5 }, base: '#7a4b2a', size: [0.8, 1.2], price: 40, uses: ['trim', 'columns', 'fence', 'porch'] }),
  m({ id: 'metal_black', name: 'Powder-coated metal', group: 'Paint & finishes', gen: 'metalPanel', base: '#25272a', size: [1, 1], metal: 0.8, rough: 0.4, tintable: true, price: 55, uses: ['trim', 'columns', 'fence', 'garageDoor', 'door'] }),

  // ── Doors ───────────────────────────────────────────────────────────
  m({ id: 'door_panelled', name: 'Panelled door', group: 'Front doors', gen: 'doorPanels', base: '#1f3a5f', size: [1.0, 2.2], bump: 0.8, tintable: true, price: 85, uses: ['door'] }),
  m({ id: 'door_wood', name: 'Solid timber door', group: 'Front doors', gen: 'wood', opts: { planks: 4 }, base: '#6b4226', size: [1.0, 2.2], price: 95, uses: ['door'] }),
  m({ id: 'door_modern', name: 'Modern slab door', group: 'Front doors', gen: 'flat', base: '#2d2f33', size: [1.0, 2.2], tintable: true, rough: 0.5, price: 90, uses: ['door'] }),

  // ── Glass ───────────────────────────────────────────────────────────
  m({ id: 'glass_clear', name: 'Clear glass', group: 'Glazing', glass: true, base: '#bfe3f2', opacity: 0.32, rough: 0.05, metal: 0, price: 220, uses: ['glass'] }),
  m({ id: 'glass_tinted', name: 'Grey tinted glass', group: 'Glazing', glass: true, base: '#5b6770', opacity: 0.55, rough: 0.05, metal: 0.1, price: 260, uses: ['glass'] }),
  m({ id: 'glass_reflective', name: 'Blue reflective glass', group: 'Glazing', glass: true, base: '#2f6a8f', opacity: 0.62, rough: 0.03, metal: 0.6, price: 320, uses: ['glass'] }),
  m({ id: 'glass_frosted', name: 'Frosted glass', group: 'Glazing', glass: true, base: '#dfe9ee', opacity: 0.78, rough: 0.6, metal: 0, price: 280, uses: ['glass'] }),

  // ── Garage doors ────────────────────────────────────────────────────
  m({ id: 'garage_panel', name: 'Panelled sectional', group: 'Garage doors', gen: 'garagePanels', base: '#efece6', size: [2.4, 2.2], bump: 0.8, tintable: true, price: 70, uses: ['garageDoor'] }),
  m({ id: 'garage_wood', name: 'Timber-look sectional', group: 'Garage doors', gen: 'wood', opts: { horizontal: true, planks: 8 }, base: '#8a5a35', size: [2.4, 2.2], price: 130, uses: ['garageDoor'] }),
  m({ id: 'garage_modern', name: 'Modern aluminium slats', group: 'Garage doors', gen: 'clapboard', opts: { boards: 12 }, base: '#3a3d41', size: [2.4, 2.2], metal: 0.6, rough: 0.45, tintable: true, price: 150, uses: ['garageDoor'] }),

  // ── Paving ──────────────────────────────────────────────────────────
  m({ id: 'pavers_grey', name: 'Concrete pavers', group: 'Paving', gen: 'pavers', base: '#9b9b97', size: [0.9, 1.2], price: 70, uses: ['driveway', 'path', 'porch'] }),
  m({ id: 'pavers_brick', name: 'Clay brick pavers', group: 'Paving', gen: 'pavers', base: '#a45a43', size: [0.9, 1.2], price: 85, uses: ['driveway', 'path', 'porch'] }),
  m({ id: 'flagstone', name: 'Flagstone', group: 'Paving', gen: 'stone', opts: { mt: 7, var: 0.2, mortar: '#5f5c56' }, base: '#8d8a85', size: [1.4, 1.1], bump: 1.0, price: 120, uses: ['driveway', 'path', 'porch'] }),
  m({ id: 'gravel', name: 'Gravel', group: 'Paving', gen: 'gravel', base: '#b3aa9a', size: [1.5, 1.5], bump: 1.5, price: 25, uses: ['driveway', 'path', 'ground'] }),
  m({ id: 'asphalt', name: 'Asphalt', group: 'Paving', gen: 'asphalt', base: '#3b3b3d', size: [1.5, 1.5], price: 30, uses: ['driveway', 'path'] }),
  m({ id: 'wood_deck', name: 'Timber decking', group: 'Paving', gen: 'wood', opts: { horizontal: true, planks: 6 }, base: '#9a6a42', size: [1.2, 0.9], price: 95, uses: ['porch', 'path'] }),

  // ── Ground ──────────────────────────────────────────────────────────
  m({ id: 'lawn', name: 'Green lawn', group: 'Ground', gen: 'grass', base: '#5b8c3e', size: [2, 2], price: 8, uses: ['ground'] }),
  m({ id: 'lawn_dry', name: 'Dry grass', group: 'Ground', gen: 'grass', base: '#a39a5a', size: [2, 2], price: 6, uses: ['ground'] }),
  m({ id: 'sand', name: 'Sand', group: 'Ground', gen: 'sand', base: '#d8c9a0', size: [2, 2], price: 5, uses: ['ground'] }),

  // ── Fence only ──────────────────────────────────────────────────────
  m({ id: 'fence_picket', name: 'Picket fence', group: 'Fencing', gen: 'picket', base: '#f4f2ee', size: [0.9, 1.5], tintable: true, price: 45, uses: ['fence'] }),
];

const BY_ID = Object.fromEntries(MATERIALS.map((x) => [x.id, x]));
export const getMaterial = (id) => BY_ID[id] || null;

/** materials that can be used on a surface, grouped for the picker */
export function materialsForSurface(surfaceId) {
  const list = MATERIALS.filter((x) => x.uses.includes(surfaceId));
  const groups = [];
  list.forEach((mat) => {
    let g = groups.find((x) => x.name === mat.group);
    if (!g) { g = { name: mat.group, items: [] }; groups.push(g); }
    g.items.push(mat);
  });
  return groups;
}

/** quick paint colours offered for tintable materials */
export const TINT_PALETTE = [
  '#f4f2ee', '#e9e6df', '#d8d2c4', '#b9b3a6', '#8d9399', '#5a6168', '#3a3d41', '#25272a',
  '#1f3a5f', '#2f5d50', '#6b2d2d', '#a0522d', '#c9a227', '#c4694a', '#d8c9a0', '#7a8f6a',
];

// ── defaults & presets ────────────────────────────────────────────────

export const DEFAULT_PARAMS = {
  width: 12, depth: 9, floors: 2, floorHeight: 3.0,
  roofType: 'gable', roofPitch: 30, overhang: 0.5,
  garage: 'left', porch: true, chimney: true,
  windowsPerFloor: 3, fence: true, landscaping: true, timeOfDay: 14, facing: 'S',
};

export const PARAM_LIMITS = {
  width: [6, 24, 0.5], depth: [6, 18, 0.5], floors: [1, 3, 1], floorHeight: [2.8, 3.8, 0.1],
  roofPitch: [10, 45, 1], overhang: [0, 1.2, 0.1], windowsPerFloor: [2, 5, 1], timeOfDay: [6, 20, 0.5],
};

export const DEFAULT_MATERIALS = {
  walls: { material: 'board_batten', tint: '' },
  roof: { material: 'metal_seam', tint: '' },
  foundation: { material: 'concrete_smooth', tint: '' },
  trim: { material: 'metal_black', tint: '' },
  door: { material: 'door_wood', tint: '' },
  glass: { material: 'glass_clear', tint: '' },
  garageDoor: { material: 'garage_modern', tint: '' },
  porch: { material: 'wood_deck', tint: '' },
  columns: { material: 'metal_black', tint: '' },
  chimney: { material: 'stone_ashlar', tint: '' },
  driveway: { material: 'pavers_grey', tint: '' },
  path: { material: 'pavers_grey', tint: '' },
  ground: { material: 'lawn', tint: '' },
  fence: { material: 'wood_stained', tint: '' },
};

const mat = (material, tint = '') => ({ material, tint });

export const PRESETS = [
  {
    id: 'farmhouse', name: 'Modern farmhouse', emoji: '🏡',
    description: 'White board & batten, black metal roof and frames.',
    params: {},
    materials: {},
  },
  {
    id: 'colonial', name: 'Brick colonial', emoji: '🏛️',
    description: 'Classic red brick, white trim and a navy door.',
    params: { roofType: 'gable', roofPitch: 32, floors: 2, garage: 'right', porch: true, chimney: true, windowsPerFloor: 3, overhang: 0.45 },
    materials: {
      walls: mat('brick_red'), roof: mat('shingle_asphalt', '#3e3f42'), foundation: mat('stone_ashlar'),
      trim: mat('paint_flat', '#f5f3ee'), door: mat('door_panelled', '#1f3a5f'), garageDoor: mat('garage_panel', '#f5f3ee'),
      porch: mat('concrete_smooth'), columns: mat('paint_flat', '#f5f3ee'), chimney: mat('brick_red'),
      driveway: mat('asphalt'), path: mat('flagstone'), fence: mat('fence_picket'),
    },
  },
  {
    id: 'mediterranean', name: 'Mediterranean villa', emoji: '🌴',
    description: 'Warm stucco, clay tile roof and timber details.',
    params: { roofType: 'hip', roofPitch: 22, floors: 2, overhang: 0.75, garage: 'left', porch: true, chimney: false, windowsPerFloor: 4, fence: false },
    materials: {
      walls: mat('stucco_white', '#e8d3b0'), roof: mat('tile_clay'), foundation: mat('stucco_white', '#d3bb94'),
      trim: mat('wood_stained'), door: mat('door_wood'), glass: mat('glass_tinted'), garageDoor: mat('garage_wood'),
      porch: mat('flagstone'), columns: mat('stucco_white', '#e8d3b0'), driveway: mat('pavers_brick'),
      path: mat('flagstone'), ground: mat('lawn_dry'),
    },
  },
  {
    id: 'contemporary', name: 'Contemporary flat roof', emoji: '🏢',
    description: 'Concrete, black steel, big glass and a flat roof.',
    params: { roofType: 'flat', floors: 2, overhang: 0.3, garage: 'left', porch: false, chimney: false, windowsPerFloor: 4, width: 14, depth: 9 },
    materials: {
      walls: mat('concrete_smooth'), roof: mat('membrane_flat'), foundation: mat('concrete_smooth'),
      trim: mat('metal_black'), door: mat('door_modern'), glass: mat('glass_reflective'), garageDoor: mat('garage_modern'),
      porch: mat('concrete_smooth'), driveway: mat('concrete_smooth'), path: mat('concrete_smooth'),
      fence: mat('cedar_cladding'),
    },
  },
  {
    id: 'cabin', name: 'Scandinavian cabin', emoji: '🌲',
    description: 'Single-storey, dark timber with a steep metal roof.',
    params: { roofType: 'gable', roofPitch: 38, floors: 1, width: 10, depth: 8, garage: 'none', porch: true, chimney: true, windowsPerFloor: 3, fence: false },
    materials: {
      walls: mat('charred_timber'), roof: mat('metal_seam'), foundation: mat('stone_ashlar'),
      trim: mat('wood_stained'), door: mat('door_wood'), porch: mat('wood_deck'), columns: mat('wood_stained'),
      path: mat('gravel'), ground: mat('lawn_dry'),
    },
  },
  {
    id: 'townhouse', name: 'Urban townhouse', emoji: '🏙️',
    description: 'Narrow three-storey brick with a mono-pitch roof.',
    params: { roofType: 'shed', roofPitch: 14, floors: 3, width: 8, depth: 12, garage: 'none', porch: false, chimney: false, windowsPerFloor: 2, overhang: 0.35 },
    materials: {
      walls: mat('brick_charcoal'), roof: mat('metal_seam', '#5a6168'), foundation: mat('concrete_smooth'),
      trim: mat('metal_black'), door: mat('door_modern'), glass: mat('glass_tinted'), porch: mat('concrete_smooth'),
      path: mat('pavers_grey'), fence: mat('charred_timber'),
    },
  },
];

/** merge a preset (or saved design) over the defaults so every surface always has a material */
export function buildMaterials(partial = {}) {
  const out = {};
  SURFACE_IDS.forEach((id) => {
    const want = partial[id];
    const def = want && getMaterial(want.material);
    out[id] = def && def.uses.includes(id)
      ? { material: want.material, tint: def.tintable && want.tint ? want.tint : '' }
      : { ...DEFAULT_MATERIALS[id] };
  });
  return out;
}

export function buildParams(partial = {}) {
  return { ...DEFAULT_PARAMS, ...partial };
}

export function applyPreset(presetId) {
  const p = PRESETS.find((x) => x.id === presetId) || PRESETS[0];
  return { params: buildParams(p.params), materials: buildMaterials(p.materials) };
}

/** which surfaces exist for the current house parameters */
export function activeSurfaces(params) {
  return SURFACES.filter((s) => {
    if (s.id === 'garageDoor' || s.id === 'driveway') return params.garage !== 'none';
    if (s.id === 'columns') return params.porch;
    if (s.id === 'chimney') return params.chimney && params.roofType !== 'flat';
    if (s.id === 'fence') return params.fence;
    return true;
  });
}
