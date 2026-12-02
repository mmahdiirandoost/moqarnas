import React, { useMemo, useRef, useState } from 'react';
import { Link2, LayoutGrid, Trash2, X, DoorOpen } from 'lucide-react';
import { computeRoomLayout, WALL_T, DOOR } from './layout';
import { rectOf, homeBounds, sharedWall, doorAlong, GAP } from './plan';
import { roomTypeInfo } from './catalog';
import { getFurniture } from './furniture';

/**
 * 2D floor plan of the whole home (SVG, 1 unit = 1 metre). Drag a room to move it — it snaps wall-to-wall
 * to its neighbours; drag the corner handle to resize it; "Connect rooms" then click two rooms that share
 * a wall to put a door between them. Click a door to slide it, turn it into an open doorway or remove it.
 * Furniture is drawn to scale (front edge thicker) and can be dragged here as well; the selected room
 * gets dimension lines.
 */

const TYPE_FILL = {
  living: '#f3ecff', bedroom: '#eaf2ff', kitchen: '#fff4e5', bathroom: '#e6f7f7', dining: '#fdeef3',
  office: '#eef6ea', kids: '#fff0ea', hallway: '#f2f2f0', utility: '#f1efe9',
};

/** a wall-local x on one of a room's walls → plan point on that wall's inner face */
function wallPoint(room, wall, cx) {
  const R = rectOf(room); const mx = (R.x0 + R.x1) / 2; const mz = (R.z0 + R.z1) / 2;
  switch (wall) {
    case 'back': return [mx + cx, R.z0];
    case 'front': return [mx - cx, R.z1];
    case 'left': return [R.x0, mz - cx];
    default: return [R.x1, mz + cx];
  }
}
const OUT = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };

/** dimension line with end ticks and the length written on it */
function Dimension({ x1, y1, x2, y2, label, vertical }) {
  const t = 0.12; const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2;
  return (
    <g pointerEvents="none" stroke="#087786" strokeWidth={0.02}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      {vertical
        ? <><line x1={x1 - t} y1={y1} x2={x1 + t} y2={y1} /><line x1={x2 - t} y1={y2} x2={x2 + t} y2={y2} /></>
        : <><line x1={x1} y1={y1 - t} x2={x1} y2={y1 + t} /><line x1={x2} y1={y2 - t} x2={x2} y2={y2 + t} /></>}
      <text x={mx} y={my} dy={vertical ? 0 : -0.08} fontSize={0.2} fill="#064d58" stroke="none" textAnchor="middle"
        transform={vertical ? `rotate(-90 ${mx} ${my}) translate(0 -0.08)` : undefined}>{label}</text>
    </g>
  );
}

/** one piece of furniture seen from above; front edge drawn thicker */
function PlanPiece({ room, p, selected, onPointerDown }) {
  const def = getFurniture(p.item);
  if (!def) return null;
  const R = rectOf(room);
  const cx = (R.x0 + R.x1) / 2 + p.x; const cz = (R.z0 + R.z1) / 2 + p.z;
  const [w, d] = def.size;
  const raised = def.mount !== 'floor';
  return (
    <g transform={`translate(${cx} ${cz}) rotate(${-p.rot})`} onPointerDown={onPointerDown} style={{ cursor: 'move' }} data-testid={`plan-item-${p.uid}`}>
      <title>{def.name}</title>
      <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={def.model === 'roundTable' || def.model === 'stool' ? Math.min(w, d) / 2 : 0.03}
        fill={def.flat ? 'rgba(201,184,160,0.35)' : (p.tint || def.color)} fillOpacity={def.flat ? 1 : 0.85}
        stroke={selected ? '#087786' : '#344950'} strokeWidth={selected ? 0.05 : 0.015} strokeDasharray={raised ? '0.06 0.04' : undefined} />
      {!def.flat && <line x1={-w / 2} y1={d / 2} x2={w / 2} y2={d / 2} stroke="#344950" strokeWidth={0.04} pointerEvents="none" />}
    </g>
  );
}

function Opening({ room, wall, o, selected, onClick }) {
  const [px, pz] = wallPoint(room, wall, o.cx);
  const [nx, nz] = OUT[wall];
  const horiz = wall === 'back' || wall === 'front';
  const half = o.w / 2;
  const a = horiz ? [px - half, pz] : [px, pz - half];
  const b = horiz ? [px + half, pz] : [px, pz + half];
  const mid = [px + (nx * WALL_T) / 2, pz + (nz * WALL_T) / 2];
  if (o.kind === 'window') {
    return (
      <g pointerEvents="none">
        <rect x={horiz ? a[0] : mid[0] - WALL_T / 2} y={horiz ? mid[1] - WALL_T / 2 : a[1]} width={horiz ? o.w : WALL_T} height={horiz ? WALL_T : o.w} fill="#ffffff" />
        <line x1={horiz ? a[0] : mid[0]} y1={horiz ? mid[1] : a[1]} x2={horiz ? b[0] : mid[0]} y2={horiz ? mid[1] : b[1]} stroke="#4b83c4" strokeWidth={0.04} />
      </g>
    );
  }
  // door: clear the wall, draw the leaf and its swing into the room (doorways without a leaf only show the gap)
  const swing = o.leaf !== false;
  const hinge = a;
  const open = [hinge[0] - nx * o.w, hinge[1] - nz * o.w];
  return (
    <g onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default' }} data-testid={o.link ? `plan-door-${o.link}` : undefined}>
      <rect x={horiz ? a[0] : mid[0] - WALL_T / 2 - 0.01} y={horiz ? mid[1] - WALL_T / 2 - 0.01 : a[1]} width={horiz ? o.w : WALL_T + 0.02} height={horiz ? WALL_T + 0.02 : o.w} fill={selected ? '#e1f1f0' : '#ffffff'} />
      {swing && (
        <>
          <line x1={hinge[0]} y1={hinge[1]} x2={open[0]} y2={open[1]} stroke={selected ? '#087786' : '#52676a'} strokeWidth={0.035} />
          <path d={`M ${open[0]} ${open[1]} A ${o.w} ${o.w} 0 0 ${(horiz ? nz : -nx) > 0 ? 0 : 1} ${b[0]} ${b[1]}`} fill="none" stroke={selected ? '#087786' : '#a49cb3'} strokeWidth={0.02} strokeDasharray="0.06 0.05" />
        </>
      )}
      {/* a wider invisible target so the door is easy to click */}
      <rect x={Math.min(a[0], b[0]) - 0.15} y={Math.min(a[1], b[1]) - 0.15} width={Math.abs(b[0] - a[0]) + 0.3} height={Math.abs(b[1] - a[1]) + 0.3} fill="transparent" />
    </g>
  );
}

export default function FloorPlanEditor({
  rooms, connections, broken = [], activeId, onActivate, onMoveRoom, onMoveEnd, onResizeRoom,
  onConnect, onUpdateConnection, onRemoveConnection, onAutoArrange, selectedUid, onSelectItem, onMoveItem,
}) {
  const svg = useRef(null);
  const drag = useRef(null);
  const [connectFrom, setConnectFrom] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [selConn, setSelConn] = useState(null);

  const bounds = useMemo(() => homeBounds(rooms), [rooms]);
  const pad = 1.4;
  const vb = [bounds.x0 - pad, bounds.z0 - pad, bounds.w + 2 * pad, bounds.d + 2 * pad];
  const layouts = useMemo(() => Object.fromEntries(rooms.map((r) => [r.id, computeRoomLayout(r.params, r.type, r.links)])), [rooms]);

  const toPlan = (e) => {
    const el = svg.current;
    if (!el || !el.getScreenCTM || !el.getScreenCTM()) return null;
    const pt = el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(el.getScreenCTM().inverse());
    return { x: p.x, z: p.y };
  };

  const startDrag = (e, room, mode) => {
    e.stopPropagation();
    if (connecting) return;
    onActivate(room.id);
    const p = toPlan(e);
    if (!p) return;
    const R = rectOf(room);
    drag.current = { id: room.id, mode, dx: R.x0 - p.x, dz: R.z0 - p.z, x0: R.x0, z0: R.z0 };
    if (svg.current && svg.current.setPointerCapture) svg.current.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const p = toPlan(e);
    if (!p) return;
    if (d.mode === 'item') { onMoveItem(d.uid, p.x + d.dx - d.cx, p.z + d.dz - d.cz); return; }
    if (d.mode === 'move') onMoveRoom(d.id, p.x + d.dx, p.z + d.dz);
    else onResizeRoom(d.id, Math.round((p.x - d.x0) * 10) / 10, Math.round((p.z - d.z0) * 10) / 10);
  };
  const endDrag = (e) => {
    if (!drag.current) return;
    drag.current = null;
    if (svg.current && svg.current.releasePointerCapture && e.pointerId !== undefined) {
      try { svg.current.releasePointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    }
    if (onMoveEnd) onMoveEnd();
  };

  const startItemDrag = (e, room, piece) => {
    e.stopPropagation();
    if (connecting || !onMoveItem) return;
    if (onSelectItem) onSelectItem(piece.uid, room.id);
    const p = toPlan(e);
    if (!p) return;
    const R = rectOf(room); const cx = (R.x0 + R.x1) / 2; const cz = (R.z0 + R.z1) / 2;
    drag.current = { mode: 'item', uid: piece.uid, cx, cz, dx: cx + piece.x - p.x, dz: cz + piece.z - p.z };
    if (svg.current && svg.current.setPointerCapture) svg.current.setPointerCapture(e.pointerId);
  };

  const clickRoom = (room) => {
    if (!connecting) { onActivate(room.id); return; }
    if (!connectFrom) { setConnectFrom(room.id); return; }
    if (connectFrom !== room.id) onConnect(connectFrom, room.id);
    setConnectFrom(null); setConnecting(false);
  };

  const conn = connections.find((c) => c.id === selConn);
  const byId = Object.fromEntries(rooms.map((r) => [r.id, r]));
  const btn = (on) => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 11px', fontSize: 12, borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
    border: '1px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'), background: on ? 'var(--color-accent-light)' : '#fff',
    color: on ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)', fontWeight: on ? 600 : 400,
  });

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: '#faf9f7' }} data-testid="floor-plan-editor">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderBottom: '1px solid var(--color-border)', background: '#fff', flexWrap: 'wrap' }}>
        <button type="button" style={btn(connecting)} aria-pressed={connecting} onClick={() => { setConnecting((c) => !c); setConnectFrom(null); setSelConn(null); }}>
          <Link2 size={13} /> {connecting ? (connectFrom ? `Now click the room to connect to ${byId[connectFrom] ? byId[connectFrom].name : ''}` : 'Click the first room') : 'Connect rooms'}
        </button>
        <button type="button" style={btn(false)} onClick={onAutoArrange}><LayoutGrid size={13} /> Auto-arrange</button>
        <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
          Drag rooms — they snap wall to wall. Drag the ◢ corner to resize. Click a door to edit it.
        </span>
        {broken.length > 0 && (
          <span style={{ fontSize: 12, color: '#b42318', background: '#fef3f2', borderRadius: 8, padding: '4px 8px' }}>
            {broken.length} door{broken.length > 1 ? 's' : ''} between rooms that no longer touch — move them back together or remove {broken.length > 1 ? 'them' : 'it'}
            {broken.map((id) => <button key={id} type="button" onClick={() => onRemoveConnection(id)} style={{ marginLeft: 6, border: 'none', background: 'none', color: '#b42318', cursor: 'pointer', textDecoration: 'underline', fontSize: 12 }}>remove</button>)}
          </span>
        )}
      </div>

      {conn && byId[conn.a] && byId[conn.b] && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--color-accent-light)', fontSize: 12, borderBottom: '1px solid var(--color-border)' }}>
          <DoorOpen size={14} color="var(--color-accent-dark)" />
          <strong>{byId[conn.a].name} ↔ {byId[conn.b].name}</strong>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Position
            <input type="range" aria-label="Door position" min={-1} max={1} step={0.05} value={conn.offset} onChange={(e) => onUpdateConnection(conn.id, { offset: parseFloat(e.target.value) })} style={{ accentColor: '#087786' }} />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={conn.kind === 'opening'} onChange={(e) => onUpdateConnection(conn.id, { kind: e.target.checked ? 'opening' : 'door' })} style={{ accentColor: '#087786' }} />
            Open doorway (no door leaf)
          </label>
          <button type="button" style={{ ...btn(false), color: '#b42318' }} onClick={() => { onRemoveConnection(conn.id); setSelConn(null); }}><Trash2 size={13} /> Remove door</button>
          <button type="button" aria-label="Close door editor" onClick={() => setSelConn(null)} style={{ marginLeft: 'auto', border: 'none', background: 'none', cursor: 'pointer' }}><X size={14} /></button>
        </div>
      )}

      <svg
        ref={svg} viewBox={vb.join(' ')} style={{ flex: 1, width: '100%', minHeight: 0, touchAction: 'none', userSelect: 'none' }}
        onPointerMove={onMove} onPointerUp={endDrag} onPointerLeave={endDrag}
        onClick={() => setSelConn(null)}
        role="img" aria-label="Home floor plan"
      >
        <defs>
          <pattern id="plan-grid" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M 1 0 L 0 0 0 1" fill="none" stroke="#ebe7e0" strokeWidth="0.015" />
          </pattern>
        </defs>
        <rect x={vb[0]} y={vb[1]} width={vb[2]} height={vb[3]} fill="url(#plan-grid)" />

        {rooms.map((r) => {
          const R = rectOf(r); const on = r.id === activeId; const pick = connecting && connectFrom === r.id;
          const font = Math.max(0.16, Math.min(0.3, Math.min(r.params.width, r.params.length) / 9));
          return (
            <g key={r.id} data-testid={`plan-room-${r.id}`}>
              {/* walls: a band WALL_T thick outside the room */}
              <rect x={R.x0 - WALL_T / 2} y={R.z0 - WALL_T / 2} width={r.params.width + WALL_T} height={r.params.length + WALL_T} fill="none" stroke="#344950" strokeWidth={WALL_T} pointerEvents="none" />
              <rect
                x={R.x0} y={R.z0} width={r.params.width} height={r.params.length}
                fill={pick ? '#cde1df' : (TYPE_FILL[r.type] || '#f5f5f5')} stroke={on ? '#087786' : 'none'} strokeWidth={0.06}
                style={{ cursor: connecting ? 'crosshair' : 'move' }}
                onPointerDown={(e) => startDrag(e, r, 'move')}
                onClick={(e) => { e.stopPropagation(); clickRoom(r); }}
                aria-label={`Room ${r.name}`}
              />
              {[...r.furniture].sort((a, b) => (getFurniture(b.item) || {}).flat - (getFurniture(a.item) || {}).flat).map((p) => (
                <PlanPiece key={p.uid} room={r} p={p} selected={p.uid === selectedUid} onPointerDown={(e) => startItemDrag(e, r, p)} />
              ))}
              <text x={(R.x0 + R.x1) / 2} y={(R.z0 + R.z1) / 2 - font * 0.4} textAnchor="middle" fontSize={font} fontWeight={600} fill="#1b343b" pointerEvents="none">
                {roomTypeInfo(r.type).emoji} {r.name}
              </text>
              <text x={(R.x0 + R.x1) / 2} y={(R.z0 + R.z1) / 2 + font * 0.9} textAnchor="middle" fontSize={font * 0.75} fill="#52676a" pointerEvents="none">
                {r.params.width.toFixed(1)} × {r.params.length.toFixed(1)} m · {(r.params.width * r.params.length).toFixed(1)} m²
              </text>
              {Object.values(layouts[r.id].walls).flatMap((w) => w.openings.map((o, i) => (
                <Opening
                  key={`${w.id}${i}`} room={r} wall={w.id} o={o} selected={o.link && o.link === selConn}
                  onClick={o.link ? (e) => { e.stopPropagation(); setSelConn(o.link); } : undefined}
                />
              )))}
              {on && (
                <>
                  <Dimension x1={R.x0} y1={R.z0 - WALL_T - 0.4} x2={R.x1} y2={R.z0 - WALL_T - 0.4} label={`${r.params.width.toFixed(2)} m`} />
                  <Dimension x1={R.x0 - WALL_T - 0.4} y1={R.z0} x2={R.x0 - WALL_T - 0.4} y2={R.z1} label={`${r.params.length.toFixed(2)} m`} vertical />
                </>
              )}
              {on && !connecting && (
                <rect
                  x={R.x1 - 0.32} y={R.z1 - 0.32} width={0.32} height={0.32} fill="#087786" style={{ cursor: 'nwse-resize' }}
                  onPointerDown={(e) => startDrag(e, r, 'resize')} aria-label={`Resize ${r.name}`}
                />
              )}
            </g>
          );
        })}

        {/* connections whose door is drawn: a small dot marks each one so even open doorways can be clicked */}
        {connections.filter((c) => !broken.includes(c.id) && byId[c.a] && byId[c.b]).map((c) => {
          const sh = sharedWall(byId[c.a], byId[c.b]);
          if (!sh) return null;
          const at = doorAlong(sh, c.offset);
          const A = rectOf(byId[c.a]);
          const pos = sh.axis === 'z'
            ? [sh.wallA === 'right' ? A.x1 + GAP / 2 : A.x0 - GAP / 2, at]
            : [at, sh.wallA === 'front' ? A.z1 + GAP / 2 : A.z0 - GAP / 2];
          return (
            <circle key={c.id} cx={pos[0]} cy={pos[1]} r={0.11} fill={c.id === selConn ? '#087786' : '#65abb1'} stroke="#fff" strokeWidth={0.03}
              style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setSelConn(c.id); }} aria-label="Edit door" />
          );
        })}

        {/* scale bar */}
        <g transform={`translate(${vb[0] + 0.4} ${vb[1] + vb[3] - 0.5})`} pointerEvents="none">
          <line x1={0} y1={0} x2={1} y2={0} stroke="#344950" strokeWidth={0.04} />
          <line x1={0} y1={-0.1} x2={0} y2={0.1} stroke="#344950" strokeWidth={0.03} />
          <line x1={1} y1={-0.1} x2={1} y2={0.1} stroke="#344950" strokeWidth={0.03} />
          <text x={1.15} y={0.08} fontSize={0.22} fill="#344950">1 m</text>
        </g>
      </svg>
      <div style={{ position: 'absolute', right: 12, bottom: 12, fontSize: 11, color: 'var(--color-text-muted)', background: 'rgba(255,255,255,0.9)', padding: '4px 8px', borderRadius: 6 }}>
        Doors are {DOOR.w * 100} cm wide · walls {Math.round(WALL_T * 100)} cm
      </div>
    </div>
  );
}
