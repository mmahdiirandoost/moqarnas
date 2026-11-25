/**
 * Furniture & fixtures catalogue with INDICATIVE retail prices (USD, per piece).
 *
 *  size   – [width (x), depth (z), height (y)] in metres; the front of every piece faces +z
 *  model  – which procedural 3D model draws it (see FurnitureModel.jsx)
 *  mount  – 'floor' (stands on the floor), 'wall' (hangs at `elev` m), 'ceiling' (hangs from the ceiling)
 *  wall   – true when it normally stands against a wall (used when the planner picks a spot)
 *  flat   – rugs: other pieces may stand on them
 *  rooms  – the room types it is suggested for (every item can still be added anywhere)
 *  kinds  – words the AI photo analysis uses for it
 */

export const CATEGORIES = [
  { id: 'seating', label: 'Sofas & seating' },
  { id: 'tables', label: 'Tables' },
  { id: 'beds', label: 'Beds' },
  { id: 'storage', label: 'Storage' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'bathroom', label: 'Bathroom' },
  { id: 'lighting', label: 'Lighting' },
  { id: 'decor', label: 'Rugs & decor' },
];

const f = (o) => ({ mount: 'floor', elev: 0, wall: false, flat: false, tintable: true, kinds: [], ...o });

const ALL = ['living', 'bedroom', 'kitchen', 'bathroom', 'dining', 'office', 'kids', 'hallway', 'utility'];

export const FURNITURE = [
  // ── seating ─────────────────────────────────────────────────────────
  f({ id: 'sofa_3', name: '3-seater sofa', category: 'seating', price: 1450, size: [2.2, 0.95, 0.85], model: 'sofa', color: '#9a958c', wall: true, rooms: ['living'], kinds: ['sofa'] }),
  f({ id: 'sofa_2', name: '2-seater sofa', category: 'seating', price: 980, size: [1.6, 0.9, 0.85], model: 'sofa', color: '#5f7f6b', wall: true, rooms: ['living', 'office', 'bedroom'], kinds: [] }),
  f({ id: 'sofa_corner', name: 'Corner sofa', category: 'seating', price: 2600, size: [2.7, 1.7, 0.85], model: 'cornerSofa', color: '#b0a898', wall: true, rooms: ['living'], kinds: ['corner_sofa'] }),
  f({ id: 'armchair', name: 'Lounge armchair', category: 'seating', price: 620, size: [0.85, 0.85, 0.9], model: 'armchair', color: '#c4694a', rooms: ['living', 'bedroom', 'office'], kinds: ['armchair'] }),
  f({ id: 'dining_chair', name: 'Dining chair', category: 'seating', price: 160, size: [0.46, 0.52, 0.88], model: 'chair', color: '#a87a4f', rooms: ['dining', 'kitchen'], kinds: ['dining_chair'] }),
  f({ id: 'bar_stool', name: 'Bar stool', category: 'seating', price: 120, size: [0.42, 0.42, 0.76], model: 'stool', color: '#2d2f33', rooms: ['kitchen'], kinds: ['bar_stool'] }),
  f({ id: 'office_chair', name: 'Ergonomic office chair', category: 'seating', price: 290, size: [0.65, 0.65, 1.1], model: 'officeChair', color: '#2d2f33', rooms: ['office', 'kids'], kinds: ['office_chair'] }),

  // ── tables ──────────────────────────────────────────────────────────
  f({ id: 'coffee_table', name: 'Coffee table', category: 'tables', price: 380, size: [1.2, 0.6, 0.4], model: 'table', color: '#a87a4f', rooms: ['living'], kinds: ['coffee_table'] }),
  f({ id: 'side_table', name: 'Round side table', category: 'tables', price: 140, size: [0.5, 0.5, 0.55], model: 'roundTable', color: '#2d2f33', rooms: ['living', 'bedroom'], kinds: ['side_table'] }),
  f({ id: 'dining_table', name: 'Dining table (6 seats)', category: 'tables', price: 890, size: [1.8, 0.9, 0.75], model: 'table', color: '#a87a4f', rooms: ['dining', 'kitchen'], kinds: ['dining_table'] }),
  f({ id: 'dining_round', name: 'Round dining table', category: 'tables', price: 690, size: [1.1, 1.1, 0.75], model: 'roundTable', color: '#d8c3a5', rooms: ['dining', 'kitchen'], kinds: [] }),
  f({ id: 'desk', name: 'Desk', category: 'tables', price: 430, size: [1.4, 0.7, 0.75], model: 'desk', color: '#d8c3a5', wall: true, rooms: ['office', 'kids', 'bedroom'], kinds: ['desk'] }),
  f({ id: 'console_table', name: 'Console table', category: 'tables', price: 240, size: [1.0, 0.35, 0.8], model: 'table', color: '#3b2f2a', wall: true, rooms: ['hallway', 'living'], kinds: ['console_table'] }),

  // ── beds ────────────────────────────────────────────────────────────
  f({ id: 'bed_double', name: 'Double bed 160', category: 'beds', price: 1200, size: [1.7, 2.15, 1.05], model: 'bed', color: '#d8d2c4', wall: true, rooms: ['bedroom'], kinds: ['bed_double'] }),
  f({ id: 'bed_king', name: 'King bed 180', category: 'beds', price: 1650, size: [1.9, 2.2, 1.1], model: 'bed', color: '#8d9399', wall: true, rooms: ['bedroom'], kinds: [] }),
  f({ id: 'bed_single', name: 'Single bed 90', category: 'beds', price: 520, size: [1.0, 2.05, 0.9], model: 'bed', color: '#9cb39b', wall: true, rooms: ['bedroom', 'kids'], kinds: ['bed_single'] }),
  f({ id: 'bunk_bed', name: 'Bunk bed', category: 'beds', price: 750, size: [1.05, 2.05, 1.65], model: 'bunkBed', color: '#efe6d8', wall: true, rooms: ['kids'], kinds: ['bunk_bed'] }),

  // ── storage ─────────────────────────────────────────────────────────
  f({ id: 'nightstand', name: 'Bedside table', category: 'storage', price: 190, size: [0.5, 0.4, 0.55], model: 'cabinet', color: '#a87a4f', wall: true, rooms: ['bedroom', 'kids'], kinds: ['nightstand'] }),
  f({ id: 'wardrobe', name: 'Wardrobe, 2 doors', category: 'storage', price: 1100, size: [1.8, 0.6, 2.2], model: 'wardrobe', color: '#f4f2ee', wall: true, rooms: ['bedroom', 'kids', 'hallway', 'utility'], kinds: ['wardrobe'] }),
  f({ id: 'dresser', name: 'Chest of drawers', category: 'storage', price: 560, size: [1.2, 0.5, 0.85], model: 'drawers', color: '#d8c3a5', wall: true, rooms: ['bedroom', 'kids'], kinds: ['dresser'] }),
  f({ id: 'sideboard', name: 'Sideboard', category: 'storage', price: 720, size: [1.8, 0.45, 0.8], model: 'cabinet', color: '#3b2f2a', wall: true, rooms: ['dining', 'living'], kinds: ['sideboard'] }),
  f({ id: 'tv_unit', name: 'TV unit', category: 'storage', price: 520, size: [1.8, 0.45, 0.5], model: 'cabinet', color: '#2d2f33', wall: true, rooms: ['living', 'bedroom'], kinds: ['tv_unit'] }),
  f({ id: 'bookshelf', name: 'Bookcase', category: 'storage', price: 320, size: [0.9, 0.35, 2.0], model: 'shelf', color: '#f4f2ee', wall: true, rooms: ['living', 'office', 'kids', 'utility'], kinds: ['bookshelf'] }),
  f({ id: 'shoe_cabinet', name: 'Shoe cabinet', category: 'storage', price: 210, size: [0.9, 0.3, 1.0], model: 'cabinet', color: '#f4f2ee', wall: true, rooms: ['hallway', 'utility'], kinds: ['shoe_cabinet'] }),
  f({ id: 'toy_storage', name: 'Toy storage', category: 'storage', price: 180, size: [1.0, 0.4, 0.8], model: 'shelf', color: '#e7c6b5', wall: true, rooms: ['kids'], kinds: ['toy_storage'] }),

  // ── kitchen ─────────────────────────────────────────────────────────
  f({ id: 'kitchen_base', name: 'Base cabinet 60 + worktop', category: 'kitchen', price: 380, size: [0.6, 0.62, 0.92], model: 'kitchenBase', color: '#f4f2ee', wall: true, rooms: ['kitchen'], kinds: ['kitchen_cabinet'] }),
  f({ id: 'kitchen_base_wide', name: 'Base cabinet 120 + worktop', category: 'kitchen', price: 640, size: [1.2, 0.62, 0.92], model: 'kitchenBase', color: '#f4f2ee', wall: true, rooms: ['kitchen'], kinds: [] }),
  f({ id: 'kitchen_wall', name: 'Wall cabinet 60', category: 'kitchen', price: 260, size: [0.6, 0.35, 0.72], model: 'kitchenWall', color: '#f4f2ee', mount: 'wall', elev: 1.5, wall: true, rooms: ['kitchen'], kinds: ['wall_cabinet'] }),
  f({ id: 'kitchen_sink', name: 'Sink unit', category: 'kitchen', price: 620, size: [0.8, 0.62, 0.92], model: 'sinkUnit', color: '#f4f2ee', wall: true, rooms: ['kitchen'], kinds: ['kitchen_sink'] }),
  f({ id: 'range_cooker', name: 'Cooker with hob', category: 'kitchen', price: 1100, size: [0.6, 0.62, 0.92], model: 'cooker', color: '#c9c9c9', wall: true, tintable: false, rooms: ['kitchen'], kinds: ['cooker'] }),
  f({ id: 'fridge', name: 'Fridge freezer', category: 'kitchen', price: 1400, size: [0.7, 0.68, 1.85], model: 'fridge', color: '#d6d7d9', wall: true, rooms: ['kitchen'], kinds: ['fridge'] }),
  f({ id: 'kitchen_island', name: 'Kitchen island', category: 'kitchen', price: 2300, size: [1.8, 0.9, 0.92], model: 'kitchenBase', color: '#2f5d50', rooms: ['kitchen'], kinds: ['kitchen_island'] }),

  // ── bathroom ────────────────────────────────────────────────────────
  f({ id: 'bathtub', name: 'Bathtub', category: 'bathroom', price: 1300, size: [1.7, 0.75, 0.58], model: 'bathtub', color: '#f6f6f4', wall: true, rooms: ['bathroom'], kinds: ['bathtub'] }),
  f({ id: 'shower', name: 'Walk-in shower', category: 'bathroom', price: 1500, size: [0.9, 0.9, 2.0], model: 'shower', color: '#d6d7d9', wall: true, tintable: false, rooms: ['bathroom'], kinds: ['shower'] }),
  f({ id: 'toilet', name: 'Wall-hung toilet', category: 'bathroom', price: 350, size: [0.38, 0.6, 0.8], model: 'toilet', color: '#f6f6f4', wall: true, tintable: false, rooms: ['bathroom'], kinds: ['toilet'] }),
  f({ id: 'vanity', name: 'Vanity with basin', category: 'bathroom', price: 780, size: [0.8, 0.48, 0.85], model: 'vanity', color: '#a87a4f', wall: true, rooms: ['bathroom'], kinds: ['vanity'] }),
  f({ id: 'mirror', name: 'Wall mirror', category: 'bathroom', price: 150, size: [0.7, 0.04, 0.9], model: 'mirror', color: '#2d2f33', mount: 'wall', elev: 1.05, wall: true, rooms: ['bathroom', 'hallway', 'bedroom'], kinds: ['mirror'] }),
  f({ id: 'towel_radiator', name: 'Towel radiator', category: 'bathroom', price: 260, size: [0.5, 0.1, 1.0], model: 'radiator', color: '#2d2f33', mount: 'wall', elev: 0.25, wall: true, rooms: ['bathroom'], kinds: ['radiator'] }),

  // ── lighting ────────────────────────────────────────────────────────
  f({ id: 'pendant', name: 'Pendant light', category: 'lighting', price: 210, size: [0.5, 0.5, 0.35], model: 'pendant', color: '#2d2f33', mount: 'ceiling', rooms: ALL, kinds: ['pendant_light'] }),
  f({ id: 'floor_lamp', name: 'Floor lamp', category: 'lighting', price: 180, size: [0.4, 0.4, 1.6], model: 'floorLamp', color: '#2d2f33', rooms: ['living', 'bedroom', 'office'], kinds: ['floor_lamp'] }),

  // ── rugs & decor ────────────────────────────────────────────────────
  f({ id: 'rug_large', name: 'Rug 240 × 170', category: 'decor', price: 420, size: [2.4, 1.7, 0.012], model: 'rug', color: '#c9b8a0', flat: true, rooms: ['living', 'bedroom', 'dining', 'kids'], kinds: ['rug'] }),
  f({ id: 'rug_runner', name: 'Runner 200 × 80', category: 'decor', price: 160, size: [2.0, 0.8, 0.012], model: 'rug', color: '#6f8fb0', flat: true, rooms: ['hallway', 'kitchen'], kinds: [] }),
  f({ id: 'plant_large', name: 'Large plant', category: 'decor', price: 95, size: [0.55, 0.55, 1.4], model: 'plant', color: '#e3d5c0', rooms: ALL, kinds: ['plant'] }),
  f({ id: 'tv_55', name: 'TV 55″ (wall-mounted)', category: 'decor', price: 650, size: [1.24, 0.06, 0.72], model: 'tv', color: '#111214', mount: 'wall', elev: 1.0, wall: true, tintable: false, rooms: ['living', 'bedroom'], kinds: ['tv'] }),
];

const BY_ID = Object.fromEntries(FURNITURE.map((x) => [x.id, x]));
export const getFurniture = (id) => BY_ID[id] || null;

/** first catalogue item for a word from the AI photo analysis */
export function furnitureForKind(kind) {
  return FURNITURE.find((x) => x.kinds.includes(kind)) || null;
}

/** catalogue filtered for the picker: by category and search text; items for this room type first */
export function filterFurniture({ category = 'all', query = '', roomType } = {}) {
  const q = query.trim().toLowerCase();
  const list = FURNITURE.filter((x) => (category === 'all' || x.category === category) && (!q || x.name.toLowerCase().includes(q)));
  if (!roomType) return list;
  const fits = (x) => (x.rooms.includes(roomType) ? 0 : 1);
  return [...list].sort((a, b) => fits(a) - fits(b));
}

/** default furniture for each room type: [itemId, placement hint or {x, z, rot}] ('back<' = along the back wall from the left corner) */
export const ROOM_FURNITURE = {
  living: [['rug_large', { x: 0, z: 0.2, rot: 0 }], ['sofa_3', 'back'], ['coffee_table', { x: 0, z: 0.1, rot: 0 }], ['armchair', 'left'], ['tv_unit', 'right'], ['tv_55', 'right'], ['floor_lamp', 'back'], ['plant_large', 'back'], ['pendant', { x: 0, z: 0, rot: 0 }]],
  bedroom: [['bed_double', 'back'], ['nightstand', 'back'], ['nightstand', 'back'], ['rug_large', { x: 0, z: 0.4, rot: 0 }], ['wardrobe', 'left'], ['dresser', 'right'], ['pendant', { x: 0, z: 0, rot: 0 }]],
  kitchen: [['fridge', 'back<'], ['kitchen_base', 'back<'], ['range_cooker', 'back<'], ['kitchen_base', 'back<'], ['kitchen_sink', 'back<'], ['kitchen_wall', 'back<'], ['kitchen_wall', 'back<'], ['kitchen_wall', 'back<'], ['kitchen_island', { x: 0, z: 0.45, rot: 0 }], ['bar_stool', { x: -0.45, z: 1.15, rot: 180 }], ['bar_stool', { x: 0.45, z: 1.15, rot: 180 }], ['pendant', { x: 0, z: 0.45, rot: 0 }]],
  bathroom: [['bathtub', 'back'], ['vanity', 'right'], ['mirror', 'right'], ['toilet', 'left'], ['towel_radiator', 'left']],
  dining: [['rug_large', { x: 0, z: 0, rot: 0 }], ['dining_table', { x: 0, z: 0, rot: 0 }],
    ...[[-0.5, -0.66, 0], [0.5, -0.66, 0], [-0.5, 0.66, 180], [0.5, 0.66, 180], [-1.12, 0, 90], [1.12, 0, -90]].map(([x, z, rot]) => ['dining_chair', { x, z, rot }]),
    ['sideboard', 'back'], ['plant_large', 'back'], ['pendant', { x: 0, z: 0, rot: 0 }]],
  office: [['desk', 'back'], ['office_chair', { x: 0, z: -0.55, rot: 180 }], ['bookshelf', 'left'], ['floor_lamp', 'right'], ['plant_large', 'right'], ['pendant', { x: 0, z: 0, rot: 0 }]],
  kids: [['bunk_bed', 'right'], ['desk', 'back<'], ['office_chair', { x: -1.1, z: -0.85, rot: 180 }], ['toy_storage', 'left'], ['rug_large', { x: 0.3, z: 0.5, rot: 0 }], ['pendant', { x: 0, z: 0, rot: 0 }]],
  utility: [['bookshelf', 'back'], ['shoe_cabinet', 'left'], ['wardrobe', 'right']],
  hallway: [['console_table', 'back'], ['mirror', 'back'], ['shoe_cabinet', 'back'], ['rug_runner', { x: 0, z: 0.1, rot: 0 }], ['plant_large', 'back']],
};
