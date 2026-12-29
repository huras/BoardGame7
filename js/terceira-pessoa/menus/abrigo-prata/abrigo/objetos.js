import * as THREE from "three";
import { criarRuido } from "../../comum/ruido.js";
import { BANCADA, MONTE, alturaTerreno } from "../layout/layout-abrigo.js";
import { tabua, vara } from "./pecas.js";

function bancada(L) {
  const { x, z, rumo, largura: w, fundo: f, altura: h } = BANCADA;
  const c = Math.cos(rumo), sn = Math.sin(rumo);
  const M = (a, y, b) => [x + a * c + b * sn, y, z - a * sn + b * c];
  const tabuas = 5;
  for (let i = 0; i < tabuas; i += 1) {
    const b0 = -f / 2 + (f * i) / tabuas;
    tabua(L, M, [-w / 2 - L.s() * 0.05, h - 0.04, b0 + 0.004], [w / 2 + L.s() * 0.05, h, b0 + f / tabuas - 0.004], 1.15);
  }
  for (const a of [-w / 2 + 0.12, w / 2 - 0.12]) {
    tabua(L, M, [a - 0.04, h - 0.09, -f / 2 + 0.03], [a + 0.04, h - 0.04, f / 2 - 0.03], 0.9);
    for (const b of [-f / 2 + 0.08, f / 2 - 0.08]) vara(L, M(a * 1.03, -0.05, b * 1.1), M(a, h - 0.06, b), 0.04, { curva: 0.01, afina: 1 });
    vara(L, M(a, 0.25, -f / 2 + 0.08), M(a, 0.25, f / 2 - 0.08), 0.02, { afina: 1 });
  }
  vara(L, M(-w / 2 + 0.12, 0.25, 0), M(w / 2 - 0.12, 0.25, 0), 0.022, { afina: 1 });

  // Rolo de corda torcida sobre o tampo.
  const pts = [];
  const voltas = 9, n = voltas * 28, fio = 0.011;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, ang = t * voltas * Math.PI * 2;
    const r = 0.13 + Math.sin(t * 17) * 0.03 + Math.sin(ang * 0.37) * 0.015;
    const y = h + fio + t * 0.07 + Math.sin(ang * 2 + t * 9) * 0.012;
    pts.push(M(-0.3 + Math.cos(ang) * r * 1.25 + Math.sin(t * 11) * 0.03, Math.max(h + fio, y), Math.sin(ang) * r));
  }
  const fim = pts[pts.length - 1];
  for (let i = 1; i <= 12; i += 1) {
    const t = i / 12;
    const alvo = M(-0.05 + t * 0.25, h + fio, 0.12 + Math.sin(t * 5) * 0.06);
    const k = Math.min(1, t * 2.5);
    pts.push(fim.map((v, j) => v + (alvo[j] - v) * (j === 1 ? Math.min(1, t * 3) : k)));
  }
  L.corda.tubo(pts, pts.map(() => fio), 9, { escalaUv: 6, deformar: (ang, t, ac) => 1 + Math.sin(ang * 3 + ac * 160) * 0.14 });
}

function monte(L) {
  const ruido = criarRuido(12);
  const { x, z, rx, rz, altura } = MONTE;
  const y0 = alturaTerreno(x, z);
  // Pilha de sacos de aniagem.
  const blocos = [[-0.45, 0.2, 0, 0.55, 0.24, 0.7], [0.5, 0.2, 0.15, 0.5, 0.24, 0.65], [-0.3, 0.55, -0.05, 0.5, 0.22, 0.6], [0.45, 0.52, 0.1, 0.42, 0.2, 0.55], [0.05, 0.85, 0, 0.45, 0.2, 0.55], [-0.2, 0.18, 1.0, 0.45, 0.2, 0.5]];
  for (const [bx, by, bz, sx, sy, sz] of blocos) {
    const geo = new THREE.SphereGeometry(1, 24, 16);
    geo.deleteAttribute("normal");
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 1) {
      v.fromBufferAttribute(p, i);
      const d = 1 + ruido.fbm(v.x * 1.2 + bx * 7 + by * 5 + v.y, v.z * 1.2 + v.y * 0.7, 2) * 0.12;
      v.set(Math.sign(v.x) * Math.abs(v.x) ** 0.7, v.y, Math.sign(v.z) * Math.abs(v.z) ** 0.7).multiplyScalar(d);
      p.setXYZ(i, x + (bx + v.x * sx) * rx, y0 + (by + v.y * sy) * altura, z + (bz + v.z * sz) * rz);
    }
    geo.computeVertexNormals();
    L.monte.anexar(geo, new THREE.Matrix4(), { k: (q) => { const k = 0.6 + 0.5 * Math.min(1, Math.max(0, (q[1] - y0) / altura)); return [k, k, k]; } });
    geo.dispose();
  }
}

export function construirObjetos(L) {
  bancada(L);
  monte(L);
}
