import React from 'react';
import * as THREE from 'three';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import RoomModel from './RoomModel';
import { buildRoom } from './rooms';
import { buildParams, activeSurfaces } from './catalog';
import { FURNITURE } from './furniture';

jest.mock('./FurnitureAsset', () => ({ __esModule: true, default: ({ fallback }) => fallback }));

global.IS_REACT_ACT_ENVIRONMENT = true;

const render = (room, extra = {}) => ReactThreeTestRenderer.create(<RoomModel room={room} {...extra} />);
const named = (r, re) => r.scene.findAll((n) => n.instance && re.test(n.instance.name || ''));
const surfaces = (r) => new Set(named(r, /^surface:/).map((n) => n.instance.name.replace('surface:', '')));

describe('RoomModel scene graph', () => {
  test('every surface of each room type is in the scene', async () => {
    for (const type of ['living', 'kitchen', 'bathroom']) {
      const r = await render(buildRoom(type, { furnished: false }));
      expect([...surfaces(r)].sort()).toEqual(activeSurfaces(type).map((s) => s.id).sort());
      await r.unmount();
    }
  });

  test('walls have real openings: one door leaf and a frame for every window', async () => {
    const room = buildRoom('living', { furnished: false });
    room.params = buildParams({ width: 6, length: 5, windowsBack: 2, windowsLeft: 1, doorWall: 'front' });
    const r = await render(room);
    expect(named(r, /^wall:/).map((n) => n.instance.name).sort()).toEqual(['wall:back', 'wall:front', 'wall:left', 'wall:right']);
    const back = named(r, /^wall:back$/)[0];
    const wallMesh = back.children.find((c) => c.instance.name === 'surface:accentWall').instance;
    wallMesh.geometry.computeBoundingBox();
    const size = wallMesh.geometry.boundingBox.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(6.3, 5); expect(size.y).toBeCloseTo(2.7, 5); expect(size.z).toBeCloseTo(0.15, 5);
    expect(named(r, /^surface:windows$/)).toHaveLength(3 * 5);            // 3 windows x (4 frame sides + sill); 1.2 m is too narrow for a mullion
    expect(named(r, /^surface:door$/)).toHaveLength(4);                   // leaf + 3 architrave pieces
    await r.unmount();
  });

  test('every catalogue piece renders, positioned and turned as placed', async () => {
    const room = buildRoom('living', { furnished: false });
    room.params = buildParams({ width: 12, length: 12 });
    room.furniture = FURNITURE.map((f, i) => ({ uid: `u${i}`, item: f.id, x: -5 + (i % 8) * 1.4, z: -5 + Math.floor(i / 8) * 1.6, rot: i % 2 ? 90 : 0, tint: '' }));
    room.furniture.push({ uid: 'ghost', item: 'not_in_catalogue', x: 0, z: 0, rot: 0, tint: '' });
    const r = await render(room);
    const items = named(r, /^item:/);
    expect(items).toHaveLength(FURNITURE.length);                        // unknown ids are skipped
    const first = items.find((n) => n.instance.name === 'item:u1').instance;
    expect(first.position.x).toBeCloseTo(-3.6); expect(first.rotation.y).toBeCloseTo(Math.PI / 2);
    const mirror = items.find((n) => n.instance.name === `item:u${FURNITURE.findIndex((f) => f.id === 'mirror')}`).instance;
    expect(mirror.position.y).toBeCloseTo(1.05);                           // wall-mounted
    items.forEach((n) => expect(n.children.length).toBeGreaterThan(0));
    await r.unmount();
  });

  test('clicking a surface or a piece reports it', async () => {
    const room = buildRoom('bedroom');
    const onSelect = jest.fn();
    const r = await render(room, { onSelect });
    await r.fireEvent(named(r, /^surface:floor$/)[0], 'click');
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'surface', id: 'floor', roomId: room.id });
    const bed = room.furniture.find((p) => p.item === 'bed_double');
    const group = named(r, new RegExp(`^item:${bed.uid}$`))[0];
    await r.fireEvent(group, 'pointerDown', { stopPropagation() {}, button: 0, ray: new THREE.Ray(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0)), target: { setPointerCapture() {} } });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'item', uid: bed.uid, roomId: room.id });
    await r.unmount();
  });

  test('dragging a piece reports the new floor position under the pointer', async () => {
    const room = buildRoom('living', { furnished: false });
    room.furniture = [{ uid: 't1', item: 'coffee_table', x: 0, z: 0, rot: 0, tint: '' }];
    const onMoveItem = jest.fn(); const onSelect = jest.fn();
    const r = await render(room, { onSelect, onMoveItem });
    const g = named(r, /^item:t1$/)[0];
    const down = (x, z) => new THREE.Ray(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
    const target = { setPointerCapture: jest.fn(), releasePointerCapture: jest.fn() };
    await r.fireEvent(g, 'pointerDown', { stopPropagation() {}, button: 0, ray: down(0.2, 0.1), target, pointerId: 1 });
    await r.fireEvent(g, 'pointerMove', { stopPropagation() {}, ray: down(1.2, -0.4), target, pointerId: 1 });
    expect(onMoveItem).toHaveBeenLastCalledWith('t1', expect.closeTo(1, 5), expect.closeTo(-0.5, 5));
    await r.fireEvent(g, 'pointerUp', { stopPropagation() {}, target, pointerId: 1 });
    expect(target.releasePointerCapture).toHaveBeenCalled();
    await r.unmount();
  });
});
