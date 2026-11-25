/**
 * AI → 3D design. The backend (POST /room3d/ai-design/) gets the catalogue from here so Claude can only
 * pick items that exist and have a price; the answer is turned into a normal, editable 3D design.
 */
import { MATERIALS as INTERIOR_MATERIALS, buildMaterials, buildParams } from '../interior3d/catalog';
import { FURNITURE, ROOM_FURNITURE } from '../interior3d/furniture';
import { buildRoom, addFurniture } from '../interior3d/rooms';
import { autoArrange, stripLinks } from '../interior3d/plan';
import {
  MATERIALS as EXTERIOR_MATERIALS, buildMaterials as buildExteriorMaterials, buildParams as buildExteriorParams,
} from '../exterior3d/catalog';
import { emptyBoard } from './estimating';

export function catalogPayload(kind) {
  if (kind === 'exterior') {
    return { materials: EXTERIOR_MATERIALS.map((m) => ({ id: m.id, name: m.name, uses: m.uses, unit: 'm2', price: m.price, tintable: !!m.tintable })), furniture: [] };
  }
  return {
    materials: INTERIOR_MATERIALS.map((m) => ({ id: m.id, name: m.name, uses: m.uses, unit: m.unit, price: m.price, tintable: !!m.tintable })),
    furniture: FURNITURE.map((f) => ({ id: f.id, name: f.name, category: f.category, price: f.price, rooms: f.rooms })),
  };
}

const briefOf = (ai, extra = {}) => ({
  source: 'ai', style: ai.style || '', summary: ai.summary || '', palette: ai.palette || [], ...extra,
});

/** AI interior answer → {name, rooms, connections, brief, board} ready to save */
export function interiorFromAI(ai, { idea = '', budget = '' } = {}) {
  const made = [];
  (ai.rooms || []).forEach((r) => {
    const params = buildParams({ width: r.width, length: r.length, height: r.height }, r.type);
    let room = buildRoom(r.type, { name: r.name, furnished: false, rooms: made, params });
    room = { ...room, materials: buildMaterials({ ...room.materials, ...(r.materials || {}) }, room.type) };
    const hints = Object.fromEntries((ROOM_FURNITURE[room.type] || []).filter(([, h]) => typeof h === 'string').map(([id, h]) => [id, h]));
    (r.furniture || []).forEach(({ item, count }) => {
      for (let i = 0; i < (count || 1); i++) room = addFurniture(room, item, hints[item]);
    });
    made.push(room);
  });
  const { rooms, connections } = autoArrange(made);
  // the first room is the way into the home; the others are reached through it
  const withDoors = rooms.map((r, i) => (i === 0 ? r : { ...r, params: { ...r.params, doorWall: 'none' } }));
  return {
    name: (ai.name || 'AI design').slice(0, 200),
    rooms: stripLinks(withDoors), connections,
    brief: briefOf(ai, { idea: idea.slice(0, 2000), budget: budget.slice(0, 2000) }),
    board: { ...emptyBoard(), moodboard: { images: [], notes: '', palette: (ai.palette || []).slice(0, 12) } },
  };
}

/** AI exterior answer → {name, params, materials, brief, board} ready to save */
export function exteriorFromAI(ai, { idea = '', budget = '' } = {}) {
  return {
    name: (ai.name || 'AI exterior').slice(0, 200),
    params: buildExteriorParams(ai.params || {}),
    materials: buildExteriorMaterials(ai.materials || {}),
    brief: briefOf(ai, { idea: idea.slice(0, 2000), budget: budget.slice(0, 2000) }),
    board: { ...emptyBoard(), moodboard: { images: [], notes: '', palette: (ai.palette || []).slice(0, 12) } },
  };
}
