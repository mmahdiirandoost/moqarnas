/** Camera presets and sun position — pure functions so they can be unit-tested. */

export const VIEW_NAMES = ['corner', 'front', 'back', 'top'];

/** camera position/target for a named view of the current house */
export function cameraPreset(name, params) {
  const W = params.width; const D = params.depth;
  const H = params.floors * params.floorHeight;
  const span = Math.max(W, D) + (params.garage !== 'none' ? 4 : 0);
  const R = span * 1.05 + 9;
  // look from the garage side by default so the garage is not hidden behind the house
  const side = params.garage === 'left' ? -1 : 1;
  const target = [0, Math.min(3.5, H / 2 + 0.5), 0];
  switch (name) {
    case 'front': return { pos: [0, H * 0.9 + 3, R * 1.05], target };
    case 'back': return { pos: [-side * R * 0.5, H * 0.9 + 4, -R], target };
    case 'top': return { pos: [0.001, R * 1.5 + H, R * 0.35], target: [0, 0, 0] };
    default: return { pos: [side * R * 0.75, H * 0.8 + 4.5, R * 0.9], target };
  }
}

/** unit vector pointing at the sun for an hour between 6 and 20 (+z = front of the house) */
export function sunVector(hour) {
  const t = (hour - 6) / 14;
  const elev = Math.sin(Math.PI * t) * (62 * Math.PI / 180) + (4 * Math.PI / 180);
  const az = ((hour - 13) / 7) * (75 * Math.PI / 180);
  return [Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev)];
}

/** compass bearing of the front of the house: S = the front gets the midday sun (northern hemisphere) */
export const FACING_ANGLE = { S: 0, W: Math.PI / 2, N: Math.PI, E: -Math.PI / 2 };

/** sun direction for an hour when the front of the house faces `facing` (N/E/S/W) */
export function sunVectorFacing(hour, facing = 'S') {
  const [x, y, z] = sunVector(hour);
  const a = FACING_ANGLE[facing] || 0;
  return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
}

export function sunIntensity(hour) {
  const t = Math.min(1, Math.max(0, (hour - 6) / 14));
  return 0.7 + 1.7 * Math.pow(Math.sin(Math.PI * t), 0.7);
}

export function formatHour(hour) {
  const h = Math.floor(hour); const m = Math.round((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
