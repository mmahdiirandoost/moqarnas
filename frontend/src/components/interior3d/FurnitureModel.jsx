import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three-stdlib';
import { getTexture } from '../exterior3d/textures';
import { metricBox } from '../exterior3d/geometry';
import { shade } from '../exterior3d/patterns';
import FurnitureAsset from './FurnitureAsset';

/**
 * Procedural furniture: each piece is built from meshes in its own frame
 * (centred on x/z, standing on y = 0, front facing +z), so nothing is downloaded.
 * `color` is the main finish (the user can re-colour it), other parts use fixed accents.
 */

const boxCache = new Map();
/** Shared geometry with finish textures sized in metres. */
function boxGeo(w, h, d, radius) {
  const key = `${w}|${h}|${d}|${radius}`;
  if (!boxCache.has(key)) {
    const geometry = radius > 0 ? new RoundedBoxGeometry(w, h, d, 2, radius) : metricBox(w, h, d);
    if (radius > 0) {
      const uv = geometry.attributes.uv;
      const faceSize = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      geometry.groups.forEach(({ start, count }, face) => {
        const [u, v] = faceSize[face];
        for (let i = start; i < start + count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
      });
    }
    boxCache.set(key, geometry);
  }
  return boxCache.get(key);
}

const FINISH = {
  wood: { id: 'fx_wood', gen: 'wood', opts: { planks: 3 }, size: [0.6, 0.9] },
  fabric: { id: 'fx_fabric', gen: 'upholstery', size: [0.16, 0.16] },
  rug: { id: 'fx_rug', gen: 'carpet', size: [0.6, 0.6] },
};

const UPHOLSTERY_BUMP = { ...FINISH.fabric, id: 'fx_fabric_bump', base: '#808080' };

function Mat({ color, finish, rough = 0.8, metal = 0, emissive, emissiveIntensity = 0, transparent, opacity, side }) {
  const fx = FINISH[finish];
  const map = useMemo(() => (fx ? getTexture({ ...fx, base: color }, color) : null), [fx, color]);
  const bump = finish === 'fabric' ? getTexture(UPHOLSTERY_BUMP) : map;
  return (
    <meshStandardMaterial
      map={map} color={map ? '#ffffff' : color} roughness={rough} metalness={metal}
      bumpMap={bump} bumpScale={finish === 'wood' ? 0.0015 : 0.00065}
      emissive={emissive || '#000000'} emissiveIntensity={emissiveIntensity}
      transparent={transparent} opacity={opacity === undefined ? 1 : opacity} depthWrite={!transparent}
      side={side === undefined ? THREE.FrontSide : side}
    />
  );
}

/** box: size [w,h,d], position of its centre */
function B({ s, p, c, f, r, m, rot, e, ei, cast = true, radius = f === 'fabric' ? 0.035 : f === 'wood' ? 0.003 : 0, ...rest }) {
  return (
    <mesh geometry={boxGeo(s[0], s[1], s[2], Math.min(radius, Math.min(...s) / 4))} position={p} rotation={rot} castShadow={cast} receiveShadow>
      <Mat color={c} finish={f} rough={r} metal={m} emissive={e} emissiveIntensity={ei} {...rest} />
    </mesh>
  );
}

/** cylinder: radius top/bottom, height, centre position */
function Cyl({ rt, rb = rt, h, p, c, f, r, m, seg = 20, rot, e, ei, open, ...rest }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[rt, rb, h, seg, 1, !!open]} />
      <Mat color={c} finish={f} rough={r} metal={m} emissive={e} emissiveIntensity={ei} side={open ? THREE.DoubleSide : undefined} {...rest} />
    </mesh>
  );
}

const DARK = '#2a2622';
const METAL = '#b8b9bb';
const WHITE = '#f6f6f4';

function legs(w, d, h, inset, c, size = 0.045, round = false) {
  const xs = [-w / 2 + inset, w / 2 - inset]; const zs = [-d / 2 + inset, d / 2 - inset];
  return xs.flatMap((x) => zs.map((z) => (round
    ? <Cyl key={`${x}${z}`} rt={size / 2} h={h} p={[x, h / 2, z]} c={c} m={0.3} r={0.5} seg={10} />
    : <B key={`${x}${z}`} s={[size, h, size]} p={[x, h / 2, z]} c={c} />)));
}

/** door / drawer fronts: thin darker grooves and small handles on the front face */
function Fronts({ w, h, d, y0, cols = 1, rows = 1, c, handle = 'bar' }) {
  const out = [];
  const z = d / 2 + 0.003;
  const groove = shade(c, -0.35);
  for (let i = 1; i < cols; i++) out.push(<B key={`v${i}`} s={[0.006, h - 0.02, 0.006]} p={[-w / 2 + (i * w) / cols, y0 + h / 2, z]} c={groove} cast={false} />);
  for (let j = 1; j < rows; j++) out.push(<B key={`h${j}`} s={[w - 0.02, 0.006, 0.006]} p={[0, y0 + (j * h) / rows, z]} c={groove} cast={false} />);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const cellW = w / cols; const cellH = h / rows;
      const left = -w / 2 + i * cellW;
      // drawers: handle centred near the top; doors: vertical handle on the side away from the hinge
      const hx = rows > 1 ? left + cellW / 2 : (i % 2 === 0 && cols > 1 ? left + cellW - 0.06 : left + 0.06);
      const hy = rows > 1 ? y0 + (j + 1) * cellH - 0.07 : y0 + h / 2;
      out.push(handle === 'bar'
        ? <B key={`k${i}${j}`} s={rows > 1 ? [Math.min(0.16, cellW / 3), 0.015, 0.02] : [0.015, Math.min(0.3, h / 3), 0.02]} p={[hx, hy, z + 0.012]} c={METAL} m={0.8} r={0.3} />
        : <Cyl key={`k${i}${j}`} rt={0.012} h={0.02} p={[hx, hy, z + 0.01]} rot={[Math.PI / 2, 0, 0]} c={METAL} m={0.8} r={0.3} seg={8} />);
    }
  }
  return out;
}

// ── models ────────────────────────────────────────────────────────────

const MODELS = {
  sofa: ({ w, d, h, c }) => {
    const arm = 0.18; const seatH = 0.44;
    const n = w > 1.8 ? 3 : 2; const cw = (w - 2 * arm) / n;
    return (
      <>
        <B s={[w, 0.24, d]} p={[0, 0.2, 0]} c={c} f="fabric" />
        {Array.from({ length: n }, (_, i) => (
          <B key={i} s={[cw - 0.02, 0.14, d - 0.26]} p={[-w / 2 + arm + (i + 0.5) * cw, seatH - 0.05, 0.1]} c={shade(c, 0.025)} f="fabric" radius={0.045} />
        ))}
        <B s={[w, h - 0.2, 0.22]} p={[0, 0.2 + (h - 0.2) / 2, -d / 2 + 0.11]} c={c} f="fabric" />
        <B s={[arm, 0.62 - 0.08, d]} p={[-w / 2 + arm / 2, 0.08 + 0.27, 0]} c={c} f="fabric" />
        <B s={[arm, 0.62 - 0.08, d]} p={[w / 2 - arm / 2, 0.08 + 0.27, 0]} c={c} f="fabric" />
        {Array.from({ length: n }, (_, i) => (
          <B key={`b${i}`} s={[cw - 0.06, 0.4, 0.14]} p={[-w / 2 + arm + (i + 0.5) * cw, seatH + 0.22, -d / 2 + 0.28]} rot={[-0.18, 0, 0]} c={shade(c, 0.035)} f="fabric" radius={0.045} />
        ))}
        {legs(w, d, 0.08, 0.08, DARK, 0.04, true)}
      </>
    );
  },
  cornerSofa: ({ w, d, h, c }) => {
    const sd = 0.95; const arm = 0.18;
    return (
      <>
        <B s={[w, 0.3, sd]} p={[0, 0.23, -d / 2 + sd / 2]} c={c} f="fabric" />
        <B s={[sd, 0.3, d - sd]} p={[w / 2 - sd / 2, 0.23, sd / 2]} c={c} f="fabric" />
        <B s={[w - arm, 0.12, sd - 0.26]} p={[-arm / 2, 0.44, -d / 2 + sd / 2 + 0.1]} c={shade(c, 0.06)} f="fabric" />
        <B s={[sd - 0.24, 0.12, d - sd]} p={[w / 2 - sd / 2 + 0.02, 0.44, sd / 2]} c={shade(c, 0.06)} f="fabric" />
        <B s={[w, h - 0.08, 0.22]} p={[0, 0.08 + (h - 0.08) / 2, -d / 2 + 0.11]} c={c} f="fabric" />
        <B s={[arm, 0.6, sd]} p={[-w / 2 + arm / 2, 0.38, -d / 2 + sd / 2]} c={c} f="fabric" />
        {legs(w, sd, 0.08, 0.08, DARK, 0.04, true).map((l, i) => <group key={i} position={[0, 0, -d / 2 + sd / 2]}>{l}</group>)}
      </>
    );
  },
  armchair: ({ w, d, h, c }) => (
    <>
      <B s={[w, 0.22, d]} p={[0, 0.25, 0]} c={c} f="fabric" />
      <B s={[w - 0.3, 0.12, d - 0.26]} p={[0, 0.42, 0.1]} c={shade(c, 0.06)} f="fabric" />
      <B s={[w, h - 0.14, 0.18]} p={[0, 0.14 + (h - 0.14) / 2, -d / 2 + 0.09]} c={c} f="fabric" />
      <B s={[0.15, 0.36, d]} p={[-w / 2 + 0.075, 0.54, 0]} c={c} f="fabric" />
      <B s={[0.15, 0.36, d]} p={[w / 2 - 0.075, 0.54, 0]} c={c} f="fabric" />
      {legs(w, d, 0.14, 0.07, '#8a6a4b', 0.035, true)}
    </>
  ),
  chair: ({ w, d, h, c }) => (
    <>
      <B s={[w, 0.05, d - 0.04]} p={[0, 0.46, 0.02]} c={c} f="wood" r={0.6} />
      <B s={[w, 0.36, 0.035]} p={[0, h - 0.18, -d / 2 + 0.02]} rot={[-0.08, 0, 0]} c={c} f="wood" r={0.6} />
      {legs(w, d, 0.44, 0.03, c, 0.035)}
      <B s={[0.035, h - 0.46, 0.035]} p={[-w / 2 + 0.03, 0.46 + (h - 0.46) / 2, -d / 2 + 0.03]} c={c} />
      <B s={[0.035, h - 0.46, 0.035]} p={[w / 2 - 0.03, 0.46 + (h - 0.46) / 2, -d / 2 + 0.03]} c={c} />
    </>
  ),
  stool: ({ w, h, c }) => (
    <>
      <Cyl rt={w / 2} h={0.05} p={[0, h - 0.025, 0]} c={c} r={0.5} />
      <Cyl rt={0.025} h={h - 0.05} p={[0, (h - 0.05) / 2, 0]} c={METAL} m={0.8} r={0.3} seg={10} />
      <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[w / 2 - 0.06, 0.012, 6, 24]} /><meshStandardMaterial color={METAL} metalness={0.8} roughness={0.3} /></mesh>
      <Cyl rt={w / 2 - 0.04} h={0.02} p={[0, 0.01, 0]} c={METAL} m={0.8} r={0.3} />
    </>
  ),
  officeChair: ({ w, h, c }) => (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <B key={i} s={[0.04, 0.03, w / 2]} p={[Math.sin((i * 2 * Math.PI) / 5) * w / 4, 0.06, Math.cos((i * 2 * Math.PI) / 5) * w / 4]} rot={[0, (i * 2 * Math.PI) / 5, 0]} c={DARK} />
      ))}
      <Cyl rt={0.025} h={0.38} p={[0, 0.26, 0]} c={METAL} m={0.8} r={0.3} seg={10} />
      <B s={[w * 0.75, 0.08, w * 0.7]} p={[0, 0.48, 0.02]} c={c} f="fabric" />
      <B s={[w * 0.7, h - 0.62, 0.07]} p={[0, 0.62 + (h - 0.62) / 2, -w * 0.33]} rot={[-0.12, 0, 0]} c={c} f="fabric" />
    </>
  ),
  table: ({ w, d, h, c }) => (
    <>
      <B s={[w, 0.04, d]} p={[0, h - 0.02, 0]} c={c} f="wood" r={0.55} />
      {legs(w, d, h - 0.04, 0.06, shade(c, -0.15), 0.05)}
    </>
  ),
  roundTable: ({ w, h, c }) => (
    <>
      <Cyl rt={w / 2} h={0.035} p={[0, h - 0.018, 0]} c={c} f="wood" r={0.5} seg={36} />
      <Cyl rt={0.04} h={h - 0.035} p={[0, (h - 0.035) / 2, 0]} c={shade(c, -0.25)} seg={12} />
      <Cyl rt={w * 0.28} h={0.025} p={[0, 0.0125, 0]} c={shade(c, -0.25)} seg={24} />
    </>
  ),
  desk: ({ w, d, h, c }) => (
    <>
      <B s={[w, 0.035, d]} p={[0, h - 0.018, 0]} c={c} f="wood" r={0.55} />
      <group position={[w / 2 - 0.24, 0, 0]}>
        <B s={[0.42, h - 0.12, d - 0.06]} p={[0, (h - 0.12) / 2 + 0.05, 0]} c={shade(c, 0.05)} />
        <Fronts w={0.42} h={h - 0.17} d={d - 0.06} y0={0.07} rows={3} c={c} />
      </group>
      <B s={[0.04, h - 0.035, d - 0.06]} p={[-w / 2 + 0.03, (h - 0.035) / 2, 0]} c={shade(c, -0.1)} />
    </>
  ),
  bed: ({ w, d, h, c }) => (
    <>
      <B s={[w, 0.28, d]} p={[0, 0.2, 0]} c={c} f="fabric" />
      <B s={[w + 0.04, h, 0.1]} p={[0, h / 2, -d / 2 + 0.05]} c={c} f="fabric" />
      <B s={[w - 0.06, 0.2, d - 0.16]} p={[0, 0.44, 0.04]} c={WHITE} f="fabric" />
      <B s={[w - 0.02, 0.07, d * 0.62]} p={[0, 0.56, d * 0.18]} c={shade(c, -0.12)} f="fabric" />
      {(w > 1.2 ? [-w / 4, w / 4] : [0]).map((x) => <B key={x} s={[Math.min(0.62, w / 2 - 0.1), 0.12, 0.36]} p={[x, 0.6, -d / 2 + 0.34]} c={WHITE} f="fabric" />)}
      {legs(w, d, 0.06, 0.06, DARK, 0.05)}
    </>
  ),
  bunkBed: ({ w, d, h, c }) => (
    <>
      {[[-w / 2 + 0.03, -d / 2 + 0.03], [w / 2 - 0.03, -d / 2 + 0.03], [-w / 2 + 0.03, d / 2 - 0.03], [w / 2 - 0.03, d / 2 - 0.03]].map(([x, z]) => (
        <B key={`${x}${z}`} s={[0.06, h, 0.06]} p={[x, h / 2, z]} c={c} f="wood" />
      ))}
      {[0.25, 1.15].map((y) => (
        <group key={y}>
          <B s={[w, 0.12, d]} p={[0, y, 0]} c={c} f="wood" />
          <B s={[w - 0.1, 0.14, d - 0.1]} p={[0, y + 0.13, 0]} c={WHITE} f="fabric" />
          <B s={[w - 0.1, 0.05, d * 0.6]} p={[0, y + 0.22, d * 0.17]} c="#6f8fb0" f="fabric" />
        </group>
      ))}
      <B s={[w, 0.18, 0.04]} p={[0, 1.5, -d / 2 + 0.03]} c={c} f="wood" />
      <B s={[0.04, 0.18, d * 0.6]} p={[w / 2 - 0.03, 1.5, -d * 0.18]} c={c} f="wood" />
      {[0.45, 0.75, 1.05].map((y) => <B key={y} s={[0.04, 0.03, 0.36]} p={[w / 2 + 0.02, y, d / 2 - 0.28]} c={c} />)}
    </>
  ),
  cabinet: ({ w, d, h, c }) => {
    const cols = w > 1.4 ? 3 : w > 0.7 ? 2 : 1;
    return (
      <>
        <B s={[w, h - 0.08, d]} p={[0, 0.08 + (h - 0.08) / 2, 0]} c={c} f="wood" r={0.6} />
        <Fronts w={w} h={h - 0.12} d={d} y0={0.1} cols={cols} c={c} handle="knob" />
        {legs(w, d, 0.08, 0.05, DARK, 0.03, true)}
      </>
    );
  },
  drawers: ({ w, d, h, c }) => (
    <>
      <B s={[w, h - 0.08, d]} p={[0, 0.08 + (h - 0.08) / 2, 0]} c={c} f="wood" r={0.6} />
      <Fronts w={w} h={h - 0.12} d={d} y0={0.1} rows={3} c={c} />
      {legs(w, d, 0.08, 0.05, DARK, 0.03, true)}
    </>
  ),
  wardrobe: ({ w, d, h, c }) => (
    <>
      <B s={[w, h - 0.05, d]} p={[0, 0.05 + (h - 0.05) / 2, 0]} c={c} r={0.6} />
      <B s={[w - 0.02, 0.05, d - 0.04]} p={[0, 0.025, 0]} c={DARK} />
      <Fronts w={w} h={h - 0.08} d={d} y0={0.06} cols={2} c={c} />
    </>
  ),
  shelf: ({ w, d, h, c }) => {
    const n = Math.max(2, Math.round(h / 0.38));
    const books = ['#6b2d2d', '#1f3a5f', '#c9a227', '#2f5d50', '#d8d2c4', '#8d9399', '#c4694a'];
    return (
      <>
        <B s={[0.025, h, d]} p={[-w / 2 + 0.0125, h / 2, 0]} c={c} f="wood" />
        <B s={[0.025, h, d]} p={[w / 2 - 0.0125, h / 2, 0]} c={c} f="wood" />
        <B s={[w, h, 0.01]} p={[0, h / 2, -d / 2 + 0.005]} c={shade(c, -0.08)} />
        {Array.from({ length: n + 1 }, (_, i) => <B key={i} s={[w - 0.05, 0.025, d]} p={[0, 0.0125 + (i * (h - 0.025)) / n, 0]} c={c} f="wood" />)}
        {Array.from({ length: n }, (_, i) => {
          const y = 0.025 + (i * (h - 0.025)) / n;
          const sh = (h - 0.025) / n - 0.06;
          return Array.from({ length: 6 }, (_, k) => {
            const bh = Math.min(sh, 0.18 + ((k * 7 + i * 3) % 5) * 0.025);
            return <B key={`${i}-${k}`} s={[0.035, bh, d * 0.75]} p={[-w / 2 + 0.07 + k * 0.045 + (i % 2) * 0.25, y + bh / 2, 0]} c={books[(k + i * 2) % books.length]} cast={false} />;
          });
        })}
      </>
    );
  },
  kitchenBase: ({ w, d, h, c }) => (
    <>
      <B s={[w - 0.01, 0.1, d - 0.08]} p={[0, 0.05, -0.04]} c={DARK} />
      <B s={[w, h - 0.14, d - 0.03]} p={[0, 0.1 + (h - 0.14) / 2, -0.015]} c={c} r={0.5} />
      <Fronts w={w} h={h - 0.16} d={d - 0.03} y0={0.11} cols={w > 0.7 ? 2 : 1} c={c} />
      <B s={[w, 0.04, d]} p={[0, h - 0.02, 0]} c="#e8e4dc" r={0.3} />
    </>
  ),
  kitchenWall: ({ w, d, h, c }) => (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} c={c} r={0.5} />
      <Fronts w={w} h={h - 0.02} d={d} y0={0.01} cols={w > 0.7 ? 2 : 1} c={c} />
    </>
  ),
  sinkUnit: ({ w, d, h, c }) => (
    <>
      {MODELS.kitchenBase({ w, d, h, c })}
      <B s={[w * 0.6, 0.012, d * 0.55]} p={[0, h + 0.002, 0.02]} c="#9a9ca0" m={0.85} r={0.25} />
      <Cyl rt={0.015} h={0.28} p={[0, h + 0.14, -d / 2 + 0.1]} c={METAL} m={0.9} r={0.2} seg={10} />
      <B s={[0.03, 0.025, 0.2]} p={[0, h + 0.27, -d / 2 + 0.19]} c={METAL} m={0.9} r={0.2} />
    </>
  ),
  cooker: ({ w, d, h }) => (
    <>
      <B s={[w, h - 0.04, d - 0.02]} p={[0, (h - 0.04) / 2, -0.01]} c="#c9c9c9" m={0.7} r={0.35} />
      <B s={[w - 0.08, h * 0.55, 0.01]} p={[0, 0.1 + h * 0.275, d / 2]} c="#141516" r={0.1} m={0.2} />
      <B s={[w * 0.6, 0.02, 0.02]} p={[0, 0.1 + h * 0.58, d / 2 + 0.03]} c={METAL} m={0.9} r={0.2} />
      <B s={[w, 0.03, d]} p={[0, h - 0.015, 0]} c="#141516" r={0.15} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => (
        <mesh key={`${i}${j}`} position={[i * w * 0.22, h + 0.001, j * d * 0.2]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.05, 0.075, 24]} /><meshStandardMaterial color="#5a5c60" /></mesh>
      ))}
    </>
  ),
  fridge: ({ w, d, h, c }) => (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} c={c} m={0.55} r={0.35} />
      <B s={[w - 0.01, 0.008, 0.008]} p={[0, h * 0.62, d / 2 + 0.002]} c={shade(c, -0.4)} cast={false} />
      <B s={[0.025, 0.4, 0.04]} p={[w / 2 - 0.07, h * 0.62 + 0.3, d / 2 + 0.03]} c={METAL} m={0.9} r={0.25} />
      <B s={[0.025, 0.4, 0.04]} p={[w / 2 - 0.07, h * 0.62 - 0.3, d / 2 + 0.03]} c={METAL} m={0.9} r={0.25} />
    </>
  ),
  bathtub: ({ w, d, h, c }) => (
    <>
      <B s={[w, h - 0.02, d]} p={[0, (h - 0.02) / 2, 0]} c={c} r={0.2} />
      <B s={[w - 0.14, 0.03, d - 0.14]} p={[0, h - 0.025, 0]} c="#cfd6da" r={0.1} />
      <Cyl rt={0.018} h={0.2} p={[w / 2 - 0.12, h + 0.1, -d / 2 + 0.06]} c={METAL} m={0.9} r={0.2} seg={10} />
    </>
  ),
  shower: ({ w, d, h }) => (
    <>
      <B s={[w, 0.05, d]} p={[0, 0.025, 0]} c={WHITE} r={0.3} />
      <B s={[w, h - 0.05, 0.01]} p={[0, 0.05 + (h - 0.05) / 2, d / 2 - 0.005]} c="#cfe6ee" r={0.05} transparent opacity={0.22} cast={false} />
      <B s={[0.01, h - 0.05, d]} p={[-w / 2 + 0.005, 0.05 + (h - 0.05) / 2, 0]} c="#cfe6ee" r={0.05} transparent opacity={0.22} cast={false} />
      <B s={[0.02, h - 0.05, 0.02]} p={[-w / 2 + 0.01, 0.05 + (h - 0.05) / 2, d / 2 - 0.01]} c={METAL} m={0.9} r={0.2} />
      <Cyl rt={0.012} h={h - 0.4} p={[w / 4, (h - 0.4) / 2 + 0.3, -d / 2 + 0.04]} c={METAL} m={0.9} r={0.2} seg={8} />
      <Cyl rt={0.1} h={0.02} p={[w / 4, h - 0.12, -d / 2 + 0.16]} c={METAL} m={0.9} r={0.2} />
    </>
  ),
  toilet: ({ w, d }) => (
    <>
      <B s={[w + 0.12, 0.95, 0.12]} p={[0, 0.475, -d / 2 + 0.06]} c="#e8e4dc" r={0.4} />
      <mesh position={[0, 0.36, 0.04]} scale={[1, 1, 1.3]} castShadow><cylinderGeometry args={[w / 2, w / 2.6, 0.32, 24]} /><meshStandardMaterial color={WHITE} roughness={0.15} /></mesh>
      <mesh position={[0, 0.53, 0.04]} scale={[1, 1, 1.3]} castShadow><cylinderGeometry args={[w / 2 + 0.01, w / 2 + 0.01, 0.025, 24]} /><meshStandardMaterial color={WHITE} roughness={0.15} /></mesh>
      <B s={[0.16, 0.1, 0.01]} p={[0, 1.0, -d / 2 + 0.125]} c={METAL} m={0.9} r={0.2} />
    </>
  ),
  vanity: ({ w, d, h, c }) => (
    <>
      <B s={[w, 0.48, d]} p={[0, h - 0.07 - 0.24, 0]} c={c} f="wood" r={0.6} />
      <Fronts w={w} h={0.44} d={d} y0={h - 0.53} rows={2} c={c} />
      <B s={[w + 0.02, 0.07, d + 0.02]} p={[0, h - 0.035, 0]} c={WHITE} r={0.15} />
      <B s={[w * 0.55, 0.008, d * 0.55]} p={[0, h + 0.001, 0.02]} c="#d9dde0" r={0.1} cast={false} />
      <Cyl rt={0.014} h={0.2} p={[0, h + 0.1, -d / 2 + 0.07]} c={METAL} m={0.9} r={0.2} seg={10} />
    </>
  ),
  mirror: ({ w, d, h, c }) => (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} c={c} r={0.4} />
      <B s={[w - 0.05, h - 0.05, 0.005]} p={[0, h / 2, d / 2 + 0.002]} c="#d4e2e8" m={0.45} r={0.12} cast={false} />
    </>
  ),
  radiator: ({ w, d, h, c }) => (
    <>
      <B s={[0.03, h, d]} p={[-w / 2 + 0.015, h / 2, 0]} c={c} m={0.5} r={0.4} />
      <B s={[0.03, h, d]} p={[w / 2 - 0.015, h / 2, 0]} c={c} m={0.5} r={0.4} />
      {Array.from({ length: 9 }, (_, i) => <B key={i} s={[w - 0.04, 0.022, 0.022]} p={[0, 0.06 + (i * (h - 0.12)) / 8, 0]} c={c} m={0.5} r={0.4} />)}
    </>
  ),
  pendant: ({ w, h, c, lit }) => (
    <>
      <Cyl rt={0.005} h={0.45} p={[0, h + 0.225, 0]} c={DARK} seg={6} />
      <Cyl rt={0.03} rb={w / 2} h={h} p={[0, h / 2, 0]} c={c} r={0.4} m={0.4} open />
      <mesh position={[0, 0.06, 0]}><sphereGeometry args={[0.06, 16, 12]} /><meshStandardMaterial color="#fff6e0" emissive="#ffd9a0" emissiveIntensity={lit ? 2.2 : 0.05} /></mesh>
    </>
  ),
  floorLamp: ({ w, h, c, lit }) => (
    <>
      <Cyl rt={w / 2 - 0.05} h={0.03} p={[0, 0.015, 0]} c={c} m={0.6} r={0.4} />
      <Cyl rt={0.012} h={h - 0.3} p={[0, (h - 0.3) / 2, 0]} c={c} m={0.6} r={0.4} seg={8} />
      <Cyl rt={w / 2 - 0.08} rb={w / 2} h={0.32} p={[0, h - 0.16, 0]} c="#efe6d8" r={0.9} open emissive="#ffd9a0" ei={lit ? 0.9 : 0} />
    </>
  ),
  rug: ({ w, d, h, c }) => (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} c={c} f="rug" r={1} cast={false} />
      <B s={[w - 0.2, 0.002, d - 0.2]} p={[0, h + 0.001, 0]} c={shade(c, 0.12)} f="rug" r={1} cast={false} />
      <B s={[w - 0.3, 0.003, d - 0.3]} p={[0, h + 0.002, 0]} c={c} f="rug" r={1} cast={false} />
    </>
  ),
  plant: ({ w, h, c }) => (
    <>
      <Cyl rt={w * 0.36} rb={w * 0.28} h={0.42} p={[0, 0.21, 0]} c={c} r={0.8} />
      <Cyl rt={0.02} h={h * 0.5} p={[0, 0.42 + h * 0.2, 0]} c="#6b4a2e" seg={6} />
      {[[0, h * 0.72, 0, 0.3], [0.13, h * 0.58, 0.05, 0.22], [-0.12, h * 0.62, -0.06, 0.24], [0.03, h * 0.88, -0.04, 0.2]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow><icosahedronGeometry args={[r, 1]} /><meshStandardMaterial color={i % 2 ? '#4f7a3a' : '#5a8a42'} roughness={1} flatShading /></mesh>
      ))}
    </>
  ),
  tv: ({ w, d, h, c }) => (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} c={c} r={0.4} />
      <B s={[w - 0.02, h - 0.02, 0.003]} p={[0, h / 2, d / 2 + 0.002]} c="#0a0b0d" r={0.05} m={0.4} cast={false} />
    </>
  ),
};

export const MODEL_NAMES = Object.keys(MODELS);

/** one catalogue piece; `lit` turns on lamp glow */
export default function FurnitureModel({ def, tint, lit = false }) {
  const Model = MODELS[def.model] || MODELS.cabinet;
  const [w, d, h] = def.size;
  const fallback = <Model w={w} d={d} h={h} c={(def.tintable && tint) || def.color} lit={lit} />;
  return <FurnitureAsset def={def} tint={tint} fallback={fallback} />;
}

/** outline box drawn around the selected / hovered piece */
export function SelectionBox({ size, color = '#1b9fb0' }) {
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(size[0] + 0.06, size[2] + 0.04, size[1] + 0.06)), [size]);
  return (
    <>
      <lineSegments geometry={geo} position={[0, size[2] / 2, 0]} raycast={() => null}>
        <lineBasicMaterial color={color} />
      </lineSegments>
      {/* translucent footprint so the selection reads clearly from any distance */}
      <mesh position={[0, size[2] / 2, 0]} raycast={() => null} renderOrder={2}>
        <boxGeometry args={[size[0] + 0.06, size[2] + 0.04, size[1] + 0.06]} />
        <meshBasicMaterial color={color} transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </>
  );
}

