/**
 * Selections, estimate and proposal maths shared by the interior and exterior designers (Houzz Pro style).
 *
 * A design produces LINES — one per finish, per furniture item, per custom item and per labour task:
 *   { key, groupId, group, category, name, detail, qty, unit, unitPrice, cost, catalogId?, customId?, labourId?, swatch? }
 * The board (saved with the design) adds a selection state per line — status, include, note — and the
 * estimate settings (markup, contingency, tax, discount). Pure functions so they can be unit-tested.
 */
import { estimateRoom } from '../interior3d/estimate';
import { getMaterial as getInteriorMaterial, UNIT_LABEL } from '../interior3d/catalog';
import { getFurniture } from '../interior3d/furniture';
import { computeLayout } from '../exterior3d/layout';
import { computeAreas } from '../exterior3d/areas';
import { wasteFactor, toSquares, accessoryQuantities } from '../exterior3d/takeoff';
import { getMaterial as getExteriorMaterial, SURFACES as EXTERIOR_SURFACES } from '../exterior3d/catalog';

export const STATUSES = [
  { id: 'proposed', label: 'Proposed', color: '#6b6478', bg: '#f2f0f5' },
  { id: 'approved', label: 'Approved', color: '#067647', bg: '#ecfdf3' },
  { id: 'declined', label: 'Declined', color: '#b42318', bg: '#fef3f2' },
  { id: 'ordered', label: 'Ordered', color: '#175cd3', bg: '#eff8ff' },
  { id: 'installed', label: 'Installed', color: '#5925dc', bg: '#f4f3ff' },
];
export const statusInfo = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0];

export const CUSTOM_UNITS = ['pc', 'm2', 'm', 'set', 'item'];
export const LABOUR_UNITS = ['hr', 'day', 'item', 'm2', 'm'];
export const unitLabel = (u) => UNIT_LABEL[u] || u;

export const DEFAULT_TERMS = [
  'Prices are estimates for supply and installation of the selected finishes and the listed furniture.',
  'A 50% deposit confirms the order; the balance is due on completion.',
  'Changes after approval are quoted separately. Lead times depend on the suppliers.',
].join('\n');

export function emptyBoard() {
  return {
    selections: {},
    custom_items: [],
    prices: {},
    moodboard: { images: [], notes: '', palette: [] },
    estimate: {
      budget: 0, markup_pct: 0, contingency_pct: 10, tax_pct: 0, discount: 0, valid_days: 30, terms: DEFAULT_TERMS,
      labour: [], client: { name: '', email: '', phone: '', address: '' },
    },
  };
}

/** saved board (possibly partial or from an older version) merged over the defaults */
export function normalizeBoard(raw) {
  const b = emptyBoard();
  const r = raw && typeof raw === 'object' ? raw : {};
  const est = r.estimate && typeof r.estimate === 'object' ? r.estimate : {};
  return {
    selections: r.selections && typeof r.selections === 'object' ? r.selections : {},
    custom_items: Array.isArray(r.custom_items) ? r.custom_items : [],
    prices: r.prices && typeof r.prices === 'object' ? r.prices : {},
    moodboard: { ...b.moodboard, ...(r.moodboard || {}) },
    estimate: { ...b.estimate, ...est, client: { ...b.estimate.client, ...(est.client || {}) }, labour: Array.isArray(est.labour) ? est.labour : [] },
  };
}

const priceOf = (def, overrides) => {
  const o = overrides && overrides[def.id];
  return typeof o === 'number' && Number.isFinite(o) && o >= 0 ? o : def.price;
};

// ── lines from a design ───────────────────────────────────────────────

/** rooms must carry their links (plan.withLinks) so doorways between rooms are counted */
export function interiorLines(rooms, overrides = {}) {
  const lines = [];
  rooms.forEach((room) => {
    const est = estimateRoom(room, overrides);
    est.surfaces.forEach((l) => {
      const spec = room.materials[l.id] || {};
      lines.push({
        key: `mat:${room.id}:${l.id}`, groupId: room.id, group: room.name, category: 'Finishes',
        name: l.label, detail: l.material, qty: l.qty, unit: l.unit, unitPrice: l.unitPrice, cost: l.cost,
        catalogId: l.materialId, swatch: { def: getInteriorMaterial(l.materialId), tint: spec.tint || '' },
      });
    });
    est.furniture.forEach((l) => {
      const def = getFurniture(l.id);
      const tint = (room.furniture.find((p) => p.item === l.id && p.tint) || {}).tint || '';
      lines.push({
        key: `fur:${room.id}:${l.id}`, groupId: room.id, group: room.name, category: 'Furniture',
        name: l.name, detail: def ? def.category : '', qty: l.qty, unit: 'pc', unitPrice: l.unitPrice, cost: l.cost,
        catalogId: l.id, swatch: { color: tint || (def && def.color) || '#cccccc' },
      });
    });
  });
  return lines;
}

/**
 * Exterior lines in trade terms: each surface is priced on its ORDER quantity (area + waste for that
 * material), roofing and siding also show squares, and the roof adds gutters, downspouts, ridge cap,
 * drip edge, underlayment and house wrap measured from the model.
 */
export function exteriorLines(params, materials, prices = {}) {
  const L = computeLayout(params);
  const areas = computeAreas(L);
  const finishes = EXTERIOR_SURFACES.map((s) => {
    const spec = materials[s.id] || {};
    const def = getExteriorMaterial(spec.material);
    const area = areas[s.id] || 0;
    if (!def || area <= 0.01) return null;
    const waste = wasteFactor(s.id, def, L.roof.type);
    const qty = Math.round(area * (1 + waste) * 100) / 100;
    const unitPrice = priceOf(def, prices);
    const squares = s.id === 'roof' || s.id === 'walls' ? ` · ${toSquares(qty).toFixed(1)} squares` : '';
    return {
      key: `ext:${s.id}`, groupId: 'exterior', group: 'Exterior', category: 'Finishes',
      name: s.label, detail: `${def.name} — ${area.toFixed(1)} m² measured${waste ? ` + ${Math.round(waste * 100)}% waste` : ''}${squares}`,
      qty, unit: 'm2', unitPrice, cost: qty * unitPrice, area, waste,
      catalogId: def.id, swatch: { def, tint: spec.tint || '' },
    };
  }).filter(Boolean);
  const accessories = accessoryQuantities(L, areas, materials).map((a) => {
    const unitPrice = priceOf(a, prices);
    return {
      key: `ext:${a.id}`, groupId: 'roof-accessories', group: 'Roof & weatherproofing', category: 'Accessories',
      name: a.name, detail: a.why, qty: a.qty, unit: a.unit, unitPrice, cost: a.qty * unitPrice, catalogId: a.id,
    };
  });
  return [...finishes, ...accessories];
}

/** custom items and labour from the board; groups maps a room id to its name */
export function boardLines(board, groups = {}) {
  const lines = [];
  (board.custom_items || []).forEach((c) => {
    const qty = Number(c.qty) || 0; const unitPrice = Number(c.unit_price) || 0;
    lines.push({
      key: `custom:${c.id}`, groupId: c.room && groups[c.room] ? c.room : 'general', group: (c.room && groups[c.room]) || 'General',
      category: c.category || 'Custom', name: c.name, detail: [c.vendor, c.note].filter(Boolean).join(' · '),
      qty, unit: c.unit || 'pc', unitPrice, cost: qty * unitPrice, customId: c.id, url: c.url || '',
    });
  });
  ((board.estimate && board.estimate.labour) || []).forEach((l) => {
    const qty = Number(l.qty) || 0; const unitPrice = Number(l.rate) || 0;
    lines.push({
      key: `lab:${l.id}`, groupId: 'labour', group: 'Labour & installation', category: 'Labour',
      name: l.name, detail: '', qty, unit: l.unit || 'hr', unitPrice, cost: qty * unitPrice, labourId: l.id,
    });
  });
  return lines;
}

/** attach each line's selection state (status, include, note) */
export function applySelections(lines, selections = {}) {
  return lines.map((l) => {
    const s = selections[l.key] || {};
    const status = s.status || 'proposed';
    return { ...l, status, include: s.include !== false && status !== 'declined', note: s.note || '' };
  });
}

const round2 = (v) => Math.round(v * 100) / 100;

/** totals of the included lines with markup, contingency, discount and tax */
export function computeTotals(lines, settings = {}) {
  const inc = lines.filter((l) => l.include);
  const subtotal = inc.reduce((s, l) => s + l.cost, 0);
  const byCategory = {}; const byGroup = {};
  inc.forEach((l) => {
    byCategory[l.category] = (byCategory[l.category] || 0) + l.cost;
    byGroup[l.groupId] = (byGroup[l.groupId] || 0) + l.cost;
  });
  const markup = subtotal * (Number(settings.markup_pct) || 0) / 100;
  const contingency = subtotal * (Number(settings.contingency_pct) || 0) / 100;
  const discount = Math.min(Number(settings.discount) || 0, subtotal + markup + contingency);
  const taxable = subtotal + markup + contingency - discount;
  const tax = taxable * (Number(settings.tax_pct) || 0) / 100;
  return {
    count: inc.length, excluded: lines.length - inc.length,
    subtotal: round2(subtotal), markup: round2(markup), contingency: round2(contingency), discount: round2(discount),
    tax: round2(tax), total: round2(taxable + tax), byCategory, byGroup,
    approved: round2(inc.filter((l) => l.status === 'approved' || l.status === 'ordered' || l.status === 'installed').reduce((s, l) => s + l.cost, 0)),
  };
}

/** where the estimate stands against the client's budget (0 = no budget set) */
export function budgetStatus(total, budget) {
  const b = Number(budget) || 0;
  if (b <= 0) return null;
  return { budget: b, used: total / b, left: round2(b - total), over: total > b };
}

/** ordered groups for display: [{id, name, lines}] */
export function groupLines(lines) {
  const out = [];
  lines.forEach((l) => {
    let g = out.find((x) => x.id === l.groupId);
    if (!g) { g = { id: l.groupId, name: l.group, lines: [] }; out.push(g); }
    g.lines.push(l);
  });
  const rank = (id) => (id === 'general' ? 1 : id === 'labour' ? 2 : 0);
  return out.sort((a, b) => rank(a.id) - rank(b.id));
}

/** CSV of the estimate (included lines in proposal order + totals) */
export function estimateCsv(lines, totals) {
  const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const rows = [['Area', 'Category', 'Item', 'Detail', 'Quantity', 'Unit', 'Unit price', 'Cost', 'Status', 'Note']];
  groupLines(lines.filter((l) => l.include)).flatMap((g) => g.lines).forEach((l) => rows.push([l.group, l.category, l.name, l.detail, (+l.qty).toFixed(2), unitLabel(l.unit), l.unitPrice.toFixed(2), l.cost.toFixed(2), l.status, l.note]));
  [['Subtotal', totals.subtotal], ['Markup', totals.markup], ['Contingency', totals.contingency], ['Discount', -totals.discount], ['Tax', totals.tax], ['Total', totals.total]]
    .forEach(([k, v]) => rows.push(['', '', '', '', '', '', k, Number(v).toFixed(2), '', '']));
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

/** palette for the mood board: brief/AI palette first, then colours used in the design */
export function designPalette(lines, extra = []) {
  const seen = new Set();
  const out = [];
  const add = (hex) => { const h = (hex || '').toLowerCase(); if (/^#[0-9a-f]{6}$/.test(h) && !seen.has(h)) { seen.add(h); out.push(h); } };
  extra.forEach(add);
  lines.forEach((l) => { if (l.swatch) add(l.swatch.tint || (l.swatch.def && l.swatch.def.base) || l.swatch.color); });
  return out.slice(0, 12);
}
