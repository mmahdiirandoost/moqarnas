/**
 * Exterior design review — material and roof checks a roofer or architect would raise.
 * Issues: { id, severity: 'error' | 'warning' | 'tip', title, detail, surface? } (surface = what to select).
 * Minimum pitches are typical manufacturer guidance; local codes and products vary.
 */
import { getMaterial, activeSurfaces } from './catalog';
import { hexToRgb } from './patterns';

/** lowest pitch (degrees) each roofing works at, by texture generator */
export const MIN_PITCH = { shingle: 18, shake: 18, clayTile: 17, slate: 20, corrugated: 5, standingSeam: 3 };
/** steepest pitch (degrees) a roofing works at */
export const MAX_PITCH = { membrane: 3, grass: 30 };

const colourOf = (spec, def) => (def ? (def.tintable && spec.tint ? spec.tint : def.base) : '#000000');

/** perceived brightness difference 0..255 */
export function contrast(a, b) {
  const lum = (hex) => { const [r, g, bl] = hexToRgb(hex); return 0.299 * r + 0.587 * g + 0.114 * bl; };
  return Math.abs(lum(a) - lum(b));
}

export function reviewExterior(params, materials, { keepExisting = [] } = {}) {
  const issues = [];
  const add = (severity, id, title, detail, surface) => issues.push({ id, severity, title, detail, ...(surface ? { surface } : {}) });
  const spec = (s) => materials[s] || {};
  const def = (s) => getMaterial(spec(s).material);
  const roof = def('roof');
  const pitch = params.roofType === 'flat' ? 0 : params.roofPitch;

  // roofing vs pitch
  if (roof && !keepExisting.includes('roof')) {
    const min = MIN_PITCH[roof.gen];
    const max = MAX_PITCH[roof.gen];
    if (min !== undefined && pitch < min) {
      add(params.roofType === 'flat' ? 'error' : 'warning', 'roof-too-flat', `${roof.name} on a roof that is too flat`,
        `${roof.name} needs a pitch of at least about ${min}° to shed water; this roof is ${params.roofType === 'flat' ? 'flat' : `${pitch}°`}. Raise the pitch or choose a membrane or standing-seam metal.`, 'roof');
    }
    if (max !== undefined && pitch > max) {
      add(roof.gen === 'membrane' ? 'error' : 'warning', 'roof-too-steep', `${roof.name} on a roof that is too steep`,
        `${roof.name} is meant for flat or low roofs (up to about ${max}°); this roof is ${pitch}°. Choose shingles, tiles or metal for a pitched roof.`, 'roof');
    }
  }

  // weather protection for timber and render walls
  const walls = def('walls');
  if (walls && ['wood', 'stucco'].includes(walls.gen) && params.overhang < 0.2) {
    add('warning', 'no-overhang', 'Walls without roof overhang', `${walls.name} weathers faster without an overhang to shelter it; 30–60 cm is typical.`, 'walls');
  }

  // contrast between trim and walls
  const trim = def('trim');
  if (walls && trim && contrast(colourOf(spec('walls'), walls), colourOf(spec('trim'), trim)) < 18) {
    add('tip', 'low-contrast', 'Trim blends into the walls', 'Window frames and fascia almost match the wall colour — a lighter or darker trim gives the façade definition.', 'trim');
  }

  // a calm palette: count distinct material families on the main façade
  const families = new Set(['walls', 'roof', 'trim', 'door', 'foundation', 'columns', 'chimney']
    .filter((s) => activeSurfaces(params).some((a) => a.id === s))
    .map((s) => def(s)).filter(Boolean).map((d) => d.gen));
  if (families.size >= 6) {
    add('tip', 'busy', 'Many different materials', `The façade uses ${families.size} different material types; two or three main ones usually look more coherent.`);
  }

  // dark roof in strong sun
  if (roof && roof.gen !== 'grass' && contrast(colourOf(spec('roof'), roof), '#000000') < 60 && params.roofType !== 'flat') {
    add('tip', 'dark-roof', 'Very dark roof', 'Dark roofs absorb more heat; in a warm climate a lighter or "cool roof" finish lowers cooling costs.', 'roof');
  }

  // garage door width vs house
  if (params.garage !== 'none' && params.width < 9) {
    add('tip', 'garage-dominant', 'Garage dominates a narrow front', 'On a house under 9 m wide the garage door takes over the front; a wood-look or a darker door helps it recede.', 'garageDoor');
  }

  const rank = { error: 0, warning: 1, tip: 2 };
  return issues.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
