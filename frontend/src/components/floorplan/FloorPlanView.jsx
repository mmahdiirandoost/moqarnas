import React, { forwardRef } from 'react';

/**
 * Draws a floor plan as SVG.
 *
 * plan = { width_m, length_m, rooms:[{id,name,type,x,y,w,h,area_m2}],
 *          openings:[{kind:'door'|'window'|'opening', x, y, length, orientation:'horizontal'|'vertical'}] }
 * furniture = [{ room_id, name, x, y, w, h }]
 *
 * All numbers are metres; the SVG viewBox is in metres so everything scales cleanly.
 */

const ROOM_COLORS = {
  living: '#e1f1f0', kitchen: '#fef3c7', dining: '#ffedd5', bedroom: '#f0ebe2',
  bathroom: '#dbeafe', toilet: '#e0f2fe', hallway: '#f1f5f9', entry: '#f1f5f9',
  office: '#e3eeec', storage: '#f3f4f6', laundry: '#ccfbf1', balcony: '#dcfce7',
  garage: '#e5e7eb', utility: '#f3f4f6', other: '#eef3ef',
};

const WALL = 0.14;
const PAD = 0.6;
const FONT = 'Barlow, Inter, Helvetica, Arial, sans-serif';

export const roomColor = (type) => ROOM_COLORS[type] || ROOM_COLORS.other;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function getExtents(plan) {
  const rooms = (plan && plan.rooms) || [];
  let w = (plan && plan.width_m) || 0;
  let h = (plan && plan.length_m) || 0;
  rooms.forEach((r) => {
    w = Math.max(w, r.x + r.w);
    h = Math.max(h, r.y + r.h);
  });
  return { w: w || 1, h: h || 1 };
}

function Opening({ o, W, H }) {
  const L = o.length || 0.9;
  const horizontal = o.orientation !== 'vertical';
  const x1 = o.x;
  const y1 = o.y;
  const x2 = horizontal ? o.x + L : o.x;
  const y2 = horizontal ? o.y : o.y + L;

  // white line "cuts" the wall open
  const gap = (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth={WALL + 0.04} strokeLinecap="butt" />
  );

  if (o.kind === 'window') {
    return (
      <g>
        {gap}
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0ea5e9" strokeWidth={0.09} />
      </g>
    );
  }

  if (o.kind === 'opening') {
    return <g>{gap}</g>;
  }

  // door: leaf + swing arc. Doors on the outer south / east wall swing INTO the building.
  const edge = 0.08;
  const flip = horizontal ? o.y >= H - edge : o.x >= W - edge;
  let leaf;
  let arc;
  if (horizontal && !flip) {
    leaf = { x2: o.x, y2: o.y + L };
    arc = `M ${o.x + L} ${o.y} A ${L} ${L} 0 0 1 ${o.x} ${o.y + L}`;
  } else if (horizontal && flip) {
    leaf = { x2: o.x, y2: o.y - L };
    arc = `M ${o.x + L} ${o.y} A ${L} ${L} 0 0 0 ${o.x} ${o.y - L}`;
  } else if (!horizontal && !flip) {
    leaf = { x2: o.x + L, y2: o.y };
    arc = `M ${o.x} ${o.y + L} A ${L} ${L} 0 0 0 ${o.x + L} ${o.y}`;
  } else {
    leaf = { x2: o.x - L, y2: o.y };
    arc = `M ${o.x} ${o.y + L} A ${L} ${L} 0 0 1 ${o.x - L} ${o.y}`;
  }
  return (
    <g>
      {gap}
      <line x1={o.x} y1={o.y} x2={leaf.x2} y2={leaf.y2} stroke="#087786" strokeWidth={0.04} />
      <path d={arc} fill="none" stroke="#087786" strokeWidth={0.03} strokeDasharray="0.08 0.06" />
    </g>
  );
}

const FloorPlanView = forwardRef(function FloorPlanView(
  { plan, furniture = [], showFurniture = true, showLabels = true, style },
  ref
) {
  const rooms = (plan && plan.rooms) || [];
  const openings = (plan && plan.openings) || [];
  const { w, h } = getExtents(plan);
  const vbW = w + PAD * 2;
  const vbH = h + PAD * 2 + 0.7; // extra space for the scale bar

  const furnitureByRoom = {};
  furniture.forEach((f) => {
    furnitureByRoom[f.room_id] = (furnitureByRoom[f.room_id] || 0) + 1;
  });

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${-PAD} ${-PAD} ${vbW} ${vbH}`}
      width="100%"
      style={{ display: 'block', background: '#ffffff', ...style }}
      fontFamily={FONT}
      role="img"
      aria-label="Floor plan"
    >
      {/* subtle 1 m grid */}
      <defs>
        <pattern id="fp-grid" width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M 1 0 L 0 0 0 1" fill="none" stroke="#e0eae5" strokeWidth="0.02" />
        </pattern>
      </defs>
      <rect x={-PAD} y={-PAD} width={vbW} height={vbH} fill="#ffffff" />
      <rect x={0} y={0} width={w} height={h} fill="url(#fp-grid)" />

      {/* rooms */}
      {rooms.map((r) => {
        const nameLen = Math.max((r.name || '').length, 4);
        const hasFurniture = showFurniture && furnitureByRoom[r.id];
        // short rooms that contain furniture get a smaller, name-only label so it stays clear of the items
        const compact = hasFurniture && r.h < 2.6;
        const fs = clamp((r.w * 0.88) / (nameLen * 0.56), 0.15, compact ? 0.24 : 0.34);
        const cy = hasFurniture ? r.y + WALL + fs * 1.1 : r.y + r.h / 2 - fs * 0.15;
        const area = r.area_m2 != null ? r.area_m2 : Math.round(r.w * r.h * 10) / 10;
        return (
          <g key={r.id}>
            <rect
              x={r.x} y={r.y} width={r.w} height={r.h}
              fill={roomColor(r.type)} stroke="#172b30" strokeWidth={WALL} strokeLinejoin="miter"
            />
            {showLabels && (
              <g style={{ pointerEvents: 'none' }}>
                <text x={r.x + r.w / 2} y={cy} textAnchor="middle" fontSize={fs} fontWeight="600" fill="#172b30">
                  {r.name}
                </text>
                {!compact && (r.h >= 1.3 || hasFurniture) && (
                  <text x={r.x + r.w / 2} y={cy + fs * 1.05} textAnchor="middle" fontSize={fs * 0.78} fill="#50696d">
                    {area} m²
                  </text>
                )}
              </g>
            )}
          </g>
        );
      })}

      {/* furniture */}
      {showFurniture && furniture.map((f, i) => (
        <g key={`f${i}`} style={{ pointerEvents: 'none' }}>
          <rect
            x={f.x} y={f.y} width={f.w} height={f.h} rx={0.06}
            fill="rgba(255,255,255,0.92)" stroke="#087786" strokeWidth={0.03}
          />
          {f.w >= 0.9 && f.h >= 0.45 && (
            <text
              x={f.x + f.w / 2} y={f.y + f.h / 2} textAnchor="middle" dominantBaseline="central"
              fontSize={clamp(f.w / ((f.name || '').length * 0.62 || 1), 0.1, 0.17)} fill="#43585d"
            >
              {f.name}
            </text>
          )}
        </g>
      ))}

      {/* doors & windows (drawn last so they cut through the walls) */}
      {openings.map((o, i) => <Opening key={`o${i}`} o={o} W={w} H={h} />)}

      {/* scale bar */}
      <g transform={`translate(0 ${h + 0.4})`}>
        <line x1={0} y1={0} x2={1} y2={0} stroke="#172b30" strokeWidth={0.05} />
        <line x1={0} y1={-0.08} x2={0} y2={0.08} stroke="#172b30" strokeWidth={0.04} />
        <line x1={1} y1={-0.08} x2={1} y2={0.08} stroke="#172b30" strokeWidth={0.04} />
        <text x={1.15} y={0.06} fontSize={0.2} fill="#172b30">1 m</text>
        <text x={w} y={0.06} textAnchor="end" fontSize={0.2} fill="#50696d">
          {Math.round(w * 10) / 10} × {Math.round(h * 10) / 10} m
        </text>
      </g>
    </svg>
  );
});

export default FloorPlanView;

// ── Export helpers ────────────────────────────────────────────────────

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvg(svg, filename = 'floor-plan.svg') {
  if (!svg) return;
  const xml = new XMLSerializer().serializeToString(svg);
  triggerDownload(
    new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + xml], { type: 'image/svg+xml;charset=utf-8' }),
    filename
  );
}

export function downloadPng(svg, filename = 'floor-plan.png', pxPerMetre = 100) {
  if (!svg) return;
  const vb = svg.viewBox.baseVal;
  const width = Math.round(vb.width * pxPerMetre);
  const height = Math.round(vb.height * pxPerMetre);

  const clone = svg.cloneNode(true);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => blob && triggerDownload(blob, filename), 'image/png');
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}
