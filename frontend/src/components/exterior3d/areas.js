import { BASE_H } from './layout';
import { getMaterial, SURFACES } from './catalog';

/**
 * Approximate surface areas (m²) of the current design — used for the rough cost estimate.
 * Derived from the same layout the 3D model is built from.
 */
export function computeAreas(L) {
  const { W, D, F, H, roof, walls, porch, garage, lot, driveway, path, fence, chimney } = L;
  const winArea = Object.values(walls).reduce(
    (s, w) => s + w.openings.filter((o) => o.kind === 'window').reduce((a, o) => a + o.w * o.h, 0), 0);
  const winCount = Object.values(walls).reduce((s, w) => s + w.openings.filter((o) => o.kind === 'window').length, 0);
  const winPerimeter = Object.values(walls).reduce(
    (s, w) => s + w.openings.filter((o) => o.kind === 'window').reduce((a, o) => a + 2 * (o.w + o.h), 0), 0);
  const doorArea = L.door.w * L.door.h;

  const perim = 2 * (W + D);
  let gross = perim * H;
  if (roof.type === 'gable') gross += D * roof.rise;
  if (roof.type === 'shed') gross += W * roof.rise + D * roof.rise;

  let wallsArea = Math.max(0, gross - winArea - doorArea);
  let roofArea;
  const cos = Math.cos(roof.pitch);
  if (roof.type === 'gable') roofArea = 2 * (W + 2 * roof.ov) * ((D / 2 + roof.ov) / cos);
  else if (roof.type === 'flat') roofArea = (W + 2 * roof.ov) * (D + 2 * roof.ov);
  else roofArea = ((W + 2 * roof.ov) * (D + 2 * roof.ov)) / cos;

  if (porch.roof) roofArea += (porch.roof.x1 - porch.roof.x0) * (porch.roof.zFront - porch.roof.zBack) / Math.cos(12 * Math.PI / 180);
  if (garage.enabled) {
    wallsArea += (2 * garage.d + garage.w) * garage.h - garage.door.w * garage.door.h;
    const gr = garage.roof;
    roofArea += (gr.x1 - gr.x0) * (gr.zFront - gr.zBack);
  }

  const fasciaLen = 2 * (W + D + 4 * roof.ov);
  const trim = fasciaLen * 0.18 + 4 * H * 0.14 + (F - 1) * perim * 0.14 + winPerimeter * 0.09 + 2 * (L.door.h * 2 + L.door.w) * 0.09;

  const colArea = porch.columns.reduce((s, c) => s + 4 * c.size * (c.y1 - c.y0), 0);
  const fenceLen = fence.segments.reduce((s, g) => s + Math.hypot(g.x2 - g.x1, g.z2 - g.z1), 0);
  const driveArea = driveway ? driveway.w * (driveway.z1 - driveway.z0) : 0;
  const pathArea = path.w * (path.z1 - path.z0);
  const lotArea = (lot.xMax - lot.xMin) * (lot.zFront - lot.zBack);
  const footprint = W * D + (garage.enabled ? garage.w * garage.d : 0);

  return {
    walls: wallsArea,
    roof: roofArea,
    foundation: perim * BASE_H,
    trim,
    door: doorArea,
    glass: winArea,
    garageDoor: garage.enabled ? garage.door.w * garage.door.h : 0,
    porch: porch.w * porch.d + porch.step.w * porch.step.d,
    columns: colArea,
    chimney: chimney.enabled ? 4 * chimney.size * (chimney.y1 - chimney.y0) : 0,
    driveway: driveArea,
    path: pathArea,
    ground: Math.max(0, lotArea - footprint - driveArea - pathArea),
    fence: fence.enabled ? fenceLen * fence.h : 0,
    _windows: winCount,
  };
}

/** indicative cost per surface = area x material price per m² (prices: the user's own prices by material id) */
export function estimateCost(areas, materials, prices = {}) {
  const lines = SURFACES.map((s) => {
    const area = areas[s.id] || 0;
    const def = getMaterial(materials[s.id] && materials[s.id].material);
    const own = def && prices[def.id];
    const unit = def ? (typeof own === 'number' && own >= 0 ? own : def.price) : 0;
    return { id: s.id, label: s.label, material: def ? def.name : '—', area, unit, cost: area * unit };
  }).filter((l) => l.area > 0.01);
  return { lines, total: lines.reduce((s, l) => s + l.cost, 0) };
}
