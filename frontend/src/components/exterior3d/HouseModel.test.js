import React from 'react';
import * as THREE from 'three';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import HouseModel from './HouseModel';
import { buildMaterials, buildParams, materialsForSurface, SURFACE_IDS, getMaterial } from './catalog';

global.IS_REACT_ACT_ENVIRONMENT = true;

const render = (params = {}, materials = {}, extra = {}) =>
  ReactThreeTestRenderer.create(
    <HouseModel params={buildParams(params)} materials={buildMaterials(materials)} {...extra} />
  );

const meshes = (r) => r.scene.findAll((n) => n.instance && n.instance.isMesh && /^surface:/.test(n.instance.name || ''));
const bySurface = (r, id) => meshes(r).filter((m) => m.instance.name === `surface:${id}`);
const surfacesPresent = (r) => new Set(meshes(r).map((m) => m.instance.name.replace('surface:', '')));

describe('HouseModel scene graph', () => {
  test('the default house has a mesh for every one of the 14 surfaces', async () => {
    const r = await render();
    expect([...surfacesPresent(r)].sort()).toEqual([...SURFACE_IDS].sort());
    await r.unmount();
  });

  test('options add and remove parts', async () => {
    let r = await render({ garage: 'none', porch: false, chimney: false, fence: false });
    let present = surfacesPresent(r);
    ['garageDoor', 'driveway', 'columns', 'chimney', 'fence'].forEach((s) => expect(present.has(s)).toBe(false));
    ['walls', 'roof', 'door', 'glass', 'porch', 'path', 'ground', 'foundation', 'trim'].forEach((s) => expect(present.has(s)).toBe(true));
    await r.unmount();

    r = await render({ roofType: 'flat', chimney: true });
    expect(surfacesPresent(r).has('chimney')).toBe(false);          // flat roofs have no chimney
    await r.unmount();

    r = await render({ garage: 'right' });
    expect(surfacesPresent(r).has('garageDoor')).toBe(true);
    await r.unmount();
  });

  test('roof plane count matches the roof type', async () => {
    const counts = {};
    for (const roofType of ['gable', 'hip', 'shed', 'flat']) {
      const r = await render({ roofType, garage: 'none', porch: false, chimney: false });
      counts[roofType] = bySurface(r, 'roof').length;
      await r.unmount();
    }
    expect(counts).toEqual({ gable: 2, hip: 4, shed: 1, flat: 1 });
  });

  test('windows are real openings in the walls and every window has glass', async () => {
    const r = await render({ floors: 2, windowsPerFloor: 3, garage: 'none' });
    const glass = bySurface(r, 'glass').length;
    expect(glass).toBe(5 + 2 * 2 + 2 * 2 * 2);                      // front 6-1 door, back 2 cols x 2, sides 2 x 2 floors x 2
    const front = r.scene.findAll((n) => n.instance && n.instance.name === 'wall:front')[0];
    const wallMesh = front.children.find((c) => c.instance.name === 'surface:walls').instance;
    wallMesh.geometry.computeBoundingBox();
    const size = wallMesh.geometry.boundingBox.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(12, 5); expect(size.y).toBeCloseTo(6, 5); expect(size.z).toBeCloseTo(0.28, 5);
    expect(wallMesh.geometry.index || wallMesh.geometry.attributes.position.count).toBeTruthy();
    await r.unmount();
  });

  test('every surface gets the material assigned to it', async () => {
    // give every surface its LAST allowed material (differs from the defaults), tinted when possible
    const chosen = {};
    SURFACE_IDS.forEach((id) => {
      const items = materialsForSurface(id).flatMap((g) => g.items);
      const def = items[items.length - 1];
      chosen[id] = { material: def.id, tint: def.tintable ? '#336699' : '' };
    });
    const r = await render({}, chosen);
    SURFACE_IDS.forEach((id) => {
      const def = getMaterial(chosen[id].material);
      bySurface(r, id).forEach((m) => {
        const mat = m.instance.material;
        if (def.glass) {
          expect(mat.type).toBe('MeshPhysicalMaterial');
          expect(mat.opacity).toBeCloseTo(def.opacity, 5);
          expect(mat.color.getHexString()).toBe(def.base.slice(1));
        } else {
          expect(mat.type).toBe('MeshStandardMaterial');
          const want = (def.tintable ? chosen[id].tint : def.base).slice(1);
          expect(mat.color.getHexString()).toBe(want);                // no canvas in jsdom => flat colour fallback
          expect(mat.roughness).toBeCloseTo(def.rough, 5);
          expect(mat.metalness).toBeCloseTo(def.metal, 5);
        }
      });
    });
    await r.unmount();
  });

  test('changing a material changes only that surface', async () => {
    const r = await render({}, { roof: { material: 'tile_clay', tint: '' } });
    const before = bySurface(r, 'walls')[0].instance.material.color.getHexString();
    await r.update(<HouseModel params={buildParams()} materials={buildMaterials({ roof: { material: 'slate', tint: '' } })} />);
    expect(bySurface(r, 'roof')[0].instance.material.color.getHexString()).toBe(getMaterial('slate').base.slice(1));
    expect(bySurface(r, 'walls')[0].instance.material.color.getHexString()).toBe(before);
    await r.unmount();
  });

  test('clicking a part selects its surface', async () => {
    const onSelect = jest.fn();
    const r = await render({}, {}, { onSelect });
    for (const id of ['walls', 'roof', 'door', 'glass', 'garageDoor', 'ground', 'trim']) {
      await r.fireEvent(bySurface(r, id)[0], 'click', { stopPropagation: () => {} });
      expect(onSelect).toHaveBeenLastCalledWith(id);
    }
    await r.unmount();
  });

  test('the selected surface glows, nothing else does', async () => {
    const r = await render({}, {}, { selected: 'roof' });
    SURFACE_IDS.forEach((id) => bySurface(r, id).forEach((m) =>
      expect(m.instance.material.emissiveIntensity).toBeCloseTo(id === 'roof' ? 0.07 : 0, 5)));
    await r.unmount();
  });

  test('hovering highlights, leaving clears it', async () => {
    const r = await render();
    const wall = bySurface(r, 'walls')[0];
    await r.fireEvent(wall, 'pointerOver', { stopPropagation: () => {} });
    expect(bySurface(r, 'walls')[0].instance.material.emissiveIntensity).toBeCloseTo(0.03, 5);
    await r.fireEvent(bySurface(r, 'walls')[0], 'pointerOut');
    expect(bySurface(r, 'walls')[0].instance.material.emissiveIntensity).toBeCloseTo(0, 5);
    await r.unmount();
  });

  test('landscaping is decorative only (never intercepts clicks)', async () => {
    const r = await render({ landscaping: true });
    const deco = r.scene.findAll((n) => n.instance && n.instance.isMesh && !/^surface:/.test(n.instance.name || '') && n.instance.raycast.name !== 'raycast');
    expect(deco.length).toBeGreaterThan(5);
    const none = await render({ landscaping: false });
    expect(none.scene.findAll((n) => n.instance && n.instance.name === 'landscaping')).toHaveLength(0);
    await r.unmount(); await none.unmount();
  });

  test('builds every roof / garage / floors combination without throwing', async () => {
    for (const roofType of ['gable', 'hip', 'shed', 'flat']) {
      for (const garage of ['none', 'left', 'right']) {
        for (const [width, depth, floors] of [[6, 6, 1], [24, 18, 3], [8, 16, 2]]) {
          const r = await render({ roofType, garage, width, depth, floors });
          expect(meshes(r).length).toBeGreaterThan(40);
          await r.unmount();
        }
      }
    }
  });
});
