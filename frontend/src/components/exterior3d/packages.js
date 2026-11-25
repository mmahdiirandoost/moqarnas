/**
 * Good / Better / Best packages (Hover-style): from the current design, the cheapest and the most premium
 * alternative in the same material family for every surface. "Better" is the design as it is now.
 */
import { MATERIALS, SURFACE_IDS, getMaterial, buildMaterials } from './catalog';
import { MIN_PITCH, MAX_PITCH } from './review';

/** roofing that works at this roof's pitch (the same rule the design review uses) */
export function suitsRoof(def, params) {
  if (!params) return true;
  const pitch = params.roofType === 'flat' ? 0 : params.roofPitch;
  const min = MIN_PITCH[def.gen]; const max = MAX_PITCH[def.gen];
  return (min === undefined || pitch >= min) && (max === undefined || pitch <= max);
}

/** materials allowed on a surface in the same family (catalogue group) as the current one */
function family(surface, def, params) {
  return MATERIALS.filter((m) => m.uses.includes(surface) && m.group === def.group && (surface !== 'roof' || suitsRoof(m, params)));
}

/** swap every surface to the cheapest ('good') or the most expensive ('best') option of its family */
export function packageMaterials(materials, tier, prices = {}, params = null) {
  if (tier === 'better') return materials;
  const price = (m) => (typeof prices[m.id] === 'number' ? prices[m.id] : m.price);
  const out = { ...materials };
  SURFACE_IDS.forEach((surface) => {
    const spec = materials[surface];
    const def = spec && getMaterial(spec.material);
    if (!def) return;
    const options = family(surface, def, params);
    if (options.length < 2) return;
    const pick = options.reduce((a, b) => {
      if (tier === 'good') return price(b) < price(a) ? b : a;
      return price(b) > price(a) ? b : a;
    });
    out[surface] = { material: pick.id, tint: pick.tintable && def.tintable ? spec.tint : '' };
  });
  return buildMaterials(out);
}

export const TIERS = [
  { id: 'good', label: 'Good', blurb: 'Lowest price in each material family' },
  { id: 'better', label: 'Better', blurb: 'Your design as it is' },
  { id: 'best', label: 'Best', blurb: 'Premium option in each family' },
];

/**
 * tiers with totals: priceLines(materials) must return the estimate total for a set of materials
 * (so selections, keep-existing, markup and tax are applied exactly like the real estimate).
 */
export function buildPackages(materials, prices, priceLines, params = null) {
  return TIERS.map((t) => {
    const mats = packageMaterials(materials, t.id, prices, params);
    const changed = SURFACE_IDS.filter((s) => mats[s] && materials[s] && mats[s].material !== materials[s].material);
    return { ...t, materials: mats, total: priceLines(mats), changed };
  });
}
