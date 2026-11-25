import {
  emptyBoard, normalizeBoard, interiorLines, exteriorLines, boardLines, applySelections, computeTotals, groupLines,
  estimateCsv, designPalette, DEFAULT_TERMS,
} from './estimating';
import { boardActions } from './boardActions';
import { catalogPayload, interiorFromAI, exteriorFromAI } from './aiTo3d';
import { buildRoom } from '../interior3d/rooms';
import { withLinks, computeLinks } from '../interior3d/plan';
import { buildParams, buildMaterials } from '../exterior3d/catalog';
import { MATERIALS } from '../interior3d/catalog';
import { FURNITURE } from '../interior3d/furniture';

const living = () => ({ ...buildRoom('living'), id: 'r1', name: 'Living' });

describe('estimate lines', () => {
  test('interior lines: one per finish and per furniture item, priced like the room estimate', () => {
    const lines = interiorLines(withLinks([living()], []));
    const floor = lines.find((l) => l.key === 'mat:r1:floor');
    expect(floor).toMatchObject({ category: 'Finishes', group: 'Living', detail: 'Oak planks', unitPrice: 65, unit: 'm2', catalogId: 'oak_plank' });
    expect(floor.cost).toBeCloseTo(floor.qty * 65);
    expect(floor.swatch.def.id).toBe('oak_plank');
    const sofa = lines.find((l) => l.key === 'fur:r1:sofa_3');
    expect(sofa).toMatchObject({ category: 'Furniture', qty: 1, unitPrice: 1450, cost: 1450 });
    expect(interiorLines(withLinks([living()], []), { oak_plank: 40 }).find((l) => l.key === 'mat:r1:floor').unitPrice).toBe(40);
  });

  test('exterior lines use areas and the board prices', () => {
    const lines = exteriorLines(buildParams({}), buildMaterials({}), { board_batten: 50 });
    const walls = lines.find((l) => l.key === 'ext:walls');
    expect(walls).toMatchObject({ group: 'Exterior', unitPrice: 50, catalogId: 'board_batten' });
    expect(walls.qty).toBeGreaterThan(50);
  });

  test('custom items and labour from the board', () => {
    const board = { ...emptyBoard(), custom_items: [{ id: 'c1', room: 'r1', name: 'Shelving', category: 'Joinery', vendor: 'Joiner', qty: 2, unit: 'pc', unit_price: 850, url: 'https://x.y' }, { id: 'c2', name: 'Skip hire', qty: 1, unit_price: 300 }] };
    board.estimate.labour = [{ id: 'l1', name: 'Decorator', qty: 24, unit: 'hr', rate: 45 }];
    const lines = boardLines(board, { r1: 'Living' });
    expect(lines.map((l) => [l.key, l.group, l.cost])).toEqual([['custom:c1', 'Living', 1700], ['custom:c2', 'General', 300], ['lab:l1', 'Labour & installation', 1080]]);
    expect(lines[0]).toMatchObject({ category: 'Joinery', detail: 'Joiner', customId: 'c1', url: 'https://x.y' });
  });

  test('selections: left-out and declined lines do not count; totals add markup, contingency, discount and tax', () => {
    const base = [
      { key: 'a', groupId: 'g', group: 'G', category: 'Finishes', cost: 1000 },
      { key: 'b', groupId: 'g', group: 'G', category: 'Furniture', cost: 500 },
      { key: 'c', groupId: 'h', group: 'H', category: 'Furniture', cost: 200 },
      { key: 'd', groupId: 'h', group: 'H', category: 'Custom', cost: 300 },
    ];
    const lines = applySelections(base, { b: { include: false }, c: { status: 'declined', include: true }, d: { status: 'approved', note: 'ok' } });
    expect(lines.map((l) => [l.key, l.include, l.status])).toEqual([['a', true, 'proposed'], ['b', false, 'proposed'], ['c', false, 'declined'], ['d', true, 'approved']]);
    const t = computeTotals(lines, { markup_pct: 10, contingency_pct: 5, discount: 65, tax_pct: 20 });
    expect(t).toMatchObject({ count: 2, excluded: 2, subtotal: 1300, markup: 130, contingency: 65, discount: 65, approved: 300 });
    expect(t.tax).toBe(286);                       // (1300 + 130 + 65 - 65) × 20 %
    expect(t.total).toBe(1716);
    expect(t.byGroup).toEqual({ g: 1000, h: 300 });
    expect(computeTotals(lines, { discount: 99999 }).total).toBe(0);    // a discount never makes the total negative
  });

  test('groups put General and Labour last; CSV lists included lines and totals', () => {
    const lines = applySelections([
      { key: 'l', groupId: 'labour', group: 'Labour', category: 'Labour', name: 'Fitter', detail: '', qty: 2, unit: 'hr', unitPrice: 40, cost: 80 },
      { key: 'g', groupId: 'general', group: 'General', category: 'Custom', name: 'Skip', detail: '', qty: 1, unit: 'pc', unitPrice: 300, cost: 300 },
      { key: 'r', groupId: 'r1', group: 'Living, "main"', category: 'Finishes', name: 'Floor', detail: 'Oak', qty: 20, unit: 'm2', unitPrice: 65, cost: 1300 },
    ], {});
    expect(groupLines(lines).map((g) => g.id)).toEqual(['r1', 'general', 'labour']);
    const csv = estimateCsv(lines, computeTotals(lines, {})).split('\n');
    expect(csv[1]).toBe('"Living, ""main""",Finishes,Floor,Oak,20.00,m²,65.00,1300.00,proposed,');
    expect(csv[csv.length - 1]).toContain('Total,1680.00');
  });

  test('boards from older saves are completed with defaults', () => {
    const b = normalizeBoard({ estimate: { markup_pct: 12, client: { name: 'Ana' } }, moodboard: { notes: 'x' } });
    expect(b.estimate).toMatchObject({ markup_pct: 12, contingency_pct: 10, terms: DEFAULT_TERMS, labour: [] });
    expect(b.estimate.client).toEqual({ name: 'Ana', email: '', phone: '', address: '' });
    expect(b.moodboard).toEqual({ images: [], notes: 'x', palette: [] });
    expect(normalizeBoard(null)).toEqual(emptyBoard());
  });

  test('palette: brief colours first, then the colours used', () => {
    const lines = interiorLines(withLinks([living()], []));
    const p = designPalette(lines, ['#AABBCC', 'bad']);
    expect(p[0]).toBe('#aabbcc');
    expect(p.length).toBeGreaterThan(3);
    expect(new Set(p).size).toBe(p.length);
  });
});

describe('board actions', () => {
  const run = (initial, fn) => {
    let board = initial; let dirty = false; const prices = {};
    const a = boardActions((f) => { board = f(board); }, (v) => { dirty = v; }, (id, v) => { prices[id] = v; });
    fn(a);
    return { board, dirty, prices };
  };
  test('selection, custom item, labour and catalogue prices each go to their place', () => {
    const start = { ...emptyBoard(), custom_items: [{ id: 'c1', name: 'x', qty: 1, unit_price: 5 }] };
    start.estimate.labour = [{ id: 'l1', name: 'y', qty: 1, rate: 10 }];
    const { board, dirty, prices } = run(start, (a) => {
      a.setSelection('k', { status: 'approved' });
      a.setSelection('k', { note: 'n' });
      a.setLinePrice({ customId: 'c1' }, 99);
      a.setLinePrice({ labourId: 'l1' }, 55);
      a.setLinePrice({ catalogId: 'oak_plank' }, 40);
      a.addCustom({ id: 'c2', name: 'z' });
      a.removeCustom('c1');
    });
    expect(dirty).toBe(true);
    expect(board.selections.k).toEqual({ status: 'approved', include: true, note: 'n' });
    expect(board.custom_items.map((c) => c.id)).toEqual(['c2']);
    expect(board.estimate.labour[0].rate).toBe(55);
    expect(prices).toEqual({ oak_plank: 40 });
    const ext = boardActions((f) => { ext.board = f(ext.board || emptyBoard()); }, () => {});
    ext.setLinePrice({ catalogId: 'brick_red' }, 77);
    expect(ext.board.prices).toEqual({ brick_red: 77 });
  });
});

describe('AI → 3D', () => {
  test('the catalogue sent to the AI covers every material and piece of furniture', () => {
    const c = catalogPayload('interior');
    expect(c.materials).toHaveLength(MATERIALS.length);
    expect(c.furniture).toHaveLength(FURNITURE.length);
    expect(c.materials[0]).toEqual(expect.objectContaining({ id: expect.any(String), uses: expect.any(Array), unit: expect.any(String), price: expect.any(Number) }));
    expect(catalogPayload('exterior').furniture).toEqual([]);
  });

  test('an AI interior becomes connected, furnished rooms on a floor plan', () => {
    const d = interiorFromAI({
      name: 'Calm flat', style: 'Japandi', summary: 'Warm and calm.', palette: ['#efe6d8'],
      rooms: [
        { name: 'Living', type: 'living', width: 5, length: 4, height: 2.7, materials: { floor: { material: 'oak_plank', tint: '' }, walls: { material: 'limewash', tint: '#e6dccb' } }, furniture: [{ item: 'sofa_3', count: 1 }, { item: 'dining_chair', count: 4 }] },
        { name: 'Bedroom', type: 'bedroom', width: 4, length: 4, height: 2.6, materials: {}, furniture: [{ item: 'bed_double', count: 1 }] },
        { name: 'Bath', type: 'bathroom', width: 2.5, length: 2.4, height: 2.5, materials: {}, furniture: [{ item: 'bathtub', count: 1 }] },
      ],
    }, { idea: 'calm', budget: '$20k' });
    expect(d.name).toBe('Calm flat');
    expect(d.rooms.map((r) => r.type)).toEqual(['living', 'bedroom', 'bathroom']);
    expect(d.rooms[0].materials.walls).toEqual({ material: 'limewash', tint: '#e6dccb' });
    expect(d.rooms[0].furniture.filter((p) => p.item === 'dining_chair')).toHaveLength(4);
    expect(d.rooms[1].furniture.map((p) => p.item)).toEqual(['bed_double']);
    expect(d.connections).toHaveLength(2);
    expect(computeLinks(d.rooms, d.connections).broken).toEqual([]);
    expect(d.rooms[0].params.doorWall).not.toBe('none');
    expect(d.rooms[1].params.doorWall).toBe('none');
    expect(d.rooms.every((r) => r.links === undefined)).toBe(true);
    expect(d.brief).toMatchObject({ source: 'ai', style: 'Japandi', summary: 'Warm and calm.', idea: 'calm', budget: '$20k' });
    expect(d.board.moodboard.palette).toEqual(['#efe6d8']);
  });

  test('an AI exterior becomes a full house with valid materials', () => {
    const d = exteriorFromAI({ name: 'Farm', params: { width: 14, roofType: 'hip' }, materials: { walls: { material: 'brick_red', tint: '' } } });
    expect(d.params).toMatchObject({ width: 14, roofType: 'hip', floors: 2 });
    expect(d.materials.walls.material).toBe('brick_red');
    expect(d.materials.roof.material).toBeTruthy();
    expect(d.brief.source).toBe('ai');
  });
});
