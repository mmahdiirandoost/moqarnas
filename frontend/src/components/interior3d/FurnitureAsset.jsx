import React, { Suspense, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';

const ASSETS = {
  sofa_2: { name: 'sofa_03', yaw: 0 },
  sofa_3: { name: 'sofa_03', yaw: 0 },
  coffee_table: { name: 'modern_coffee_table_01', yaw: Math.PI / 2 },
};

class AssetBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function TexturedMesh({ asset, size, tint }) {
  const base = process.env.PUBLIC_URL || '';
  const { scene } = useGLTF(`${base}/models/interior/${asset.name}/${asset.name}_1k.gltf`, false, false);

  const { model, materials, origin, scale } = useMemo(() => {
    const model = scene.clone(true);
    const rotation = new THREE.Group();
    rotation.rotation.y = asset.yaw;
    rotation.add(model);
    const bounds = new THREE.Box3().setFromObject(rotation);
    const centre = bounds.getCenter(new THREE.Vector3());
    const extent = bounds.getSize(new THREE.Vector3());
    const [width, depth, height] = size;
    const scale = [width / extent.x, height / extent.y, depth / extent.z];
    const origin = [-centre.x, -bounds.min.y, -centre.z];
    const materials = new Map();
    const colour = tint ? new THREE.Color(tint) : null;
    model.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (!colour) return;
      const recolour = (material) => {
        if (!materials.has(material)) {
          const copy = material.clone();
          copy.color.multiply(colour);
          materials.set(material, copy);
        }
        return materials.get(material);
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(recolour) : recolour(mesh.material);
    });
    return { model, materials, origin, scale };
  }, [scene, asset, size, tint]);

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  return (
    <group scale={scale}>
      <group position={origin}>
        <group rotation-y={asset.yaw}><primitive object={model} /></group>
      </group>
    </group>
  );
}

export default function FurnitureAsset({ def, tint, fallback }) {
  const asset = ASSETS[def.id];
  if (!asset) return fallback;
  return (
    <AssetBoundary key={def.id} fallback={fallback}>
      <Suspense fallback={fallback}>
        <TexturedMesh asset={asset} size={def.size} tint={def.tintable ? tint : ''} />
      </Suspense>
    </AssetBoundary>
  );
}
