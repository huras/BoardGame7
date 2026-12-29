import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";

/** Modelos de animais com altura unitária, virados para +x. */

function pecas() {
  const c = criarConstrutor({ uv: false });
  const esfera = new THREE.SphereGeometry(1, 14, 10);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  return {
    c,
    bola(pos, raio, k = [1, 1, 1], giro = [0, 0, 0]) {
      q.setFromEuler(e.set(...giro));
      m.compose(p.set(...pos), q, s.set(...raio));
      c.anexar(esfera, m, { k });
    },
    membro(pts, r0, r1, k = [1, 1, 1], lados = 8) {
      const curva = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a)));
      const amostras = curva.getPoints(Math.max(4, pts.length * 3)).map((v) => [v.x, v.y, v.z]);
      c.tubo(amostras, amostras.map((_, i) => r0 + ((r1 - r0) * i) / (amostras.length - 1)), lados, { k });
    },
    fim() {
      esfera.dispose();
      return c.geometria();
    },
  };
}

export function geometriaElefante() {
  const f = pecas();
  f.bola([0, 0.62, 0], [0.48, 0.3, 0.27]);
  f.bola([0.2, 0.7, 0], [0.28, 0.28, 0.26]);
  f.bola([-0.25, 0.64, 0], [0.28, 0.27, 0.25]);
  f.bola([0.5, 0.72, 0], [0.2, 0.22, 0.18]);
  for (const l of [-1, 1]) {
    f.bola([0.42, 0.7, l * 0.2], [0.16, 0.24, 0.03], [0.9, 0.9, 0.9], [0, l * 0.5, 0]);
    for (const x of [-0.28, 0.24]) f.membro([[x, 0.55, l * 0.13], [x + 0.01, 0.28, l * 0.14], [x + 0.02, 0, l * 0.14]], 0.1, 0.085);
    f.membro([[0.62, 0.58, l * 0.07], [0.72, 0.45, l * 0.08], [0.82, 0.48, l * 0.07]], 0.025, 0.008, [2.5, 2.5, 2.3], 5);
  }
  f.membro([[0.64, 0.7, 0], [0.72, 0.45, 0], [0.74, 0.2, 0], [0.8, 0.08, 0]], 0.08, 0.035);
  f.membro([[-0.48, 0.7, 0], [-0.55, 0.5, 0], [-0.54, 0.35, 0]], 0.02, 0.01, [1, 1, 1], 4);
  return f.fim();
}

export function geometriaGirafa() {
  const f = pecas();
  f.bola([0, 0.5, 0], [0.2, 0.1, 0.08], [1, 1, 1], [0, 0, 0.25]);
  for (const l of [-1, 1]) {
    f.membro([[0.13, 0.5, l * 0.05], [0.14, 0.25, l * 0.05], [0.15, 0, l * 0.05]], 0.03, 0.016, [1, 1, 1], 6);
    f.membro([[-0.14, 0.46, l * 0.05], [-0.17, 0.24, l * 0.05], [-0.15, 0, l * 0.05]], 0.035, 0.016, [1, 1, 1], 6);
  }
  f.membro([[0.12, 0.55, 0], [0.2, 0.75, 0], [0.26, 0.93, 0]], 0.065, 0.03);
  f.bola([0.3, 0.95, 0], [0.07, 0.03, 0.03], [1, 1, 1], [0, 0, -0.3]);
  for (const l of [-1, 1]) f.membro([[0.27, 0.97, l * 0.015], [0.26, 1.02, l * 0.02]], 0.008, 0.006, [1, 1, 1], 4);
  f.membro([[-0.19, 0.48, 0], [-0.22, 0.3, 0]], 0.01, 0.006, [1, 1, 1], 4);
  return f.fim();
}

export function geometriaAntilope() {
  const f = pecas();
  f.bola([0, 0.6, 0], [0.34, 0.14, 0.12]);
  for (const l of [-1, 1]) {
    for (const x of [-0.24, 0.24]) f.membro([[x, 0.55, l * 0.07], [x + 0.01, 0.28, l * 0.07], [x, 0, l * 0.07]], 0.04, 0.02, [1, 1, 1], 6);
    f.membro([[0.46, 0.98, l * 0.03], [0.4, 1.15, l * 0.06], [0.36, 1.25, l * 0.05]], 0.015, 0.005, [1, 1, 1], 4);
  }
  f.membro([[0.26, 0.64, 0], [0.38, 0.8, 0], [0.44, 0.92, 0]], 0.09, 0.05);
  f.bola([0.5, 0.92, 0], [0.11, 0.05, 0.05], [1, 1, 1], [0, 0, -0.4]);
  return f.fim();
}
