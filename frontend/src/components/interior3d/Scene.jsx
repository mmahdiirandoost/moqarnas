import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, Environment, Lightformer } from '@react-three/drei';
import RoomModel from './RoomModel';
import { homeBounds, roomOffset } from './plan';
import { roomSunVector, daylight } from './views';
import { sunIntensity } from '../exterior3d/views';
import { CameraRig, Bridge } from '../studio3d/sceneTools';

const WALK_KEYS = {
  w: [1, 0], arrowup: [1, 0], s: [-1, 0], arrowdown: [-1, 0], a: [0, -1], arrowleft: [0, -1], d: [0, 1], arrowright: [0, 1],
};

/**
 * Walk-through: W A S D / arrow keys move the eye (and what it looks at) across the floor at eye height,
 * dragging still looks around. The walk is kept inside `bounds` (room or home, in world metres).
 */
export function WalkControls({ enabled, bounds, speed = 1.6 }) {
  const keys = useRef({});
  const controls = useThree((st) => st.controls);
  const camera = useThree((st) => st.camera);
  const dir = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    if (!enabled) { keys.current = {}; return undefined; }
    const typing = (e) => /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '');
    const down = (e) => { const k = e.key.toLowerCase(); if (WALK_KEYS[k] && !typing(e) && !e.ctrlKey && !e.metaKey) { keys.current[k] = true; if (k.startsWith('arrow')) e.preventDefault(); } };
    const up = (e) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); keys.current = {}; };
  }, [enabled]);
  useFrame((_, dt) => {
    if (!enabled || !controls) return;
    let f = 0; let r = 0;
    Object.entries(keys.current).forEach(([k, on]) => { if (on && WALK_KEYS[k]) { f += WALK_KEYS[k][0]; r += WALK_KEYS[k][1]; } });
    if (!f && !r) return;
    dir.subVectors(controls.target, camera.position).setY(0);
    if (dir.lengthSq() < 1e-6) return;
    dir.normalize();
    const mx = (dir.x * f - dir.z * r); const mz = (dir.z * f + dir.x * r);
    const len = Math.hypot(mx, mz) || 1;
    const step = Math.min(dt, 0.1) * speed;
    const nx = Math.min(bounds.x1, Math.max(bounds.x0, camera.position.x + (mx / len) * step));
    const nz = Math.min(bounds.z1, Math.max(bounds.z0, camera.position.z + (mz / len) * step));
    controls.target.x += nx - camera.position.x; controls.target.z += nz - camera.position.z;
    camera.position.x = nx; camera.position.z = nz;
    controls.update();
  });
  return null;
}

const CAMERA = { position: [8, 8, 10], fov: 40, near: 0.035, far: 400 };

function InteriorLens({ eyeView }) {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.fov = eyeView ? 53 : 40;
    camera.updateProjectionMatrix();
  }, [camera, eyeView]);
  return null;
}

/** camera-sized "room" for the whole home: its bounds and tallest ceiling */
export function homeViewParams(rooms) {
  const b = homeBounds(rooms);
  return { width: b.w, length: b.d, height: Math.max(...rooms.map((r) => r.params.height)) };
}

/**
 * The interior 3D viewport — same stack as the exterior designer: React Three Fiber + Drei
 * (OrbitControls, procedural Sky seen through the windows, procedural Environment for reflections).
 * Daylight follows the time of day; the room lights and lamps switch on with `lightsOn`.
 *
 * scope 'room': only the active room, centred.  scope 'home': every room in its place on the floor plan.
 * rooms carry their `links` (doorways between connected rooms) from plan.withLinks().
 */
export default function Scene({ rooms, activeId, scope = 'room', selected, onSelect, onMoveItem, onMoveEnd, viewGoal, apiRef, controlsRef, walk = false }) {
  const room = rooms.find((r) => r.id === activeId) || rooms[0];
  const { params } = room;
  const home = scope === 'home';
  const bounds = home ? homeBounds(rooms) : null;
  const R = home ? Math.max(bounds.w, bounds.d) : Math.max(params.width, params.length);
  const day = daylight(params.timeOfDay);
  const sun = roomSunVector(params.timeOfDay);
  const warm = params.timeOfDay < 8 || params.timeOfDay > 18;
  const eyeView = viewGoal?.name === 'eye';
  const [eyeX, , eyeZ] = home && eyeView ? roomOffset(room, bounds) : [0, 0, 0];
  const cameraGoal = useMemo(() => {
    if (!viewGoal || (!eyeX && !eyeZ)) return viewGoal;
    const translate = ([x, y, z]) => [x + eyeX, y, z + eyeZ];
    return { ...viewGoal, pos: translate(viewGoal.pos), target: translate(viewGoal.target) };
  }, [viewGoal, eyeX, eyeZ]);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={CAMERA}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onPointerMissed={() => onSelect && onSelect(null)}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <color attach="background" args={[day > 0.2 ? '#e2e5e7' : '#22252c']} />
      {day > 0.2 && <Sky distance={4500} sunPosition={sun.map((v) => v * 100)} turbidity={4} rayleigh={1.4} mieCoefficient={0.005} mieDirectionalG={0.8} />}

      <hemisphereLight args={['#f0f4fa', '#a39887', 0.16 + 0.34 * day]} />
      <directionalLight
        castShadow
        position={sun.map((v) => v * 30)}
        intensity={sunIntensity(params.timeOfDay) * day * 0.9}
        color={warm ? '#ffd9b0' : '#fffaf0'}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-R} shadow-camera-right={R} shadow-camera-top={R} shadow-camera-bottom={-R}
        shadow-camera-far={Math.max(90, R * 6)}
        shadow-camera-near={1}
        shadow-bias={-0.00012} shadow-normalBias={0.012}
      />
      {(home ? rooms : [room]).filter((r) => r.params.lightsOn).map((r) => {
        const o = home ? roomOffset(r, bounds) : [0, 0, 0];
        const rr = Math.max(r.params.width, r.params.length);
        return <pointLight key={r.id} position={[o[0], r.params.height - 0.25, o[2]]} intensity={day > 0.5 ? 6 : 16} distance={rr * 2.2} decay={2} color="#ffe6c4" />;
      })}

      <Environment resolution={128} frames={1} environmentIntensity={0.22 + 0.38 * day}>
        <Lightformer form="rect" intensity={1.3} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} color="#f4f1ea" />
        <Lightformer form="rect" intensity={0.9} position={[-10, 3, -6]} rotation-y={Math.PI / 2} scale={[14, 5, 1]} color="#fff2dc" />
        <Lightformer form="rect" intensity={0.6} position={[10, 3, 6]} rotation-y={-Math.PI / 2} scale={[14, 5, 1]} color="#dbeafe" />
      </Environment>

      {/* the ground around the room, seen through windows and from above */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color={day > 0.2 ? '#bcbab3' : '#303137'} roughness={1} />
      </mesh>

      <Suspense fallback={null}>
        {home
          ? rooms.map((r) => (
            <RoomModel
              key={r.id} room={r} offset={roomOffset(r, bounds)} selected={r.id === room.id ? selected : null}
              onSelect={onSelect} onMoveItem={onMoveItem} onMoveEnd={onMoveEnd}
            />
          ))
          : <RoomModel room={room} selected={selected} onSelect={onSelect} onMoveItem={onMoveItem} onMoveEnd={onMoveEnd} />}
      </Suspense>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={[0, 1, 0]}
        enableDamping
        dampingFactor={0.08}
        minDistance={0.3}
        maxDistance={home ? Math.max(45, R * 3) : 45}
        maxPolarAngle={eyeView ? Math.PI * 0.75 : Math.PI / 2 - 0.02}
        enablePan={!eyeView}
      />
      <InteriorLens eyeView={eyeView} />
      <CameraRig goal={cameraGoal} controlsRef={controlsRef} />
      <WalkControls
        enabled={walk}
        bounds={home
          ? { x0: -bounds.w / 2 + 0.3, x1: bounds.w / 2 - 0.3, z0: -bounds.d / 2 + 0.3, z1: bounds.d / 2 - 0.3 }
          : { x0: -params.width / 2 + 0.3, x1: params.width / 2 - 0.3, z0: -params.length / 2 + 0.3, z1: params.length / 2 - 0.3 }}
      />
      <Bridge apiRef={apiRef} />
    </Canvas>
  );
}
