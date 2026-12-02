/** Camera presets and daylight for the room — pure functions so they can be unit-tested. */
import { sunVector } from '../exterior3d/views';

export const VIEW_NAMES = ['dollhouse', 'front', 'top', 'eye'];
export const VIEW_LABELS = { dollhouse: '3D', front: 'Front', top: 'Plan', eye: 'Walk-in' };

/** camera position/target for a named view of a W x L x H room */
export function cameraPreset(name, params) {
  const W = params.width; const L = params.length; const H = params.height;
  const R = Math.max(W, L);
  switch (name) {
    case 'front': return { pos: [0, H + R * 0.55, L / 2 + R * 1.15 + 1], target: [0, H * 0.35, 0] };
    case 'top': return { pos: [0.001, R * 1.55 + H + 2, 0.01], target: [0, 0, 0] };
    case 'eye': {
      const eye = Math.min(1.6, H - 0.25);
      const x = W / 2 - 0.48;
      const z = L / 2 - 0.48;
      const heading = Math.atan2(W * 0.46 - 0.48, L * 0.78 - 0.48);
      return { pos: [x, eye, z], target: [x - Math.sin(heading) * 0.65, eye - 0.07, z - Math.cos(heading) * 0.65] };
    }
    default: return { pos: [R * 0.75 + 1, H + R * 0.85 + 1, L / 2 + R * 0.95 + 1], target: [0, H * 0.3, 0] };
  }
}

/** sun direction for an hour; the windows of the back wall face -z, so the sun comes from that side */
export function roomSunVector(hour) {
  const [x, y, z] = sunVector(Math.min(20, Math.max(6, hour)));
  return [x, y, -z];
}

/** 0..1 amount of daylight (dusk and night after 20:00 are dark, so the room lights matter) */
export function daylight(hour) {
  if (hour <= 6 || hour >= 20.5) return 0.05;
  const t = (hour - 6) / 14.5;
  return Math.max(0.05, Math.pow(Math.sin(Math.PI * Math.min(1, t)), 0.6));
}
