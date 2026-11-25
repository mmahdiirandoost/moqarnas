/**
 * Exterior takeoff in trade terms (what a roofer or siding contractor orders), Hover-style:
 *  - each surface's ORDER quantity = measured area + a waste factor for that kind of material
 *  - roofing and siding also in squares (1 square = 100 sq ft)
 *  - roof accessories measured from the roof itself: gutters, downspouts, ridge / hip cap, drip edge, underlayment
 * Pure functions so they can be unit-tested.
 */
import { getMaterial } from './catalog';

export const SQ_FT_PER_M2 = 10.7639;
export const toSquares = (m2) => (m2 * SQ_FT_PER_M2) / 100;

/** waste factor (fraction) for a material on a surface */
export function wasteFactor(surface, def, roofType) {
  if (!def) return 0;
  if (['door', 'glass', 'garageDoor'].includes(surface)) return 0;                 // ordered to size
  if (surface === 'roof') {
    const base = { shingle: 0.10, shake: 0.12, clayTile: 0.12, slate: 0.12, standingSeam: 0.08, corrugated: 0.08, membrane: 0.05, grass: 0.05 }[def.gen] ?? 0.10;
    return base + (roofType === 'hip' ? 0.05 : 0);                                  // hips and valleys mean more cutting
  }
  if (['clapboard', 'boardBatten', 'wood', 'corrugated', 'metalPanel'].includes(def.gen)) return 0.10;   // cladding
  if (['brick', 'stone'].includes(def.gen)) return 0.05;
  if (['stucco', 'flat', 'concrete', 'membrane'].includes(def.gen)) return 0.05;   // render, paint
  if (['pavers', 'gravel', 'asphalt'].includes(def.gen)) return 0.05;
  return 0.05;
}

/** roof accessory catalogue — indicative supply + install prices (USD); ids are price-list keys */
export const ACCESSORIES = [
  { id: 'acc_gutter', name: 'Gutters (aluminium, 125 mm)', unit: 'm', price: 30 },
  { id: 'acc_downspout', name: 'Downspouts (3 m)', unit: 'pc', price: 110 },
  { id: 'acc_ridge', name: 'Ridge & hip cap', unit: 'm', price: 26 },
  { id: 'acc_drip', name: 'Drip edge', unit: 'm', price: 9 },
  { id: 'acc_underlay', name: 'Roof underlayment', unit: 'm2', price: 6 },
  { id: 'acc_wrap', name: 'House wrap behind cladding', unit: 'm2', price: 4 },
];
export const getAccessory = (id) => ACCESSORIES.find((a) => a.id === id) || null;

/** linear roof measurements of the main roof (metres) */
export function roofLines(L) {
  const { W, D, roof } = L;
  const ov = roof.ov || 0;
  const A = W + 2 * ov; const B = D + 2 * ov;
  const slope = (run) => run / Math.cos(roof.pitch || 0);
  if (roof.type === 'flat') return { eaves: 0, rakes: 0, ridges: 0, hips: 0, perimeter: 2 * (A + B) };
  if (roof.type === 'gable') return { eaves: 2 * A, rakes: 4 * slope(B / 2), ridges: A, hips: 0, perimeter: 2 * (A + B) };
  if (roof.type === 'shed') return { eaves: A, rakes: 2 * slope(B), ridges: 0, hips: 0, perimeter: 2 * (A + B) };
  // hip: ridge along the longer side, four hips from the corners
  const run = Math.min(A, B) / 2;
  const hip = Math.sqrt(2 * run * run + Math.pow(run * Math.tan(roof.pitch || 0), 2));
  return { eaves: 2 * (A + B), rakes: 0, ridges: Math.abs(A - B), hips: 4 * hip, perimeter: 2 * (A + B) };
}

const r2 = (v) => Math.round(v * 100) / 100;

/**
 * Takeoff lines for accessories: [{id, name, qty, unit, why}] (quantities only — prices are applied by the estimate)
 * walls are clad in `wallDef`: house wrap only behind cladding (not masonry or render).
 */
export function accessoryQuantities(L, areas, materials) {
  const rl = roofLines(L);
  const out = [];
  const roofDef = getMaterial(materials.roof && materials.roof.material);
  const wallDef = getMaterial(materials.walls && materials.walls.material);
  if (L.roof.type !== 'flat') {
    const gutter = rl.eaves + (L.garage.enabled ? (L.garage.roof.x1 - L.garage.roof.x0) : 0);
    out.push({ id: 'acc_gutter', qty: r2(gutter), why: `along the eaves (${r2(rl.eaves)} m${L.garage.enabled ? ' + garage' : ''})` });
    out.push({ id: 'acc_downspout', qty: Math.max(2, Math.ceil(gutter / 10)), why: 'one for every ~10 m of gutter' });
    if (rl.ridges + rl.hips > 0.1) out.push({ id: 'acc_ridge', qty: r2(rl.ridges + rl.hips), why: rl.hips ? `ridge ${r2(rl.ridges)} m + hips ${r2(rl.hips)} m` : 'along the ridge' });
    out.push({ id: 'acc_drip', qty: r2(rl.eaves + rl.rakes), why: 'eaves and rakes' });
    if (roofDef && !['membrane', 'grass'].includes(roofDef.gen)) out.push({ id: 'acc_underlay', qty: r2(areas.roof), why: 'under the whole pitched roof' });
  } else {
    out.push({ id: 'acc_downspout', qty: Math.max(2, Math.ceil(rl.perimeter / 15)), why: 'roof outlets for the flat roof' });
    out.push({ id: 'acc_drip', qty: r2(rl.perimeter), why: 'roof edge trim' });
  }
  if (wallDef && ['clapboard', 'boardBatten', 'wood', 'corrugated', 'metalPanel'].includes(wallDef.gen)) {
    out.push({ id: 'acc_wrap', qty: r2(areas.walls), why: 'weather barrier behind the cladding' });
  }
  return out.map((a) => ({ ...getAccessory(a.id), ...a })).filter((a) => a.qty > 0);
}
