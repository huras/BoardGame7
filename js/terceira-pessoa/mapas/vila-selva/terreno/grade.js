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

/** Eixo denso no trecho [a, b] e cada vez mais largo até `limite`. */
export function eixoVariavel(a, b, passo, limite, crescimento = 1.18, maximo = 14) {
  const meio = [];
  for (let v = a; v < b - 1e-6; v += passo) meio.push(v);
  meio.push(b);
  const lado = (ini, fim, sinal) => {
    const r = [];
    let v = ini;
    let s = passo;
    while ((fim - v) * sinal > 0) {
      s = Math.min(maximo, s * crescimento);
      v += s * sinal;
      if ((fim - v) * sinal < 0) v = fim;
      r.push(v);
    }
    return r;
  };
  return [...lado(a, limite[0], -1).reverse(), ...meio, ...lado(b, limite[1], 1)];
}
