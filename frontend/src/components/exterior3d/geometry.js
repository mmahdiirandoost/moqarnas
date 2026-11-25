import * as THREE from 'three';

/**
 * Geometry helpers. All UVs are in METRES, so one texture tile always covers the same
 * real-world size (set in the catalogue) — brick stays brick-sized on any wall.
 */

/** a box whose UVs are scaled to the real size of each face */
export function metricBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // px, nx, py, ny, pz, nz
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * dims[f][0], uv.getY(idx) * dims[f][1]);
    }
  }
  uv.needsUpdate = true;
  return g;
}

/** horizontal ground plane (w along x, d along z) with metric UVs */
export function groundPlane(w, d) {
  const g = new THREE.PlaneGeometry(w, d);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
  uv.needsUpdate = true;
  g.rotateX(-Math.PI / 2);
  return g;
}

/** flat convex polygon from 3D points; UVs are projected onto the face plane in metres */
export function polyFace(points) {
  const v = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const e1 = new THREE.Vector3().subVectors(v[1], v[0]);
  let n = new THREE.Vector3();
  for (let k = 2; k < v.length && n.lengthSq() < 1e-9; k++) {
    n = new THREE.Vector3().crossVectors(e1, new THREE.Vector3().subVectors(v[k], v[0]));
  }
  n.normalize();
  const uDir = e1.clone().normalize();
  const vDir = new THREE.Vector3().crossVectors(n, uDir).normalize();

  const pos = []; const uvs = [];
  for (let i = 1; i < v.length - 1; i++) {
    [0, i, i + 1].forEach((idx) => {
      const p = v[idx];
      pos.push(p.x, p.y, p.z);
      const rel = new THREE.Vector3().subVectors(p, v[0]);
      uvs.push(rel.dot(uDir), rel.dot(vDir));
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

const TOP_DROP = 0.03;

/** wall outline (counter-clockwise) with an optional door notch cut into the bottom edge */
export function wallOutline(profile, span, notch) {
  const s = span / 2;
  const pts = [[-s, 0]];
  if (notch) {
    pts.push([notch.cx - notch.w / 2, 0], [notch.cx - notch.w / 2, notch.h],
      [notch.cx + notch.w / 2, notch.h], [notch.cx + notch.w / 2, 0]);
  }
  pts.push([s, 0]);
  // sloped tops are kept TOP_DROP below the roof plane: a wall top that is coplanar with the roof
  // makes the GPU flicker between the two surfaces (z-fighting) along the gable ends
  if (profile.type === 'gable') pts.push([s, profile.h - TOP_DROP], [0, profile.h + profile.rise - TOP_DROP], [-s, profile.h - TOP_DROP]);
  else if (profile.type === 'slope') pts.push([s, profile.hEnd - TOP_DROP], [-s, profile.hStart - TOP_DROP]);
  else pts.push([s, profile.h], [-s, profile.h]);
  return pts;
}

/** extruded wall with real window openings and a door notch; depth runs along +z */
export function wallGeometry(span, profile, openings, thickness) {
  const door = openings.find((o) => o.y0 <= 0.001);
  const shape = new THREE.Shape(wallOutline(profile, span, door).map(([x, y]) => new THREE.Vector2(x, y)));
  openings.filter((o) => o !== door).forEach((o) => {
    const hole = new THREE.Path();
    hole.moveTo(o.cx - o.w / 2, o.y0);
    hole.lineTo(o.cx + o.w / 2, o.y0);
    hole.lineTo(o.cx + o.w / 2, o.y0 + o.h);
    hole.lineTo(o.cx - o.w / 2, o.y0 + o.h);
    hole.lineTo(o.cx - o.w / 2, o.y0);
    shape.holes.push(hole);
  });
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
}
