import { computeLayout, roofFaces, roofHeightAt, BASE_H } from './layout';
import { computeAreas, estimateCost } from './areas';
import {
  SURFACES, SURFACE_IDS, MATERIALS, PRESETS, DEFAULT_MATERIALS, DEFAULT_PARAMS, PARAM_LIMITS,
  getMaterial, materialsForSurface, buildMaterials, buildParams, applyPreset, activeSurfaces,
} from './catalog';
import { PATTERN_NAMES } from './patterns';
import { cameraPreset, sunVector, sunIntensity, formatHour, VIEW_NAMES } from './views';

// ── catalogue integrity ───────────────────────────────────────────────

describe('catalogue', () => {
  test('every surface can be given at least one material', () => {
    SURFACE_IDS.forEach((id) => expect(materialsForSurface(id).length).toBeGreaterThan(0));
  });

  test('materials are well formed', () => {
    const ids = new Set();
    MATERIALS.forEach((m) => {
      expect(ids.has(m.id)).toBe(false); ids.add(m.id);
      expect(m.id).toMatch(/^[a-z0-9_]{1,40}$/);                 // the backend validates the same pattern
      expect(m.price).toBeGreaterThan(0);
      expect(m.size[0]).toBeGreaterThan(0); expect(m.size[1]).toBeGreaterThan(0);
      expect(m.base).toMatch(/^#[0-9a-f]{6}$/i);
      expect(m.uses.length).toBeGreaterThan(0);
      m.uses.forEach((u) => expect(SURFACE_IDS).toContain(u));
      if (m.glass) expect(m.opacity).toBeGreaterThan(0); else expect(PATTERN_NAMES).toContain(m.gen);
    });
  });

  test('defaults and presets only use materials that are allowed on that surface', () => {
    const check = (map) => Object.entries(map).forEach(([surface, spec]) => {
      const def = getMaterial(spec.material);
      expect(def).not.toBeNull();
      expect(def.uses).toContain(surface);
      if (spec.tint) { expect(def.tintable).toBe(true); expect(spec.tint).toMatch(/^#[0-9a-f]{6}$/i); }
    });
    check(DEFAULT_MATERIALS);
    expect(Object.keys(DEFAULT_MATERIALS).sort()).toEqual([...SURFACE_IDS].sort());
    PRESETS.forEach((p) => check(p.materials));
  });

  test('buildMaterials repairs bad or missing entries', () => {
    const m = buildMaterials({ walls: { material: 'nope' }, roof: { material: 'brick_red' }, door: { material: 'door_wood', tint: '#ff0000' } });
    expect(m.walls).toEqual(DEFAULT_MATERIALS.walls);            // unknown id
    expect(m.roof).toEqual(DEFAULT_MATERIALS.roof);              // brick is not allowed on a roof
    expect(m.door.tint).toBe('');                                // timber door is not tintable
    expect(Object.keys(m)).toHaveLength(SURFACE_IDS.length);
  });

  test('default params stay inside the limits the backend enforces', () => {
    Object.entries(PARAM_LIMITS).forEach(([k, [lo, hi]]) => {
      expect(DEFAULT_PARAMS[k]).toBeGreaterThanOrEqual(lo); expect(DEFAULT_PARAMS[k]).toBeLessThanOrEqual(hi);
    });
    PRESETS.forEach((p) => {
      const params = buildParams(p.params);
      Object.entries(PARAM_LIMITS).forEach(([k, [lo, hi]]) => {
        expect(params[k]).toBeGreaterThanOrEqual(lo); expect(params[k]).toBeLessThanOrEqual(hi);
      });
    });
  });

  test('activeSurfaces follows the house options', () => {
    const ids = (p) => activeSurfaces(p).map((s) => s.id);
    expect(ids({ ...DEFAULT_PARAMS, garage: 'none', porch: false, chimney: false, fence: false }))
      .not.toEqual(expect.arrayContaining(['garageDoor']));
    const none = ids({ ...DEFAULT_PARAMS, garage: 'none', porch: false, chimney: true, roofType: 'flat', fence: false });
    ['garageDoor', 'driveway', 'columns', 'chimney', 'fence'].forEach((s) => expect(none).not.toContain(s));
    expect(ids(DEFAULT_PARAMS)).toEqual(expect.arrayContaining(SURFACE_IDS));
  });
});

// ── layout geometry across the whole parameter space ──────────────────

function* allParams() {
  // corner cases + typical sizes, incl. a deeper-than-wide house and extreme pitches/heights
  const footprints = [[6, 6], [24, 18], [12, 9], [8, 16]];
  for (const roofType of ['gable', 'hip', 'shed', 'flat'])
    for (const floors of [1, 3])
      for (const garage of ['none', 'left', 'right'])
        for (const porch of [true, false])
          for (const windowsPerFloor of [2, 5])
            for (const [width, depth] of footprints)
              for (const floorHeight of [2.8, 3.8]) for (const roofPitch of [10, 45])
                yield { ...DEFAULT_PARAMS, roofType, floors, garage, porch, windowsPerFloor, width, depth, floorHeight, roofPitch,
                  overhang: roofType === 'flat' ? 0.3 : 1.2, chimney: true };
}

const wallTopAt = (profile, span, x) => {
  if (profile.type === 'gable') return profile.h + profile.rise * (1 - Math.abs(x) / (span / 2));
  if (profile.type === 'slope') return profile.hStart + ((profile.hEnd - profile.hStart) * (x + span / 2)) / span;
  return profile.h;
};
const overlap = (a, b) =>
  Math.min(a.cx + a.w / 2, b.cx + b.w / 2) - Math.max(a.cx - a.w / 2, b.cx - b.w / 2) > 0.01 &&
  Math.min(a.y0 + a.h, b.y0 + b.h) - Math.max(a.y0, b.y0) > 0.01;

describe('layout geometry', () => {
  test('openings fit inside their walls and never overlap (all combinations)', () => {
    let combos = 0;
    for (const p of allParams()) {
      combos++;
      const L = computeLayout(p);
      Object.values(L.walls).forEach((w) => {
        w.openings.forEach((o, i) => {
          expect(o.cx - o.w / 2).toBeGreaterThanOrEqual(-w.span / 2 + 0.15);
          expect(o.cx + o.w / 2).toBeLessThanOrEqual(w.span / 2 - 0.15);
          expect(o.y0).toBeGreaterThanOrEqual(0);
          const top = Math.min(wallTopAt(w.profile, w.span, o.cx - o.w / 2), wallTopAt(w.profile, w.span, o.cx + o.w / 2));
          expect(o.y0 + o.h).toBeLessThanOrEqual(top - 0.3);
          w.openings.slice(i + 1).forEach((q) => expect(overlap(o, q)).toBe(false));
        });
      });
      expect(L.walls.front.openings.filter((o) => o.kind === 'door')).toHaveLength(1);
    }
    expect(combos).toBeGreaterThan(1500);
  });

  test('no windows on the side wall the garage is attached to', () => {
    const L = computeLayout({ ...DEFAULT_PARAMS, garage: 'left' });
    expect(L.walls.left.openings).toHaveLength(0);
    expect(L.walls.right.openings.length).toBeGreaterThan(0);
  });

  test('porch, garage and chimney sit where they should', () => {
    for (const p of allParams()) {
      const L = computeLayout(p);
      const { porch, garage, chimney, W, D } = L;
      // porch stays within the facade and the door opens onto it
      expect(porch.cx - porch.w / 2).toBeGreaterThanOrEqual(-W / 2 - 1e-6);
      expect(porch.cx + porch.w / 2).toBeLessThanOrEqual(W / 2 + 1e-6);
      expect(Math.abs(L.door.cx - porch.cx)).toBeLessThan(porch.w / 2);
      if (porch.roof) {
        porch.columns.forEach((c) => expect(c.y1 - c.y0).toBeGreaterThan(1.6));
        expect(porch.roof.yFront).toBeGreaterThan(2.3);
      }
      if (garage.enabled) {
        const inner = garage.side * (W / 2);
        expect(Math.abs(garage.cx) - garage.w / 2).toBeCloseTo(Math.abs(inner), 6);   // flush with the house wall
        expect(garage.door.w).toBeLessThan(garage.w);
        expect(garage.door.h).toBeLessThan(garage.h);
        expect(garage.frontZ).toBeLessThanOrEqual(D / 2 + 1e-6);
        const gr = garage.roof;
        if (gr.type === 'shed') {                                                   // roof never dips below the wall tops
          expect(Math.min(gr.yFront, gr.yBack)).toBeGreaterThan(garage.h);
          expect(gr.yBack).toBeGreaterThan(gr.yFront);                              // and drains towards the front
        }
        expect(L.driveway.z1).toBeGreaterThan(L.driveway.z0);
      }
      if (p.roofType === 'flat') expect(chimney.enabled).toBe(false);
      else {
        expect(chimney.enabled).toBe(true);
        const corners = [-1, 1].flatMap((a) => [-1, 1].map((b) =>
          roofHeightAt(L, chimney.x + (a * chimney.size) / 2, chimney.z + (b * chimney.size) / 2)));
        expect(chimney.y1).toBeGreaterThan(Math.max(...corners));                       // pokes out above the roof
        expect(chimney.y0).toBeLessThan(Math.min(...corners));                          // and its base is buried in it
        expect(Math.abs(chimney.x)).toBeLessThan(W / 2); expect(Math.abs(chimney.z)).toBeLessThan(D / 2);
      }
    }
  });

  test('every roof plane is flat and at the requested pitch', () => {
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const p of allParams()) {
      if (p.roofType === 'flat') continue;
      const L = computeLayout(p);
      const faces = roofFaces(L);
      expect(faces.length).toBe({ gable: 2, hip: 4, shed: 1 }[p.roofType]);
      faces.forEach((f) => {
        f.flat().forEach((v) => expect(Number.isFinite(v)).toBe(true));
        let n = [0, 0, 0];
        for (let k = 2; k < f.length && Math.hypot(...n) < 1e-9; k++) n = cross(sub(f[1], f[0]), sub(f[k], f[0]));
        const len = Math.hypot(...n);
        const un = n.map((v) => v / len);
        f.forEach((v) => expect(Math.abs(dot(un, sub(v, f[0])))).toBeLessThan(1e-6));  // planar
        const angle = Math.acos(Math.abs(un[1])) * 180 / Math.PI;
        expect(angle).toBeCloseTo(p.roofPitch, 4);                                      // pitch matches the slider
      });
    }
  });

  test('roof meets the wall tops (no gaps)', () => {
    const L = computeLayout({ ...DEFAULT_PARAMS, roofType: 'gable', overhang: 0 });
    const f = roofFaces(L)[0];
    expect(f[0][1]).toBeCloseTo(L.H, 6);                                // eave sits exactly on the wall top
    expect(f[2][1]).toBeCloseTo(L.H + L.roof.rise, 6);                  // ridge height = gable apex
    expect(roofHeightAt(L, 0, 0)).toBeCloseTo(L.roof.ridgeY, 6);
    const shed = computeLayout({ ...DEFAULT_PARAMS, roofType: 'shed', overhang: 0 });
    expect(shed.walls.back.profile.h).toBeCloseTo(shed.H + shed.roof.rise, 6);          // back wall is the tall one
    expect(roofFaces(shed)[0][2][1]).toBeCloseTo(shed.H + shed.roof.rise, 6);
  });
});

// ── areas & estimate ──────────────────────────────────────────────────

describe('areas and cost estimate', () => {
  test('areas are finite and sensible for every combination', () => {
    for (const p of allParams()) {
      const a = computeAreas(computeLayout(p));
      Object.entries(a).forEach(([k, v]) => { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); });
      expect(a.walls).toBeGreaterThan(30);
      expect(a.roof).toBeGreaterThan(30);
      if (p.garage === 'none') { expect(a.garageDoor).toBe(0); expect(a.driveway).toBe(0); }
    }
  });

  test('bigger house => bigger walls and roof; more floors => more wall', () => {
    const small = computeAreas(computeLayout({ ...DEFAULT_PARAMS, width: 8, depth: 7, floors: 1 }));
    const big = computeAreas(computeLayout({ ...DEFAULT_PARAMS, width: 18, depth: 12, floors: 3 }));
    expect(big.walls).toBeGreaterThan(small.walls * 2);
    expect(big.roof).toBeGreaterThan(small.roof);
  });

  test('estimate = sum of area x price and follows the material choice', () => {
    const L = computeLayout(DEFAULT_PARAMS); const areas = computeAreas(L);
    const cheap = estimateCost(areas, { ...buildMaterials(), roof: { material: 'shingle_asphalt', tint: '' } });
    const pricey = estimateCost(areas, { ...buildMaterials(), roof: { material: 'slate', tint: '' } });
    expect(pricey.total).toBeGreaterThan(cheap.total);
    expect(cheap.total).toBeCloseTo(cheap.lines.reduce((s, l) => s + l.area * l.unit, 0), 6);
    expect(cheap.lines.find((l) => l.id === 'roof').material).toBe('Asphalt shingles');
  });

  test('applyPreset returns a complete, valid design', () => {
    PRESETS.forEach((p) => {
      const { params, materials } = applyPreset(p.id);
      expect(Object.keys(materials)).toHaveLength(SURFACES.length);
      expect(BASE_H).toBeGreaterThan(0);
      expect(computeLayout(params).walls.front.openings.length).toBeGreaterThan(1);
    });
  });
});


// ── camera + sun ──────────────────────────────────────────────────────

describe('camera presets and sun', () => {
  test('every view is finite and sits outside (or above) the house', () => {
    for (const p of allParams()) {
      VIEW_NAMES.forEach((v) => {
        const c = cameraPreset(v, p);
        [...c.pos, ...c.target].forEach((n) => expect(Number.isFinite(n)).toBe(true));
        if (v === 'top') expect(c.pos[1]).toBeGreaterThan(p.floors * p.floorHeight + 10);          // overhead: well above the roof
        else expect(Math.hypot(c.pos[0], c.pos[2])).toBeGreaterThan(Math.max(p.width, p.depth) / 2); // outside the footprint
      });
    }
  });

  test('the default corner view looks from the garage side so the garage is visible', () => {
    expect(cameraPreset('corner', { ...DEFAULT_PARAMS, garage: 'left' }).pos[0]).toBeLessThan(0);
    expect(cameraPreset('corner', { ...DEFAULT_PARAMS, garage: 'right' }).pos[0]).toBeGreaterThan(0);
    expect(cameraPreset('front', DEFAULT_PARAMS).pos[2]).toBeGreaterThan(0);
    expect(cameraPreset('back', DEFAULT_PARAMS).pos[2]).toBeLessThan(0);
    expect(cameraPreset('top', DEFAULT_PARAMS).pos[1]).toBeGreaterThan(cameraPreset('front', DEFAULT_PARAMS).pos[1]);
  });

  test('the sun is a unit vector above the horizon, highest around midday', () => {
    let best = 0; let bestHour = 0;
    for (let h = 6; h <= 20; h += 0.5) {
      const v = sunVector(h);
      expect(Math.hypot(...v)).toBeCloseTo(1, 6);
      expect(v[1]).toBeGreaterThan(0);
      if (v[1] > best) { best = v[1]; bestHour = h; }
      expect(sunIntensity(h)).toBeGreaterThan(0.6);
    }
    expect(bestHour).toBeGreaterThanOrEqual(12); expect(bestHour).toBeLessThanOrEqual(14);
    expect(sunVector(7)[0]).toBeLessThan(sunVector(19)[0]);                         // moves west -> east across the day
  });

  test('formatHour', () => {
    expect(formatHour(14)).toBe('14:00'); expect(formatHour(9.5)).toBe('09:30');
  });
});
