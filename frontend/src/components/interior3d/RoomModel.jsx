import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { computeRoomLayout, wallOutlinePoints, SKIRTING_H } from './layout';
import { getMaterial, DEFAULT_MATERIALS } from './catalog';
import { getFurniture } from './furniture';
import { heightRange } from './rooms';
import { getTexture } from '../exterior3d/textures';
import { metricBox } from '../exterior3d/geometry';
import FurnitureModel, { SelectionBox } from './FurnitureModel';

/**
 * The room, built from react-three-fiber primitives.
 * Every finish mesh is tagged with its surface (mesh.name = "surface:<id>") and every piece of
 * furniture with its id (group.name = "item:<uid>"). Walls between the camera and the room are
 * cut away automatically so the room can be seen from any side.
 */

const Ctx = createContext(null);
const ORIGIN = [0, 0, 0];
const noRaycast = () => null;
const HIDDEN_LAYER = 1;

function useGeo(factory, deps) {
  // (deps are the primitive values below, not the array identity)
  const g = useMemo(factory, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

/** wall slab with a notch for every door and a hole for every window (local x along the wall, y up, depth +z) */
function wallGeometry(span, H, openings, T) {
  const shape = new THREE.Shape(wallOutlinePoints(span, H, openings).map(([x, y]) => new THREE.Vector2(x, y)));
  openings.filter((o) => o.y0 > 0.001).forEach((o) => {
    const hole = new THREE.Path();
    hole.moveTo(o.cx - o.w / 2, o.y0);
    hole.lineTo(o.cx + o.w / 2, o.y0);
    hole.lineTo(o.cx + o.w / 2, o.y0 + o.h);
    hole.lineTo(o.cx - o.w / 2, o.y0 + o.h);
    hole.lineTo(o.cx - o.w / 2, o.y0);
    shape.holes.push(hole);
  });
  return new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
}

/** horizontal plane w x d with metric UVs; faces up (floor) or down (ceiling) */
function flatPlane(w, d, down) {
  const g = new THREE.PlaneGeometry(w, d);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
  uv.needsUpdate = true;
  g.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
  return g;
}

// ── surfaces ──────────────────────────────────────────────────────────

function SurfaceMaterial({ id }) {
  const { materials, selected, hovered } = useContext(Ctx);
  const spec = materials[id] || DEFAULT_MATERIALS[id];
  const def = getMaterial(spec.material) || getMaterial(DEFAULT_MATERIALS[id].material);
  const tint = def.tintable ? spec.tint : '';
  const map = useMemo(() => getTexture(def, tint), [def, tint]);
  const on = selected && selected.kind === 'surface' && selected.id === id;
  const glow = on ? 0.08 : hovered === `surface:${id}` ? 0.035 : 0;
  return (
    <meshStandardMaterial
      map={map} color={map ? '#ffffff' : (tint || def.base)} roughness={def.rough} metalness={def.metal}
      bumpMap={map && def.bump ? map : null} bumpScale={(def.bump || 0) * 0.4}
      emissive="#7c3aed" emissiveIntensity={glow}
    />
  );
}

function Surf({ s, geometry, position, rotation, castShadow = true, receiveShadow = true }) {
  const ctx = useContext(Ctx);
  const key = `surface:${s}`;
  return (
    <mesh
      name={key} geometry={geometry} position={position} rotation={rotation}
      castShadow={castShadow} receiveShadow={receiveShadow}
      onClick={(e) => { e.stopPropagation(); if (ctx.onSelect) ctx.onSelect({ kind: 'surface', id: s, roomId: ctx.roomId }); }}
      onPointerOver={(e) => { e.stopPropagation(); ctx.setHovered(key); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { ctx.setHovered(null); document.body.style.cursor = ''; }}
    >
      <SurfaceMaterial id={s} />
    </mesh>
  );
}

function SBox({ s, size, position, rotation }) {
  const geo = useGeo(() => metricBox(size[0], size[1], size[2]), [size[0], size[1], size[2]]);
  return <Surf s={s} geometry={geo} position={position} rotation={rotation} />;
}

// ── walls ─────────────────────────────────────────────────────────────

function WindowUnit({ o, T }) {
  const ft = 0.06; const e = 0.004;
  const glass = useGeo(() => new THREE.PlaneGeometry(o.w - 2 * ft, o.h - 2 * ft), [o.w, o.h]);
  const w = o.w - 2 * e; const h = o.h - 2 * e; const zc = -T / 2;
  return (
    <group position={[o.cx, o.y0, 0]}>
      <SBox s="windows" size={[w, ft, 0.08]} position={[0, e + ft / 2, zc]} />
      <SBox s="windows" size={[w, ft, 0.08]} position={[0, o.h - e - ft / 2, zc]} />
      <SBox s="windows" size={[ft, h, 0.08]} position={[-o.w / 2 + e + ft / 2, o.h / 2, zc]} />
      <SBox s="windows" size={[ft, h, 0.08]} position={[o.w / 2 - e - ft / 2, o.h / 2, zc]} />
      {o.w > 1.3 && <SBox s="windows" size={[0.05, h, 0.06]} position={[0, o.h / 2, zc]} />}
      <SBox s="windows" size={[o.w + 0.1, 0.035, T / 2 + 0.06]} position={[0, -0.0175, -T / 4 + 0.03]} />
      <mesh geometry={glass} position={[0, o.h / 2, zc]} raycast={noRaycast}>
        <meshPhysicalMaterial color="#cfe6f2" transparent opacity={0.18} roughness={0.05} metalness={0} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

function DoorUnit({ o, T }) {
  const leafH = o.h - 0.02;
  return (
    <group position={[o.cx, 0, 0]}>
      {o.leaf !== false && <SBox s="door" size={[o.w - 0.06, leafH, 0.04]} position={[0, leafH / 2, -T / 2]} />}
      <SBox s="door" size={[0.07, o.h + 0.07, 0.02]} position={[-o.w / 2 - 0.015, (o.h + 0.07) / 2, 0.01]} />
      <SBox s="door" size={[0.07, o.h + 0.07, 0.02]} position={[o.w / 2 + 0.015, (o.h + 0.07) / 2, 0.01]} />
      <SBox s="door" size={[o.w + 0.1, 0.07, 0.02]} position={[0, o.h + 0.035, 0.01]} />
      {o.leaf !== false && (
        <mesh position={[o.w / 2 - 0.12, 1.02, -T / 2 + 0.05]} raycast={noRaycast}>
          <boxGeometry args={[0.12, 0.02, 0.03]} />
          <meshStandardMaterial color="#c8c9cb" metalness={0.9} roughness={0.3} />
        </mesh>
      )}
    </group>
  );
}

/** one wall in its own frame (local +z points into the room); hidden when the camera is outside it */
function Wall({ wall, L, registerWall }) {
  const ref = useRef(null);
  const geo = useGeo(() => wallGeometry(wall.geoSpan, L.H, wall.openings, L.T), [wall, L.H, L.T]);
  useEffect(() => registerWall(wall.id, ref.current, wall), [registerWall, wall]);
  return (
    <group ref={ref} name={`wall:${wall.id}`} position={wall.frame.pos} rotation={[0, wall.frame.rotY, 0]}>
      <Surf s={wall.surface} geometry={geo} position={[0, 0, -L.T]} />
      {wall.openings.map((o, i) => (o.kind === 'door' ? <DoorUnit key={i} o={o} T={L.T} /> : <WindowUnit key={i} o={o} T={L.T} />))}
      {L.skirting.filter((k) => k.wall === wall.id).map((k, i) => (
        <SBox key={`s${i}`} s="skirting" size={[k.x1 - k.x0, SKIRTING_H, 0.016]} position={[(k.x0 + k.x1) / 2, SKIRTING_H / 2, 0.008]} />
      ))}
      {L.tiles.filter((t) => t.wall === wall.id).map((t, i) => (
        <SBox key={`t${i}`} s="backsplash" size={[t.x1 - t.x0, t.y1 - t.y0, 0.012]} position={[(t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, 0.006]} />
      ))}
    </group>
  );
}

/** cuts away every wall whose outside faces the camera (moved to a layer that is neither drawn nor clickable) */
function Cutaway({ walls, ceiling, H, offset }) {
  const state = useRef({});
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    Object.values(walls.current).forEach(({ obj, wall }) => {
      if (!obj) return;
      const [nx, , nz] = wall.normal; const px = wall.frame.pos[0] + offset[0]; const pz = wall.frame.pos[2] + offset[2];
      v.set(camera.position.x - px, 0, camera.position.z - pz);
      const hide = v.x * nx + v.z * nz > 0.05;
      if (state.current[wall.id] !== hide) {
        state.current[wall.id] = hide;
        obj.traverse((o) => (hide ? o.layers.set(HIDDEN_LAYER) : o.layers.set(0)));
      }
    });
    const c = ceiling.current;
    if (c) {
      const hide = camera.position.y > H - 0.05;
      if (state.current.ceiling !== hide) { state.current.ceiling = hide; c.traverse((o) => o.layers.set(hide ? HIDDEN_LAYER : 0)); }
    }
  });
  return null;
}

// ── furniture ─────────────────────────────────────────────────────────

const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();

function Piece({ p, def, H }) {
  const ctx = useContext(Ctx);
  const controls = useThree((s) => s.controls);
  const drag = useRef(null);
  const [y0] = heightRange(def, H);
  const isSel = ctx.selected && ctx.selected.kind === 'item' && ctx.selected.uid === p.uid;
  const isHover = ctx.hovered === `item:${p.uid}`;

  const planeHit = (ray, y) => {
    floorPlane.constant = -y;
    return ray.intersectPlane(floorPlane, hitPoint) ? hitPoint : null;
  };

  return (
    <group
      name={`item:${p.uid}`}
      position={[p.x, y0, p.z]}
      rotation={[0, (p.rot * Math.PI) / 180, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (ctx.onSelect) ctx.onSelect({ kind: 'item', uid: p.uid, roomId: ctx.roomId });
        if (!ctx.onMoveItem || e.button !== 0) return;
        const hit = planeHit(e.ray, y0);
        if (!hit) return;
        drag.current = { dx: p.x - hit.x, dz: p.z - hit.z, y: y0 };   // offsets cancel the room's place in the home
        e.target.setPointerCapture(e.pointerId);
        if (controls) controls.enabled = false;
        document.body.style.cursor = 'grabbing';
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        e.stopPropagation();
        const hit = planeHit(e.ray, drag.current.y);
        if (hit) ctx.onMoveItem(p.uid, hit.x + drag.current.dx, hit.z + drag.current.dz);
      }}
      onPointerUp={(e) => {
        if (!drag.current) return;
        drag.current = null;
        e.target.releasePointerCapture(e.pointerId);
        if (controls) controls.enabled = true;
        document.body.style.cursor = '';
        if (ctx.onMoveEnd) ctx.onMoveEnd(p.uid);
      }}
      onClick={(e) => e.stopPropagation()}            // the floor behind must not take the click
      onPointerOver={(e) => { e.stopPropagation(); ctx.setHovered(`item:${p.uid}`); if (!drag.current) document.body.style.cursor = 'grab'; }}
      onPointerOut={() => { ctx.setHovered(null); if (!drag.current) document.body.style.cursor = ''; }}
    >
      <FurnitureModel def={def} tint={p.tint} lit={ctx.lightsOn} />
      {(isSel || isHover) && <SelectionBox size={def.mount === 'ceiling' ? [def.size[0], def.size[1], def.size[2] + 0.45] : def.size} color={isSel ? '#7c3aed' : '#c4b5fd'} />}
      {def.model === 'pendant' && ctx.lightsOn && <pointLight position={[0, 0.02, 0]} intensity={2.2} distance={6} decay={1.6} color="#ffe2b8" />}
      {def.model === 'floorLamp' && ctx.lightsOn && <pointLight position={[0, def.size[2] - 0.2, 0]} intensity={1.4} distance={4} decay={1.6} color="#ffe2b8" />}
    </group>
  );
}

// ── the room ──────────────────────────────────────────────────────────

export default function RoomModel({ room, selected = null, onSelect, onMoveItem, onMoveEnd, offset = ORIGIN }) {
  const L = useMemo(() => computeRoomLayout(room.params, room.type, room.links), [room.params, room.type, room.links]);
  const [hovered, setHovered] = useState(null);
  const lightsOn = room.params.lightsOn;
  const ctx = useMemo(
    () => ({ materials: room.materials, selected, hovered, setHovered, onSelect, onMoveItem, onMoveEnd, lightsOn, roomId: room.id }),
    [room.materials, selected, hovered, onSelect, onMoveItem, onMoveEnd, lightsOn, room.id],
  );
  useEffect(() => () => { document.body.style.cursor = ''; }, []);

  const walls = useRef({});
  const ceiling = useRef(null);
  const registerWall = useMemo(() => (id, obj, wall) => { walls.current[id] = { obj, wall }; }, []);
  const floorGeo = useGeo(() => flatPlane(L.W, L.L, false), [L.W, L.L]);
  const ceilGeo = useGeo(() => flatPlane(L.W, L.L, true), [L.W, L.L]);

  return (
    <Ctx.Provider value={ctx}>
      <group name={`room:${room.id}`} position={offset}>
        <Surf s="floor" geometry={floorGeo} position={[0, 0.001, 0]} castShadow={false} />
        <group ref={ceiling}>
          <Surf s="ceiling" geometry={ceilGeo} position={[0, L.H, 0]} castShadow={false} />
        </group>
        {Object.values(L.walls).map((w) => <Wall key={w.id} wall={w} L={L} registerWall={registerWall} />)}
        {room.furniture.map((p) => {
          const def = getFurniture(p.item);
          return def ? <Piece key={p.uid} p={p} def={def} H={L.H} /> : null;
        })}
        <Cutaway walls={walls} ceiling={ceiling} H={L.H} offset={offset} />
      </group>
    </Ctx.Provider>
  );
}
