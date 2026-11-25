import { wasteFactor, toSquares, roofLines, accessoryQuantities, ACCESSORIES } from './takeoff';
import { packageMaterials, buildPackages, TIERS } from './packages';
import { reviewExterior, MIN_PITCH, contrast } from './review';
import { houseFromPhoto } from './photoMap';
import { sunVectorFacing, sunVector } from './views';
import { computeLayout } from './layout';
import { computeAreas } from './areas';
import { buildParams, buildMaterials, getMaterial, PRESETS, applyPreset } from './catalog';
import { exteriorLines, applySelections, computeTotals } from '../studio3d/estimating';

const P = (o = {}) => buildParams(o);
const M = (o = {}) => buildMaterials(o);

describe('takeoff', () => {
  test('waste factors by material and roof shape', () => {
    expect(wasteFactor('roof', getMaterial('shingle_asphalt'), 'gable')).toBeCloseTo(0.10);
    expect(wasteFactor('roof', getMaterial('shingle_asphalt'), 'hip')).toBeCloseTo(0.15);
    expect(wasteFactor('roof', getMaterial('metal_seam'), 'gable')).toBeCloseTo(0.08);
    expect(wasteFactor('walls', getMaterial('clapboard'))).toBeCloseTo(0.10);
    expect(wasteFactor('walls', getMaterial('brick_red'))).toBeCloseTo(0.05);
    expect(wasteFactor('glass', getMaterial('glass_clear'))).toBe(0);
    expect(toSquares(9.290304)).toBeCloseTo(1, 3);          // 100 sq ft
  });

  test('roof lines follow the roof shape', () => {
    const L = (o) => computeLayout(P({ width: 10, depth: 8, overhang: 0.5, garage: 'none', ...o }));
    const gable = roofLines(L({ roofType: 'gable' }));
    expect(gable.eaves).toBeCloseTo(22); expect(gable.ridges).toBeCloseTo(11); expect(gable.hips).toBe(0);
    const hip = roofLines(L({ roofType: 'hip' }));
    expect(hip.eaves).toBeCloseTo(2 * (11 + 9)); expect(hip.ridges).toBeCloseTo(2); expect(hip.hips).toBeGreaterThan(4 * 4.5);
    const shed = roofLines(L({ roofType: 'shed' }));
    expect(shed.eaves).toBeCloseTo(11); expect(shed.ridges).toBe(0);
    expect(roofLines(L({ roofType: 'flat' })).eaves).toBe(0);
  });

  test('accessories: gutters, downspouts, ridge, drip edge, underlayment and wrap behind cladding only', () => {
    const p = P({ roofType: 'gable', garage: 'none' });
    const L = computeLayout(p);
    const acc = accessoryQuantities(L, computeAreas(L), M({ walls: { material: 'clapboard' } }));
    const ids = acc.map((a) => a.id);
    expect(ids).toEqual(['acc_gutter', 'acc_downspout', 'acc_ridge', 'acc_drip', 'acc_underlay', 'acc_wrap']);
    const gutter = acc.find((a) => a.id === 'acc_gutter');
    expect(acc.find((a) => a.id === 'acc_downspout').qty).toBe(Math.max(2, Math.ceil(gutter.qty / 10)));
    const brick = accessoryQuantities(L, computeAreas(L), M({ walls: { material: 'brick_red' } })).map((a) => a.id);
    expect(brick).not.toContain('acc_wrap');
    const flat = computeLayout(P({ roofType: 'flat', garage: 'none' }));
    expect(accessoryQuantities(flat, computeAreas(flat), M({ roof: { material: 'membrane_flat' } })).map((a) => a.id)).toEqual(['acc_downspout', 'acc_drip', 'acc_wrap']);    // default walls are clad
    ACCESSORIES.forEach((a) => expect(a.id).toMatch(/^[a-z0-9_]{1,40}$/));
  });

  test('exterior lines price order quantities and include the accessories', () => {
    const lines = exteriorLines(P(), M(), { acc_gutter: 40 });
    const roof = lines.find((l) => l.key === 'ext:roof');
    expect(roof.qty).toBeCloseTo(roof.area * (1 + roof.waste), 1);
    expect(roof.detail).toMatch(/squares/);
    const gutter = lines.find((l) => l.key === 'ext:acc_gutter');
    expect(gutter).toMatchObject({ category: 'Accessories', unit: 'm', unitPrice: 40, group: 'Roof & weatherproofing' });
  });
});

describe('good / better / best', () => {
  test('good is the cheapest and best the dearest in each family; better is unchanged', () => {
    const mats = M({ roof: { material: 'shingle_asphalt' }, walls: { material: 'clapboard', tint: '#1f3a5f' } });
    const good = packageMaterials(mats, 'good');
    const best = packageMaterials(mats, 'best');
    expect(good.roof.material).toBe('membrane_flat');           // cheapest roofing, when the pitch is not known
    const pitched = packageMaterials(mats, 'good', {}, P({ roofType: 'gable', roofPitch: 30 }));
    expect(pitched.roof.material).toBe('shingle_asphalt');      // a membrane would not work on a 30° roof
    expect(reviewExterior(P({ roofType: 'gable', roofPitch: 30 }), pitched).some((i) => i.severity === 'error')).toBe(false);
    expect(packageMaterials(mats, 'best', {}, P({ roofType: 'gable', roofPitch: 15 })).roof.material).not.toBe('slate');
    expect(best.roof.material).toBe('slate');
    expect(best.walls.material).toBe('charred_timber');
    expect(packageMaterials(mats, 'better')).toBe(mats);
    expect(packageMaterials(mats, 'good', { green_roof: 1 }).roof.material).toBe('green_roof');   // your prices count
  });

  test('no package ever produces a design-review error', () => {
    PRESETS.forEach((preset) => {
      const { params, materials } = applyPreset(preset.id);
      ['good', 'best'].forEach((tier) => {
        const errors = reviewExterior(params, packageMaterials(materials, tier, {}, params)).filter((i) => i.severity === 'error');
        expect(`${preset.id}/${tier}: ${errors.map((e) => e.title).join(' | ')}`).toBe(`${preset.id}/${tier}: `);
      });
    });
  });

  test('package totals come from the same estimate', () => {
    const p = P();
    const total = (mats) => computeTotals(applySelections(exteriorLines(p, mats, {}), {}), {}).total;
    const pk = buildPackages(M(), {}, total);
    expect(pk.map((x) => x.id)).toEqual(TIERS.map((t) => t.id));
    expect(pk[0].total).toBeLessThan(pk[1].total);
    expect(pk[2].total).toBeGreaterThan(pk[1].total);
    expect(pk[1].changed).toEqual([]);
    expect(pk[0].changed.length).toBeGreaterThan(0);
  });
});

describe('exterior review', () => {
  const titles = (i) => i.map((x) => x.title);
  test('presets raise no errors or warnings', () => {
    PRESETS.forEach((preset) => {
      const { params, materials } = applyPreset(preset.id);
      const bad = reviewExterior(params, materials).filter((i) => i.severity !== 'tip');
      expect(`${preset.id}: ${titles(bad).join(' | ')}`).toBe(`${preset.id}: `);
    });
  });

  test('roofing versus pitch', () => {
    expect(reviewExterior(P({ roofType: 'flat' }), M({ roof: { material: 'shingle_asphalt' } }))[0]).toMatchObject({ severity: 'error', id: 'roof-too-flat', surface: 'roof' });
    expect(titles(reviewExterior(P({ roofType: 'gable', roofPitch: 14 }), M({ roof: { material: 'slate' } })))).toContain('Natural slate on a roof that is too flat');
    expect(reviewExterior(P({ roofType: 'gable', roofPitch: 30 }), M({ roof: { material: 'membrane_flat' } }))[0]).toMatchObject({ severity: 'error', id: 'roof-too-steep' });
    expect(titles(reviewExterior(P({ roofType: 'gable', roofPitch: MIN_PITCH.slate }), M({ roof: { material: 'slate' } }))).join()).not.toMatch(/too flat/);
    // a roof that is being kept is not reviewed
    expect(reviewExterior(P({ roofType: 'flat' }), M({ roof: { material: 'shingle_asphalt' } }), { keepExisting: ['roof'] }).some((i) => i.id === 'roof-too-flat')).toBe(false);
  });

  test('overhang, contrast and busy façades', () => {
    expect(titles(reviewExterior(P({ overhang: 0 }), M({ walls: { material: 'cedar_cladding' } })))).toContain('Walls without roof overhang');
    expect(titles(reviewExterior(P(), M({ walls: { material: 'stucco_white', tint: '#25272a' }, trim: { material: 'metal_black' } })))).toContain('Trim blends into the walls');
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(255);
    const busy = M({ walls: { material: 'brick_red' }, roof: { material: 'tile_clay' }, trim: { material: 'wood_stained' }, door: { material: 'door_panelled' }, foundation: { material: 'stone_ashlar' }, chimney: { material: 'stucco_white' } });
    expect(titles(reviewExterior(P({ chimney: true, roofType: 'gable' }), busy))).toContain('Many different materials');
  });
});

describe('house photo → model', () => {
  test('shape, materials and colours from the AI reading', () => {
    const out = houseFromPhoto(P(), M(), {
      floors: 1, roof_type: 'hip', roof_pitch: 25, width_m: 13.3, depth_m: 10, garage: 'right', porch: false, chimney: false,
      windows_per_floor: 4, wall: 'brick', wall_color: '#4a4744', roof: 'clay_tile', roof_color: '#b4562f', trim_color: '#f4f2ee',
    });
    expect(out.params).toMatchObject({ floors: 1, roofType: 'hip', roofPitch: 25, width: 13.5, depth: 10, garage: 'right', porch: false, windowsPerFloor: 4 });
    expect(out.materials.walls).toEqual({ material: 'brick_charcoal', tint: '' });
    expect(out.materials.roof.material).toBe('tile_clay');
    expect(out.materials.trim).toEqual({ material: 'paint_flat', tint: '#f4f2ee' });
    const render = houseFromPhoto(P(), M(), { floors: 2, roof_type: 'flat', roof_pitch: 2, width_m: 12, depth_m: 9, garage: 'none', windows_per_floor: 3, wall: 'render', wall_color: '#e8d3b0', roof: '' });
    expect(render.materials.walls).toEqual({ material: 'stucco_white', tint: '#e8d3b0' });
    expect(render.materials.roof.material).toBe('membrane_flat');
  });
});

describe('orientation', () => {
  test('facing south keeps the sun as before; other facings rotate it', () => {
    expect(sunVectorFacing(13, 'S')).toEqual(sunVector(13));
    const n = sunVectorFacing(13, 'N'); const s = sunVector(13);
    expect(n[2]).toBeCloseTo(-s[2]); expect(n[1]).toBeCloseTo(s[1]);
    const e = sunVectorFacing(13, 'E');
    expect(Math.abs(e[0])).toBeGreaterThan(Math.abs(e[2]));
    expect(P().facing).toBe('S');
  });
});
