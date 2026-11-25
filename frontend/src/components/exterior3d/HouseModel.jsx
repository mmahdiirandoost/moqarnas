import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { computeLayout, roofFaces, BASE_H, WALL_T } from './layout';
import { getMaterial, DEFAULT_MATERIALS } from './catalog';
import { getTexture } from './textures';
import { metricBox, groundPlane, polyFace, wallGeometry } from './geometry';

/**
 * The parametric house, built from react-three-fiber primitives.
 * Every mesh is tagged with the surface it belongs to (mesh.name = "surface:<id>");
 * clicking it calls onSelect(<id>) and the material assigned to that surface is applied.
 */

const Ctx = createContext(null);
const noRaycast = () => null;

/** memoised geometry that is released when it is replaced or the model unmounts */
function useGeo(factory, deps) {
  // (deps are the primitive values below, not the array identity)
  const g = useMemo(factory, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

// ── material + mesh wrappers ──────────────────────────────────────────

function SurfaceMaterial({ id, double }) {
  const { materials, selected, hovered } = useContext(Ctx);
  const spec = materials[id] || DEFAULT_MATERIALS[id];
  const def = getMaterial(spec.material) || getMaterial(DEFAULT_MATERIALS[id].material);
  const tint = def.tintable ? spec.tint : '';
  const map = useMemo(() => getTexture(def, tint), [def, tint]);
  const glow = selected === id ? 0.07 : hovered === id ? 0.03 : 0;

  if (def.glass) {
    return (
      <meshPhysicalMaterial
        color={def.base} transparent opacity={def.opacity} roughness={def.rough} metalness={def.metal}
        side={THREE.DoubleSide} depthWrite={false} emissive="#7c3aed" emissiveIntensity={glow}
      />
    );
  }
  return (
    <meshStandardMaterial
      map={map} color={map ? '#ffffff' : (tint || def.base)}
      roughness={def.rough} metalness={def.metal}
      bumpMap={map && def.bump ? map : null} bumpScale={(def.bump || 0) * 0.5}
      emissive="#7c3aed" emissiveIntensity={glow}
      side={double ? THREE.DoubleSide : THREE.FrontSide}
    />
  );
}

function Surf({ s, geometry, position, rotation, double, castShadow = true, receiveShadow = true }) {
  const ctx = useContext(Ctx);
  return (
    <mesh
      name={`surface:${s}`}
      geometry={geometry}
      position={position}
      rotation={rotation}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      onClick={(e) => { e.stopPropagation(); if (ctx.onSelect) ctx.onSelect(s); }}
      onPointerOver={(e) => { e.stopPropagation(); ctx.setHovered(s); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { ctx.setHovered(null); document.body.style.cursor = ''; }}
    >
      <SurfaceMaterial id={s} double={double} />
    </mesh>
  );
}

function SBox({ s, size, position, rotation, double }) {
  const geo = useGeo(() => metricBox(size[0], size[1], size[2]), [size[0], size[1], size[2]]);
  return <Surf s={s} geometry={geo} position={position} rotation={rotation} double={double} />;
}

function PolySurf({ s, points, position }) {
  const geo = useGeo(() => polyFace(points), [points]);
  return <Surf s={s} geometry={geo} position={position} double />;
}

// ── walls, windows, door ──────────────────────────────────────────────

function WindowUnit({ o }) {
  const ft = 0.08; const depth = 0.14; const zc = -0.03; const e = 0.004; // e: keeps frame faces off the wall's hole faces
  const glass = useGeo(() => new THREE.PlaneGeometry(o.w - 0.02, o.h - 0.02), [o.w, o.h]);
  const w = o.w - 2 * e; const h = o.h - 2 * e;
  return (
    <group position={[o.cx, o.y0, 0]}>
      <SBox s="trim" size={[w, ft, depth]} position={[0, e + ft / 2, zc]} />
      <SBox s="trim" size={[w, ft, depth]} position={[0, o.h - e - ft / 2, zc]} />
      <SBox s="trim" size={[ft, h, depth]} position={[-o.w / 2 + e + ft / 2, o.h / 2, zc]} />
      <SBox s="trim" size={[ft, h, depth]} position={[o.w / 2 - e - ft / 2, o.h / 2, zc]} />
      <SBox s="trim" size={[0.04, h, 0.08]} position={[0, o.h / 2, zc]} />
      <SBox s="trim" size={[w, 0.04, 0.08]} position={[0, o.h / 2, zc]} />
      <SBox s="trim" size={[o.w + 0.24, 0.07, 0.22]} position={[0, -0.035, 0.07]} />
      <Surf s="glass" geometry={glass} position={[0, o.h / 2, -WALL_T / 2]} castShadow={false} receiveShadow={false} />
    </group>
  );
}

function DoorUnit({ o }) {
  const leafH = o.h - 0.05;
  return (
    <group position={[o.cx, 0, 0]}>
      <SBox s="door" size={[o.w - 0.1, leafH, 0.07]} position={[0, leafH / 2, -0.14]} />
      <SBox s="trim" size={[0.08, o.h, 0.14]} position={[-o.w / 2 + 0.044, o.h / 2, -0.03]} />
      <SBox s="trim" size={[0.08, o.h, 0.14]} position={[o.w / 2 - 0.044, o.h / 2, -0.03]} />
      <SBox s="trim" size={[o.w - 0.01, 0.08, 0.14]} position={[0, o.h - 0.044, -0.03]} />
      <mesh position={[o.w / 2 - 0.2, 1.05, -0.085]} raycast={noRaycast}>
        <boxGeometry args={[0.03, 0.22, 0.04]} />
        <meshStandardMaterial color="#cfcfd2" metalness={0.9} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Facade({ wall }) {
  const geo = useGeo(() => wallGeometry(wall.span, wall.profile, wall.openings, WALL_T), [wall]);
  return (
    <group name={`wall:${wall.id}`} position={wall.frame.pos} rotation={[0, wall.frame.rotY, 0]}>
      <Surf s="walls" geometry={geo} position={[0, 0, -WALL_T]} />
      {wall.openings.map((o, i) => (o.kind === 'door' ? <DoorUnit key={i} o={o} /> : <WindowUnit key={i} o={o} />))}
    </group>
  );
}

// ── roof & chimney ────────────────────────────────────────────────────

function Roof({ L }) {
  const faces = useMemo(() => roofFaces(L), [L]);
  const { W, D, H, roof } = L;
  return (
    <group name="roof" position={[0, BASE_H, 0]}>
      {roof.type === 'flat'
        ? <SBox s="roof" size={[W + 2 * roof.ov, roof.slabT, D + 2 * roof.ov]} position={[0, H + roof.slabT / 2, 0]} />
        : faces.map((f, i) => <PolySurf key={i} s="roof" points={f} />)}
      {L.trim.map((b, i) => <SBox key={i} s="trim" size={b.size} position={b.position} rotation={b.rotation} />)}
      {L.chimney.enabled && (
        <>
          <SBox s="chimney" size={[L.chimney.size, L.chimney.y1 - L.chimney.y0, L.chimney.size]}
            position={[L.chimney.x, (L.chimney.y0 + L.chimney.y1) / 2, L.chimney.z]} />
          <SBox s="trim" size={[L.chimney.size + 0.2, 0.1, L.chimney.size + 0.2]} position={[L.chimney.x, L.chimney.y1 + 0.05, L.chimney.z]} />
        </>
      )}
    </group>
  );
}

// ── porch, garage, ground works ───────────────────────────────────────

function Porch({ L }) {
  const { porch, D } = L;
  const roofPts = useMemo(() => (porch.roof ? [
    [porch.roof.x0, porch.roof.yFront, porch.roof.zFront], [porch.roof.x1, porch.roof.yFront, porch.roof.zFront],
    [porch.roof.x1, porch.roof.yBack, porch.roof.zBack], [porch.roof.x0, porch.roof.yBack, porch.roof.zBack],
  ] : null), [porch.roof]);
  return (
    <group name="porch">
      <SBox s="porch" size={[porch.w, porch.topY, porch.d + 0.05]} position={[porch.cx, porch.topY / 2, D / 2 + porch.d / 2 - 0.025]} />
      <SBox s="porch" size={[porch.step.w, porch.step.h, porch.step.d]} position={[porch.cx, porch.step.h / 2, porch.step.z]} />
      {porch.enabled && (
        <>
          {porch.columns.map((c, i) => (
            <SBox key={i} s="columns" size={[c.size, c.y1 - c.y0, c.size]} position={[c.x, (c.y0 + c.y1) / 2, c.z]} />
          ))}
          <PolySurf s="roof" points={roofPts} />
          <SBox s="trim" size={[porch.roof.x1 - porch.roof.x0, 0.14, 0.06]} position={[porch.cx, porch.roof.yFront - 0.05, porch.roof.zFront]} />
        </>
      )}
    </group>
  );
}

function Garage({ L }) {
  const g = L.garage;
  const r = g.roof;
  const shedPts = useMemo(() => (r && r.type === 'shed' ? [
    [r.x0, r.yFront, r.zFront], [r.x1, r.yFront, r.zFront], [r.x1, r.yBack, r.zBack], [r.x0, r.yBack, r.zBack],
  ] : null), [r]);
  if (!g.enabled) return null;
  const dw = g.door.w; const dh = g.door.h;
  return (
    <group name="garage">
      <SBox s="walls" size={[g.w, g.h, g.d]} position={[g.cx, g.h / 2, g.cz]} />
      <SBox s="garageDoor" size={[dw, dh, 0.08]} position={[g.cx, dh / 2 + 0.02, g.frontZ + 0.04]} />
      <SBox s="trim" size={[dw + 0.24, 0.12, 0.1]} position={[g.cx, dh + 0.08, g.frontZ + 0.05]} />
      <SBox s="trim" size={[0.12, dh + 0.1, 0.1]} position={[g.cx - dw / 2 - 0.06, (dh + 0.1) / 2, g.frontZ + 0.05]} />
      <SBox s="trim" size={[0.12, dh + 0.1, 0.1]} position={[g.cx + dw / 2 + 0.06, (dh + 0.1) / 2, g.frontZ + 0.05]} />
      {r.type === 'flat' ? (
        <SBox s="roof" size={[r.x1 - r.x0, 0.2, r.zFront - r.zBack]} position={[(r.x0 + r.x1) / 2, r.y + 0.1, (r.zBack + r.zFront) / 2]} />
      ) : (
        <>
          <PolySurf s="roof" points={shedPts} />
          <SBox s="trim" size={[r.x1 - r.x0, 0.16, 0.06]} position={[(r.x0 + r.x1) / 2, r.yFront - 0.06, r.zFront]} />
        </>
      )}
    </group>
  );
}

function Slab({ s, x, z0, z1, w }) {
  return <SBox s={s} size={[w, 0.04, z1 - z0]} position={[x, 0.02, (z0 + z1) / 2]} />;
}

function Fence({ L }) {
  const { fence } = L;
  return (
    <group name="fence">
      {fence.segments.map((g) => {
        const len = Math.hypot(g.x2 - g.x1, g.z2 - g.z1);
        const vertical = Math.abs(g.z2 - g.z1) > Math.abs(g.x2 - g.x1);
        return (
          <SBox key={g.id} s="fence" size={[len, fence.h, fence.t]}
            position={[(g.x1 + g.x2) / 2, fence.h / 2, (g.z1 + g.z2) / 2]} rotation={[0, vertical ? Math.PI / 2 : 0, 0]} />
        );
      })}
    </group>
  );
}

function Ground({ L }) {
  const size = 160;
  const geo = useGeo(() => groundPlane(size, size), []);
  return (
    <Surf s="ground" geometry={geo} position={[(L.lot.xMin + L.lot.xMax) / 2, 0, (L.lot.zFront + L.lot.zBack) / 2]}
      castShadow={false} />
  );
}

/** decorative shrubs and trees — not selectable, clicks pass straight through */
function Landscaping({ L }) {
  const { W, D, porch, lot } = L;
  const bushes = [];
  for (let x = -W / 2 + 0.9; x <= W / 2 - 0.9; x += 2.2) {
    if (Math.abs(x - porch.cx) > porch.w / 2 + 0.7) bushes.push(x);
  }
  const trees = [[lot.xMin + 2.4, lot.zFront - 3.5, 1], [lot.xMax - 2.4, lot.zBack + 3, 1.15], [lot.xMax - 3, lot.zFront - 4.5, 0.85]];
  return (
    <group name="landscaping">
      {bushes.map((x, i) => (
        <mesh key={`b${i}`} position={[x, 0.36, D / 2 + 0.7]} scale={[1, 0.8, 1]} castShadow raycast={noRaycast}>
          <sphereGeometry args={[0.46, 12, 10]} />
          <meshStandardMaterial color={i % 2 ? '#4f7a3a' : '#5a8a42'} roughness={1} flatShading />
        </mesh>
      ))}
      {trees.map(([x, z, k], i) => (
        <group key={`t${i}`} position={[x, 0, z]} scale={k}>
          <mesh position={[0, 1.1, 0]} castShadow raycast={noRaycast}>
            <cylinderGeometry args={[0.14, 0.2, 2.2, 8]} />
            <meshStandardMaterial color="#6b4a2e" roughness={1} />
          </mesh>
          <mesh position={[0, 3.1, 0]} castShadow raycast={noRaycast}>
            <icosahedronGeometry args={[1.5, 1]} />
            <meshStandardMaterial color="#4a7c3a" roughness={1} flatShading />
          </mesh>
          <mesh position={[0.5, 3.9, 0.2]} castShadow raycast={noRaycast}>
            <icosahedronGeometry args={[0.9, 1]} />
            <meshStandardMaterial color="#5a8d45" roughness={1} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ── the house ─────────────────────────────────────────────────────────

export default function HouseModel({ params, materials, selected = null, onSelect }) {
  const L = useMemo(() => computeLayout(params), [params]);
  const [hovered, setHovered] = useState(null);
  const ctx = useMemo(() => ({ materials, selected, hovered, setHovered, onSelect }), [materials, selected, hovered, onSelect]);
  useEffect(() => () => { document.body.style.cursor = ''; }, []);

  return (
    <Ctx.Provider value={ctx}>
      <group name="house" position={[-L.center.x, 0, 0]}>
        <Ground L={L} />
        <SBox s="foundation" size={[L.W + 0.16, BASE_H, L.D + 0.16]} position={[0, BASE_H / 2, 0]} />
        {Object.values(L.walls).map((w) => <Facade key={w.id} wall={w} />)}
        <Roof L={L} />
        <Porch L={L} />
        <Garage L={L} />
        {L.driveway && <Slab s="driveway" x={L.driveway.x} z0={L.driveway.z0} z1={L.driveway.z1} w={L.driveway.w} />}
        <Slab s="path" x={L.path.x} z0={L.path.z0} z1={L.path.z1} w={L.path.w} />
        {L.fence.enabled && <Fence L={L} />}
        {params.landscaping && <Landscaping L={L} />}
      </group>
    </Ctx.Provider>
  );
}
