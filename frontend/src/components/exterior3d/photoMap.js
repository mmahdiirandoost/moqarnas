/**
 * The AI reading of a house photo → our parametric house and catalogue materials.
 * a = { floors, roof_type, roof_pitch, width_m, depth_m, garage, porch, chimney, windows_per_floor,
 *       wall, wall_color, roof, roof_color, trim_color }
 */
import { MATERIALS, getMaterial, buildMaterials, buildParams } from './catalog';
import { hexToRgb } from './patterns';

const WALL_FOR = {
  brick: ['brick_red', 'brick_brown', 'brick_white', 'brick_charcoal'], stone: ['stone_ashlar', 'stone_sandstone'],
  render: ['stucco_white'], siding: ['clapboard', 'board_batten'], wood: ['cedar_cladding', 'cedar_vertical', 'charred_timber'],
  concrete: ['concrete_smooth'], metal: ['metal_wall'],
};
const ROOF_FOR = {
  asphalt: ['shingle_asphalt'], wood_shake: ['shingle_cedar'], clay_tile: ['tile_clay'], slate: ['slate'],
  metal: ['metal_seam', 'metal_roof_corr'], flat_membrane: ['membrane_flat'], green: ['green_roof'],
};

const dist = (a, b) => { const x = hexToRgb(a); const y = hexToRgb(b); return x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0); };

/** the catalogue material closest in colour among candidates; tinted when it can be painted */
function pick(ids, colour) {
  const defs = ids.map(getMaterial).filter(Boolean);
  if (!defs.length) return null;
  const best = colour ? defs.reduce((a, b) => (dist(b.base, colour) < dist(a.base, colour) ? b : a)) : defs[0];
  return { material: best.id, tint: best.tintable && colour ? colour : '' };
}

export function houseFromPhoto(params, materials, a) {
  const nextParams = buildParams({
    ...params,
    floors: a.floors, roofType: a.roof_type, roofPitch: a.roof_type === 'flat' ? params.roofPitch : a.roof_pitch,
    width: Math.round(a.width_m * 2) / 2, depth: Math.round(a.depth_m * 2) / 2,
    garage: a.garage, porch: a.porch, chimney: a.chimney, windowsPerFloor: a.windows_per_floor,
  });
  const next = { ...materials };
  const wall = WALL_FOR[a.wall] && pick(WALL_FOR[a.wall], a.wall_color);
  if (wall) next.walls = wall;
  const roofIds = ROOF_FOR[a.roof] || (a.roof_type === 'flat' ? ROOF_FOR.flat_membrane : null);
  const roof = roofIds && pick(roofIds, a.roof_color);
  if (roof) next.roof = roof;
  if (a.trim_color) next.trim = { material: 'paint_flat', tint: a.trim_color };
  return { params: nextParams, materials: buildMaterials(next) };
}

export const MATERIAL_COUNT = MATERIALS.length;
