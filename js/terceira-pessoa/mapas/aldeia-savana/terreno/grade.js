import * as THREE from "three";

/** Malha de uma grade. Com i em +X e j em +Z, `inverter` deixa a face para cima. */
export function malhaDeGrade(nx, ny, ponto, inverter = true) {
  const pos = new Float32Array(nx * ny * 3);
  const p = [0, 0, 0];
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      ponto(i, j, p);
      pos.set(p, (j * nx + i) * 3);
    }
  }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let k = 0;
  for (let j = 0; j < ny - 1; j += 1) {
    for (let i = 0; i < nx - 1; i += 1) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      if (inverter) idx.set([a, c, b, b, c, d], k);
      else idx.set([a, b, c, b, d, c], k);
      k += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}
