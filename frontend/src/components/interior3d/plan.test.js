import {
  GAP, sharedWall, computeLinks, withLinks, stripLinks, connectRooms, snapPosition, overlaps, autoArrange,
  nextFreeSpot, homeBounds, roomOffset, toWallX, doorAlong, homeFromFloorPlan,
} from './plan';
import { buildRoom } from './rooms';
import { buildParams } from './catalog';
import { computeRoomLayout, wallOutlinePoints, DOOR } from './layout';
import { computeQuantities } from './estimate';

const room = (id, x, z, width = 4, length = 3, type = 'living', extra = {}) => ({
  ...buildRoom(type, { furnished: false }), id, name: id, plan: { x, z },
  params: buildParams({ width, length, windowsBack: 0, windowsFront: 0, windowsLeft: 0, windowsRight: 0, doorWall: 'none', ...extra }, type),
});

describe('floor plan', () => {
  test('rooms one wall apart share that wall; anything else does not', () => {
    const a = room('a', 0, 0); const b = room('b', 4 + GAP, 0);
    expect(sharedWall(a, b)).toEqual({ wallA: 'right', wallB: 'left', axis: 'z', from: 0, to: 3 });
    expect(sharedWall(b, a)).toMatchObject({ wallA: 'left', wallB: 'right' });
    const below = room('c', 1, 3 + GAP, 2, 2);
    expect(sharedWall(a, below)).toEqual({ wallA: 'front', wallB: 'back', axis: 'x', from: 1, to: 3 });
    expect(sharedWall(a, room('far', 9, 0))).toBeNull();
    expect(sharedWall(a, room('tiny', 4 + GAP, 2.5, 2, 2))).toBeNull();        // only 0.5 m of shared wall: no room for a door
  });

  test('connections become doorways on both sides; shared walls get no windows', () => {
    const a = room('a', 0, 0, 4, 3, 'living', { windowsRight: 2 });
    const b = room('b', 4 + GAP, 0, 4, 3, 'kitchen', { windowsLeft: 1, windowsBack: 1 });
    const { links, broken } = computeLinks([a, b], [{ id: 'c1', a: 'a', b: 'b', offset: 0, kind: 'door' }]);
    expect(broken).toEqual([]);
    expect(links.a.doors).toEqual([{ id: 'c1', wall: 'right', cx: 0, leaf: true }]);
    expect(links.b.doors).toEqual([{ id: 'c1', wall: 'left', cx: 0, leaf: false }]);
    expect(links.a.solid.right).toEqual([[-1.5, 1.5]]);

    const [la, lb] = withLinks([a, b], [{ id: 'c1', a: 'a', b: 'b', offset: 0.5 }]).map((r) => computeRoomLayout(r.params, r.type, r.links));
    expect(la.walls.right.openings.filter((o) => o.kind === 'window')).toHaveLength(0);   // wall is shared
    expect(lb.walls.back.openings.filter((o) => o.kind === 'window')).toHaveLength(1);    // outside wall keeps its window
    const da = la.walls.right.openings.find((o) => o.kind === 'door');
    const db = lb.walls.left.openings.find((o) => o.kind === 'door');
    // the same doorway seen from both rooms: a's right wall local x runs along +z, b's left wall along -z
    expect(da.cx).toBeCloseTo(-db.cx, 5);
    expect(da.leaf).toBe(true); expect(db.leaf).toBe(false);
    expect(computeQuantities(la).door).toBe(1);                  // the leaf is priced once, in room a
    expect(computeQuantities(lb).door).toBe(0);
  });

  test('a connection between rooms that were moved apart is reported as broken', () => {
    const a = room('a', 0, 0); const b = room('b', 10, 0);
    expect(computeLinks([a, b], [{ id: 'c1', a: 'a', b: 'b' }]).broken).toEqual(['c1']);
  });

  test('connectRooms explains why rooms cannot be connected', () => {
    const a = room('a', 0, 0); const b = room('b', 4 + GAP, 0); const far = room('far', 20, 0);
    expect(connectRooms([a, b], [], 'a', 'b').connection).toMatchObject({ a: 'a', b: 'b', kind: 'door', offset: 0 });
    expect(connectRooms([a, b], [{ id: 'x', a: 'b', b: 'a' }], 'a', 'b').error).toMatch(/already connected/);
    expect(connectRooms([a, far], [], 'a', 'far').error).toMatch(/share a wall/);
    expect(connectRooms([a], [], 'a', 'a').error).toMatch(/two different rooms/);
  });

  test('dragging snaps wall to wall and edges into line', () => {
    const a = room('a', 0, 0); const b = room('b', 9, 5);
    expect(snapPosition([a, b], 'b', 4.4, 0.2)).toEqual({ x: 4 + GAP, z: 0 });
    expect(snapPosition([a, b], 'b', -4.5, 3.4)).toEqual({ x: -4 - GAP, z: 3 + GAP });
    expect(snapPosition([a, b], 'b', 12.03, 9.98)).toEqual({ x: 12.05, z: 10 });   // nothing near: 5 cm grid
  });

  test('overlap detection includes the walls', () => {
    const a = room('a', 0, 0);
    expect(overlaps(a, room('b', 4 + GAP, 0))).toBe(false);
    expect(overlaps(a, room('b', 4 + 0.1, 0))).toBe(true);
    expect(overlaps(a, room('b', 2, 1))).toBe(true);
  });

  test('auto-arrange packs rooms in rows and connects neighbours', () => {
    const rs = ['a', 'b', 'c', 'd', 'e'].map((id) => room(id, 0, 0, 5, 4));
    const { rooms, connections } = autoArrange(rs, 16);
    expect(rooms.map((r) => r.plan)).toEqual([{ x: 0, z: 0 }, { x: 5.3, z: 0 }, { x: 10.6, z: 0 }, { x: 0, z: 4.3 }, { x: 5.3, z: 4.3 }]);
    expect(connections.map((c) => `${c.a}-${c.b}`)).toEqual(['a-b', 'b-c', 'd-e', 'a-d']);
    expect(computeLinks(rooms, connections).broken).toEqual([]);
  });

  test('new rooms go to the right of the plan; bounds and offsets centre the home', () => {
    const a = room('a', 0, 0); const b = room('b', 4 + GAP, 1);
    expect(nextFreeSpot([a, b])).toEqual({ x: 8 + 2 * GAP, z: 0 });
    expect(nextFreeSpot([])).toEqual({ x: 0, z: 0 });
    const bnd = homeBounds([a, b]);
    expect(bnd.w).toBeCloseTo(8 + GAP + 0.3); expect(bnd.d).toBeCloseTo(4 + 0.3);
    const o = roomOffset(a, bnd);
    expect(o[0]).toBeCloseTo(2 - bnd.cx); expect(o[2]).toBeCloseTo(1.5 - bnd.cz);
  });

  test('wall-local coordinates and door placement along a shared wall', () => {
    const a = room('a', 2, 1, 4, 3);
    expect(toWallX(a, 'back', 5)).toBe(1);
    expect(toWallX(a, 'front', 5)).toBe(-1);
    expect(toWallX(a, 'left', 3)).toBe(-0.5);
    expect(toWallX(a, 'right', 3)).toBe(0.5);
    const sh = { from: 0, to: 4 };
    expect(doorAlong(sh, 0)).toBe(2);
    expect(doorAlong(sh, 1)).toBeCloseTo(4 - DOOR.w / 2 - 0.1);
  });

  test('stripLinks removes the transient links before saving', () => {
    const [x] = withLinks([room('a', 0, 0)], []);
    expect(x.links).toBeDefined();
    expect(stripLinks([x])[0].links).toBeUndefined();
  });

  test('walls get a notch for every door', () => {
    const pts = wallOutlinePoints(6, 2.7, [{ kind: 'door', cx: -1.5, w: 0.9, h: 2.1, y0: 0 }, { kind: 'window', cx: 0, w: 1, h: 1, y0: 1 }, { kind: 'door', cx: 1.5, w: 0.9, h: 2.1, y0: 0 }]);
    expect(pts.filter(([, y]) => y === 2.1)).toHaveLength(4);
    expect(pts[0]).toEqual([-3, 0]);
    expect(pts[pts.length - 1]).toEqual([-3, 2.7]);
  });
});

describe('floor plan from the AI floor-plan tool', () => {
  const plan = {
    rooms: [
      { id: 'r1', name: 'Living', type: 'living', x: 0, y: 0, w: 5, h: 4 },
      { id: 'r2', name: 'Kitchen', type: 'kitchen', x: 5, y: 0, w: 3.5, h: 4 },
      { id: 'r3', name: 'Bedroom', type: 'bedroom', x: 0, y: 4, w: 4, h: 3.5 },
      { id: 'r4', name: 'Store', type: 'storage', x: 4, y: 4, w: 1.2, h: 1.2 },          // too small to build
      { id: 'r5', name: 'Laundry', type: 'laundry', x: 4, y: 4, w: 2.5, h: 3.5 },
    ],
    openings: [
      { kind: 'door', x: 5, y: 1.5, length: 0.9, orientation: 'vertical' },              // living ↔ kitchen
      { kind: 'window', x: 1, y: 0, length: 1.5, orientation: 'horizontal' },             // living back wall
      { kind: 'window', x: 8.5, y: 1, length: 1.2, orientation: 'vertical' },             // kitchen right wall
    ],
  };

  test('rooms keep their size (minus the walls), position and type', () => {
    const { rooms } = homeFromFloorPlan(plan, { furnished: false });
    expect(rooms.map((r) => r.type)).toEqual(['living', 'kitchen', 'bedroom', 'utility']);
    expect(rooms[0].params.width).toBeCloseTo(5 - GAP);
    expect(rooms[0].plan).toEqual({ x: 0.15, z: 0.15 });
    expect(rooms[0].params.windowsBack).toBe(1);
    expect(rooms[1].params.windowsRight).toBe(1);
    expect(sharedWall(rooms[0], rooms[1])).not.toBeNull();
  });

  test('doors on the plan connect rooms; every room can be reached; furniture fits', () => {
    const { rooms, connections } = homeFromFloorPlan(plan);
    const pair = (c) => [c.a, c.b].map((id) => rooms.find((r) => r.id === id).name).sort().join('+');
    expect(connections.map(pair)).toContain('Kitchen+Living');
    rooms.forEach((r) => expect(connections.some((c) => c.a === r.id || c.b === r.id)).toBe(true));
    expect(computeLinks(rooms, connections).broken).toEqual([]);
    expect(rooms.some((r) => r.params.doorWall !== 'none')).toBe(true);
    rooms.forEach((r) => r.furniture.forEach((p) => {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(r.params.width / 2);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(r.params.length / 2);
    }));
    expect(rooms.find((r) => r.type === 'bedroom').furniture.some((p) => p.item === 'bed_double')).toBe(true);
  });
});
