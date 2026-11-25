import { computeRoomLayout } from './layout';
import { getMaterial, activeSurfaces, UNIT_LABEL, MATERIALS } from './catalog';
import { getFurniture, FURNITURE } from './furniture';

/**
 * Quantities and indicative cost of a room and of the whole home.
 * Every price can be overridden by the user (`overrides` = {catalogueId: unitPrice}).
 */

export const unitPrice = (def, overrides = {}) => {
  const o = overrides[def.id];
  return typeof o === 'number' && Number.isFinite(o) && o >= 0 ? o : def.price;
};

/** quantity of each surface in its pricing unit (m², m or pieces) */
export function computeQuantities(layout) {
  const { W, L, H, walls } = layout;
  const openingArea = (w) => w.openings.reduce((s, o) => s + o.w * o.h, 0);
  const wallArea = (w) => Math.max(0, w.span * H - openingArea(w));
  return {
    floor: W * L,
    ceiling: W * L,
    walls: ['front', 'left', 'right'].reduce((s, id) => s + wallArea(walls[id]), 0),
    accentWall: wallArea(walls.back),
    skirting: layout.skirting.reduce((s, k) => s + (k.x1 - k.x0), 0),
    door: layout.doorCount,
    windows: layout.windowCount,
    backsplash: layout.tiles.reduce((s, t) => s + (t.x1 - t.x0) * (t.y1 - t.y0), 0),
  };
}

export function estimateRoom(room, overrides = {}) {
  const layout = computeRoomLayout(room.params, room.type, room.links);
  const q = computeQuantities(layout);
  const surfaces = activeSurfaces(room.type).map((s) => {
    const def = getMaterial(room.materials[s.id] && room.materials[s.id].material);
    const qty = q[s.id] || 0;
    const unit = def ? unitPrice(def, overrides) : 0;
    return {
      id: s.id, label: s.label, material: def ? def.name : '—', materialId: def ? def.id : null,
      qty, unit: def ? def.unit : 'm2', unitLabel: UNIT_LABEL[def ? def.unit : 'm2'], unitPrice: unit, cost: qty * unit,
    };
  }).filter((l) => l.qty > 0.001);

  const groups = new Map();
  room.furniture.forEach((p) => {
    const def = getFurniture(p.item);
    if (!def) return;
    const g = groups.get(def.id) || { id: def.id, name: def.name, category: def.category, qty: 0, unitPrice: unitPrice(def, overrides) };
    g.qty += 1;
    groups.set(def.id, g);
  });
  const furniture = [...groups.values()].map((g) => ({ ...g, cost: g.qty * g.unitPrice }));

  const materialsTotal = surfaces.reduce((s, l) => s + l.cost, 0);
  const furnitureTotal = furniture.reduce((s, l) => s + l.cost, 0);
  return {
    surfaces, furniture, materialsTotal, furnitureTotal, total: materialsTotal + furnitureTotal,
    area: layout.W * layout.L, pieces: room.furniture.length,
  };
}

export function estimateHome(rooms, overrides = {}) {
  const perRoom = rooms.map((r) => ({ id: r.id, name: r.name, type: r.type, ...estimateRoom(r, overrides) }));
  const sum = (k) => perRoom.reduce((s, r) => s + r[k], 0);
  return {
    rooms: perRoom,
    materialsTotal: sum('materialsTotal'), furnitureTotal: sum('furnitureTotal'), total: sum('total'),
    area: sum('area'), pieces: sum('pieces'),
  };
}

/** the full price list (materials + furniture) with the user's own prices applied */
export function priceList(overrides = {}) {
  return [
    ...MATERIALS.map((d) => ({ id: d.id, kind: 'material', name: d.name, group: d.group, unitLabel: UNIT_LABEL[d.unit], listPrice: d.price, price: unitPrice(d, overrides), custom: d.id in overrides })),
    ...FURNITURE.map((d) => ({ id: d.id, kind: 'furniture', name: d.name, group: d.category, unitLabel: 'pc', listPrice: d.price, price: unitPrice(d, overrides), custom: d.id in overrides })),
  ];
}

/** rows for a CSV quote of the whole home */
export function quoteCsv(rooms, overrides = {}) {
  const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const rows = [['Room', 'Type', 'Item', 'Material / product', 'Quantity', 'Unit', 'Unit price (USD)', 'Cost (USD)']];
  const est = estimateHome(rooms, overrides);
  est.rooms.forEach((r) => {
    r.surfaces.forEach((l) => rows.push([r.name, 'Finish', l.label, l.material, l.qty.toFixed(2), l.unitLabel, l.unitPrice.toFixed(2), l.cost.toFixed(2)]));
    r.furniture.forEach((l) => rows.push([r.name, 'Furniture', l.name, l.name, l.qty, 'pc', l.unitPrice.toFixed(2), l.cost.toFixed(2)]));
  });
  rows.push(['', '', '', '', '', '', 'Total', est.total.toFixed(2)]);
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

