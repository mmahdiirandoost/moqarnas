import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Sky, Environment, Lightformer } from '@react-three/drei';
import HouseModel from './HouseModel';
import { sunVectorFacing, sunIntensity } from './views';
import { CameraRig, Bridge } from '../studio3d/sceneTools';

/**
 * The 3D viewport: React Three Fiber canvas + Drei helpers
 * (OrbitControls, procedural Sky, procedural Environment with Lightformers for reflections).
 * Nothing is downloaded at runtime — sky, lighting and textures are all generated.
 */

export default function Scene({ params, materials, selected, onSelect, viewGoal, apiRef, controlsRef }) {
  const sun = sunVectorFacing(params.timeOfDay, params.facing);
  const intensity = sunIntensity(params.timeOfDay);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [20, 11, 24], fov: 38, near: 0.1, far: 600 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onPointerMissed={() => onSelect && onSelect(null)}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <fog attach="fog" args={['#d5e4f0', 70, 150]} />
      <Sky distance={4500} sunPosition={sun.map((v) => v * 100)} turbidity={5} rayleigh={1.6} mieCoefficient={0.005} mieDirectionalG={0.8} />

      <hemisphereLight args={['#c4dcff', '#7d8c5c', 0.55]} />
      <directionalLight
        castShadow
        position={sun.map((v) => v * 45)}
        intensity={intensity}
        color={params.timeOfDay < 8 || params.timeOfDay > 18 ? '#ffd9b0' : '#fffaf0'}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-24} shadow-camera-right={24} shadow-camera-top={24} shadow-camera-bottom={-24}
        shadow-camera-near={1} shadow-camera-far={140}
        shadow-bias={-0.0004} shadow-normalBias={0.04}
      />

      {/* procedural reflections for glass and metal — no HDR download */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={1.6} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[40, 40, 1]} color="#d6e8ff" />
        <Lightformer form="rect" intensity={1.1} position={[-18, 5, 10]} rotation-y={Math.PI / 2} scale={[24, 7, 1]} color="#fff2dc" />
        <Lightformer form="rect" intensity={0.8} position={[18, 5, -10]} rotation-y={-Math.PI / 2} scale={[24, 7, 1]} color="#dbeafe" />
      </Environment>

      <Suspense fallback={null}>
        <HouseModel params={params} materials={materials} selected={selected} onSelect={onSelect} />
      </Suspense>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={[0, 3, 0]}
        enableDamping
        dampingFactor={0.08}
        minDistance={6}
        maxDistance={70}
        maxPolarAngle={Math.PI / 2 - 0.03}
      />
      <CameraRig goal={viewGoal} controlsRef={controlsRef} />
      <Bridge apiRef={apiRef} />
    </Canvas>
  );
}
