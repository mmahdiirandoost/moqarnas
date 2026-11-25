/**
 * Design review — rule-based checks a designer would otherwise do by eye.
 *
 *   errors    things that do not work (a door that cannot open, a room nobody can reach)
 *   warnings  things that will be uncomfortable or look wrong (no space in front of a wardrobe)
 *   tips      things that are usually wanted (no window in a bedroom, no bed in a bedroom)
 *
 * Every issue: { id, roomId, room, severity, title, detail, uid? } — uid is the piece to select.
 * Rooms must carry their `links` (plan.withLinks) so doorways between rooms are checked too.
 */
import { computeRoomLayout } from './layout';
import { getFurniture } from './furniture';
import { footprint, box, wallPoint, frontZone, FRONT_CLEARANCE, MAY_BE_IN_FRONT, LOW } from './rooms';

const DOOR_CLEAR = 0.95;         // depth of a door swing kept free inside the room
const TUCK_UNDER = new Set(['table', 'roundTable', 'desk', 'kitchenBase']);

const ESSENTIALS = {
  bedroom: [['a bed', (m) => m.has('bed') || m.has('bunkBed')]],
  kids: [['a bed', (m) => m.has('bed') || m.has('bunkBed')]],
  kitchen: [['a sink', (m) => m.has('sinkUnit')], ['a cooker', (m) => m.has('cooker')], ['a fridge', (m) => m.has('fridge')]],
  bathroom: [['a toilet', (m) => m.has('toilet')], ['a bath or shower', (m) => m.has('bathtub') || m.has('shower')], ['a basin', (m) => m.has('vanity')]],
  dining: [['a dining table', (_, ids) => ids.has('dining_table') || ids.has('dining_round')]],
  office: [['a desk', (m) => m.has('desk')]],
  living: [['somewhere to sit', (m) => m.has('sofa') || m.has('cornerSofa') || m.has('armchair')]],
};
const HABITABLE = new Set(['living', 'bedroom', 'kids', 'office', 'dining']);

const hit = (a, b, pad = 0.02) => a.x0 < b.x1 - pad && a.x1 > b.x0 + pad && a.z0 < b.z1 - pad && a.z1 > b.z0 + pad;
const hit3 = (a, b) => hit(a, b, 0.03) && a.y0 < b.y1 - 0.02 && a.y1 > b.y0 + 0.02;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const outside = (zone, params) => zone.x0 < -params.width / 2 - 0.02 || zone.x1 > params.width / 2 + 0.02 || zone.z0 < -params.length / 2 - 0.02 || zone.z1 > params.length / 2 + 0.02;

export function reviewRoom(room) {
  const issues = [];
  const add = (severity, key, title, detail, uid) => issues.push({ id: `${room.id}:${key}`, roomId: room.id, room: room.name, severity, title, detail, ...(uid ? { uid } : {}) });
  const { params } = room;
  const layout = computeRoomLayout(params, room.type, room.links);
  const pieces = room.furniture
    .map((p) => ({ p, def: getFurniture(p.item) }))
    .filter((x) => x.def)
    .map((x) => ({ ...x, box: box(params, x.def, x.p.x, x.p.z, x.p.rot) }));
  const solid = pieces.filter((x) => !x.def.flat);
  const floorLow = solid.filter((x) => x.box.y0 < LOW);

  // reachability
  const hasDoor = Object.values(layout.walls).some((w) => w.openings.some((o) => o.kind === 'door'));
  if (!hasDoor) add('error', 'no-door', 'No way into this room', 'Give it a door on the Room tab, or connect it to a neighbouring room on the floor plan.');

  // doors that cannot open / doorways that are blocked
  Object.values(layout.walls).forEach((w) => w.openings.filter((o) => o.kind === 'door').forEach((o, i) => {
    const [ax, az] = wallPoint(params, w.id, o.cx - o.w / 2, 0);
    const [bx, bz] = wallPoint(params, w.id, o.cx + o.w / 2, DOOR_CLEAR);
    const zone = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
    floorLow.filter((x) => hit(x.box, zone)).forEach((x) => add('error', `door-${w.id}-${i}-${x.p.uid}`, `${x.def.name} blocks a door`, `It stands in the swing of the door on the ${w.id} wall. Move it at least ${Math.round(DOOR_CLEAR * 100)} cm away from the door.`, x.p.uid));
  }));

  // windows covered by tall furniture
  Object.values(layout.walls).forEach((w) => w.openings.filter((o) => o.kind === 'window').forEach((o, i) => {
    const [ax, az] = wallPoint(params, w.id, o.cx - o.w / 2, 0);
    const [bx, bz] = wallPoint(params, w.id, o.cx + o.w / 2, 0.25);
    const zone = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
    solid.filter((x) => hit(x.box, zone) && x.box.y1 > o.y0 + 0.25 && x.box.y0 < o.y0 + o.h)
      .forEach((x) => add('warning', `window-${w.id}-${i}-${x.p.uid}`, `${x.def.name} covers a window`, `It is taller than the sill of the window on the ${w.id} wall and blocks light.`, x.p.uid));
  }));

  // pieces through each other or through the walls
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) {
      const tuckedIn = [solid[i], solid[j]].some((x) => MAY_BE_IN_FRONT.has(x.def.model))
        && [solid[i], solid[j]].some((x) => TUCK_UNDER.has(x.def.model));      // chairs and stools slide under tables
      if (!tuckedIn && hit3(solid[i].box, solid[j].box)) add('warning', `overlap-${solid[i].p.uid}-${solid[j].p.uid}`, `${solid[i].def.name} overlaps ${solid[j].def.name}`, 'Two pieces stand in the same place. Move one of them.', solid[i].p.uid);
    }
  }
  pieces.forEach((x) => {
    const { hx, hz } = footprint(x.def, x.p.rot);
    if (2 * hx > params.width + 0.02 || 2 * hz > params.length + 0.02) add('warning', `toobig-${x.p.uid}`, `${x.def.name} does not fit`, `It is larger than the room (${params.width.toFixed(1)} × ${params.length.toFixed(1)} m). Choose a smaller size or make the room bigger.`, x.p.uid);
  });

  // walking space in front of beds, wardrobes, kitchen units, sanitaryware…
  solid.forEach((x) => {
    const need = FRONT_CLEARANCE[x.def.model];
    if (!need || x.def.mount !== 'floor') return;
    const zone = frontZone(x.def, x.p, need);
    const blocker = floorLow.find((o) => o !== x && !MAY_BE_IN_FRONT.has(o.def.model) && hit(o.box, zone));
    const wall = outside(zone, params);
    if (blocker || wall) {
      add('warning', `clear-${x.p.uid}`, `Not enough space in front of ${x.def.name.toLowerCase()}`,
        `Leave about ${Math.round(need * 100)} cm free in front of it${blocker ? ` — ${blocker.def.name.toLowerCase()} is in the way` : ' — it is too close to a wall'}.`, x.p.uid);
    }
    // double beds need to be reachable from at least one side
    if (x.def.model === 'bed' && x.def.size[0] >= 1.4) {
      const sides = [1, -1].map((s) => frontZone(x.def, x.p, 0.5, s));
      const sideOk = sides.some((z) => !outside(z, params) && !floorLow.some((o) => o !== x && hit(o.box, z) && o.def.model !== 'rug' && o.def.model !== 'cabinet'));
      if (!sideOk) add('warning', `bedside-${x.p.uid}`, 'The bed cannot be reached from the side', 'Leave about 50 cm beside at least one side of a double bed.', x.p.uid);
    }
  });

  // kitchen work triangle (sink – cooker – fridge)
  if (room.type === 'kitchen') {
    const find = (model) => { const f = pieces.find((x) => x.def.model === model); return f ? { x: f.p.x, z: f.p.z, uid: f.p.uid } : null; };
    const s = find('sinkUnit'); const c = find('cooker'); const f = find('fridge');
    if (s && c && f) {
      const legs = [dist(s, c), dist(c, f), dist(f, s)];
      const sum = legs.reduce((a, b) => a + b, 0);
      if (sum < 4 || legs.some((l) => l < 1.0)) add('tip', 'triangle-tight', 'Kitchen work triangle is tight', `Sink, cooker and fridge are ${sum.toFixed(1)} m apart in total; 4–7.9 m (each side at least 1.2 m) gives room to work.`, c.uid);
      else if (sum > 7.9 || legs.some((l) => l > 2.7)) add('tip', 'triangle-wide', 'Kitchen work triangle is spread out', `Sink, cooker and fridge are ${sum.toFixed(1)} m apart in total; keeping it under 7.9 m saves steps.`, c.uid);
    }
  }

  // essentials, windows, light
  const models = new Set(pieces.map((x) => x.def.model));
  const ids = new Set(pieces.map((x) => x.def.id));
  (ESSENTIALS[room.type] || []).forEach(([what, ok]) => { if (!ok(models, ids)) add('tip', `missing-${what}`, `No ${what.replace(/^an? /, '')} yet`, `A ${room.type === 'kids' ? 'kids room' : room.type} usually has ${what}. Add it from the Furniture tab.`); });
  if (HABITABLE.has(room.type) && layout.windowCount === 0) add('tip', 'no-window', 'No window', 'Living spaces and bedrooms normally need a window for daylight and fresh air (and building regulations usually ask for one).');
  if (params.width * params.length > 9 && !models.has('pendant') && !models.has('floorLamp')) add('tip', 'no-light', 'No light fittings chosen', 'Add a pendant or a floor lamp so lighting is in the estimate.');
  return issues;
}

export function reviewHome(rooms) {
  const issues = rooms.flatMap(reviewRoom);
  if (rooms.length > 1 && rooms.every((r) => r.params.doorWall === 'none')) {
    issues.push({ id: 'home:entrance', roomId: rooms[0].id, room: 'Home', severity: 'error', title: 'The home has no entrance', detail: 'Give one room (a hallway or the living room) a door on an outside wall.' });
  }
  const rank = { error: 0, warning: 1, tip: 2 };
  return issues.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export function countBySeverity(issues) {
  return issues.reduce((acc, i) => ({ ...acc, [i.severity]: (acc[i.severity] || 0) + 1 }), { error: 0, warning: 0, tip: 0 });
}
