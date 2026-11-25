import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';

/** Helpers shared by the interior and exterior 3D scenes (must be rendered inside a <Canvas>). */

/** smoothly flies the camera to a new view whenever `goal` changes */
export function CameraRig({ goal, controlsRef }) {
  const { camera } = useThree();
  const anim = useRef(null);

  useEffect(() => {
    if (!goal) return;
    const c = controlsRef.current;
    anim.current = {
      t: 0,
      from: camera.position.clone(),
      to: new THREE.Vector3(...goal.pos),
      fromT: c ? c.target.clone() : new THREE.Vector3(),
      toT: new THREE.Vector3(...goal.target),
    };
  }, [goal, camera, controlsRef]);

  useFrame((_, dt) => {
    const a = anim.current;
    if (!a) return;
    a.t = Math.min(1, a.t + dt / 0.9);
    const e = 1 - Math.pow(1 - a.t, 3);
    camera.position.lerpVectors(a.from, a.to, e);
    const c = controlsRef.current;
    if (c) { c.target.lerpVectors(a.fromT, a.toT, e); c.update(); } else camera.lookAt(a.toT);
    if (a.t >= 1) anim.current = null;
  });
  return null;
}

/** exposes image capture to the page (thumbnail for saving, PNG download) */
export function Bridge({ apiRef }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    apiRef.current = {
      capture: ({ width, height, type = 'image/png', quality = 0.92 } = {}) => {
        // render once without the selection glow so saved images show the real materials
        const saved = [];
        scene.traverse((o) => {
          if (o.isMesh && o.material && 'emissiveIntensity' in o.material) { saved.push([o.material, o.material.emissiveIntensity]); o.material.emissiveIntensity = 0; }
        });
        gl.render(scene, camera);
        const src = gl.domElement;
        let url;
        if (!width) {
          url = src.toDataURL(type, quality);
        } else {
          const out = document.createElement('canvas');
          out.width = width; out.height = height || Math.round((width * src.height) / src.width);
          const s = Math.max(out.width / src.width, out.height / src.height);
          const dw = src.width * s; const dh = src.height * s;
          out.getContext('2d').drawImage(src, (out.width - dw) / 2, (out.height - dh) / 2, dw, dh);
          url = out.toDataURL(type, quality);
        }
        saved.forEach(([m, v]) => { m.emissiveIntensity = v; });
        return url;
      },
    };
    return () => { apiRef.current = null; };
  }, [gl, scene, camera, apiRef]);
  return null;
}
