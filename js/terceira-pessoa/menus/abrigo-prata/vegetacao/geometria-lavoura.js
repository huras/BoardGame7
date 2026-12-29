import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarSorteio } from "../../comum/ruido.js";
import { PALETA } from "../materiais/paleta.js";

const VERDE = new THREE.Color(PALETA.folha), CLARO = new THREE.Color(PALETA.folhaClara), COLMO = new THREE.Color(PALETA.colmo), SECO = new THREE.Color(0x9a8450);

/** Touceira de colmos com nós e folhas arqueadas, com altura unitária. */
export function geometriaTouceira({ semente = 1, colmos = 3, folhas = 9, segmentos = 6 } = {}) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ extra: 3 });
  const cor = new THREE.Color();
  for (let k = 0; k < colmos; k += 1) {
    const a0 = s() * Math.PI * 2, r0 = 0.02 + s() * 0.04;
    const bx = Math.cos(a0) * r0, bz = Math.sin(a0) * r0;
    const inc = 0.03 + s() * 0.06;
    const alt = 0.7 + s() * 0.2;
    const em = (t) => [bx + Math.cos(a0) * inc * t * t, alt * t, bz + Math.sin(a0) * inc * t * t];
    const nSeg = segmentos > 3 ? 12 : 4;
    const pts = Array.from({ length: nSeg + 1 }, (_, i) => em(i / nSeg));
    c.tubo(pts, pts.map((_, i) => (0.0055 - (0.0025 * i) / nSeg) * (i % 2 ? 1.15 : 1)), segmentos > 3 ? 5 : 3, {
      k: (t) => cor.copy(COLMO).multiplyScalar(0.7 + t * 0.5).toArray(),
      e: (t) => [t * alt, 0, 0],
    });
    for (let i = 0; i < folhas; i += 1) {
      const t = 0.25 + (0.75 * (i + s() * 0.7)) / folhas;
      const raiz = em(Math.min(1, t));
      const ang = i * 2.6 + s() * 0.8;
      const dx = Math.cos(ang), dz = Math.sin(ang);
      const comp = 0.3 + s() * 0.25;
      const subida = 0.9 + t * 0.6 + s() * 0.3;
      const queda = 1.0 + s() * 0.6 - t * 0.4;
      const larg = (segmentos > 3 ? 0.016 : 0.022) * (0.8 + s() * 0.4);
      const fase = s();
      const seca = t < 0.4 && s() < 0.5;
      const tom = new THREE.Color().copy(seca ? SECO : VERDE).lerp(CLARO, s() * 0.6);
      let ant = null;
      for (let j = 0; j <= segmentos; j += 1) {
        const u = j / segmentos;
        const h = comp * u * 0.65;
        const y = raiz[1] + comp * (subida * u - queda * u * u * 0.8);
        const p = [raiz[0] + dx * h, y, raiz[2] + dz * h];
        const w = larg * Math.sin(Math.PI * Math.min(0.98, 0.12 + u * 0.88));
        const kk = cor.copy(tom).multiplyScalar(0.6 + u * 0.5).toArray();
        const e = [Math.min(1, y), fase, Math.max(0.01, u)];
        const n = [dx * 0.6, 0.8, dz * 0.6];
        const linha = segmentos > 3
          ? [c.vertice([p[0] + dz * w, p[1] + w * 0.4, p[2] - dx * w], n, [0, u], kk, e), c.vertice(p, n, [0.5, u], kk, e), c.vertice([p[0] - dz * w, p[1] + w * 0.4, p[2] + dx * w], n, [1, u], kk, e)]
          : [c.vertice([p[0] + dz * w, p[1], p[2] - dx * w], n, [0, u], kk, e), c.vertice([p[0] - dz * w, p[1], p[2] + dx * w], n, [1, u], kk, e)];
        if (ant) for (let q = 0; q < linha.length - 1; q += 1) c.quad(ant[q], ant[q + 1], linha[q + 1], linha[q]);
        ant = linha;
      }
    }
  }
  return c.geometria("aFolha");
}
