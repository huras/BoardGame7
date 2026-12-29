import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { cartao } from "../../comum/geometria-savana.js";
import { criarRuido, criarSorteio, misturar, suave } from "../../comum/ruido.js";

/** Baobá de tronco bojudo e galhos retorcidos. Altura nominal 10. */
export function geometriaBaoba({ semente = 1, densidade = 1 }) {
  const s = criarSorteio(semente);
  const ruido = criarRuido(semente + 1);
  const tronco = criarConstrutor({ uv: false, extra: 2 });
  const folhas = criarConstrutor({ extra: 2 });
  const altura = 10;
  const vento = (t, p) => [suave(4, altura, p[1]) * 0.2, 0.4];
  const tomCasca = (t, p) => {
    const v = 0.5 + 0.55 * suave(-0.5, 5, p[1]);
    return [v, v, v];
  };
  const sulcos = (ang, t, acc) =>
    1 + Math.sin(ang * 7 + acc * 0.6) * 0.07 + Math.sin(ang * 13 - acc) * 0.03 + ruido(Math.cos(ang) * 2 + acc * 0.5, Math.sin(ang) * 2) * 0.14;

  const pts = [];
  const raios = [];
  const topoTronco = 4.4;
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    pts.push([Math.sin(t * 2.4) * 0.18, misturar(-0.8, topoTronco, t), Math.cos(t * 2) * 0.1]);
    const base = 1.75 + (1 - suave(0, 0.3, t)) * 1.2;
    raios.push(base * (1 - t * 0.3) + Math.sin(t * Math.PI) * 0.3);
  }
  tronco.tubo(pts, raios, densidade < 0.5 ? 20 : 40, { k: tomCasca, e: vento, deformar: sulcos });
  // Tampa do topo do tronco.
  tronco.tubo([[0.1, topoTronco - 0.1, 0], [0.1, topoTronco + 0.5, 0], [0.1, topoTronco + 0.8, 0]], [1.2, 0.9, 0.3], 16, { k: tomCasca, e: vento });

  // Cordões retorcidos que sobem pelo tronco.
  for (let i = 0; i < 7; i += 1) {
    const a0 = (i / 7) * Math.PI * 2 + s() * 0.3;
    const corda = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      const y = misturar(-0.3, topoTronco, t);
      const tt = (y + 0.8) / (topoTronco + 0.8);
      const r = (1.75 + (1 - suave(0, 0.3, tt)) * 1.2) * (1 - tt * 0.3) + Math.sin(tt * Math.PI) * 0.3;
      const a = a0 + t * 0.9 + Math.sin(t * 6 + i) * 0.08;
      corda.push([Math.sin(tt * 2.4) * 0.18 + Math.cos(a) * r * 0.95, y, Math.cos(tt * 2) * 0.1 + Math.sin(a) * r * 0.95]);
    }
    tronco.tubo(corda, corda.map((_, k) => 0.32 * (1 - (k / 10) * 0.6)), 6, { k: (t, p) => tomCasca(t, p).map((v) => v * 1.15), e: vento });
  }

  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + s() * 0.4;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const comp = 3.2 + s() * 1.6;
    const r = [[dx * 1.4, 1.4, dz * 1.4], [dx * 2.4, 0.4, dz * 2.4], [dx * comp, 0.05, dz * comp], [dx * (comp + 0.7), -0.3, dz * (comp + 0.7)]];
    tronco.tubo(r, [0.6, 0.38, 0.16, 0.04], 8, { k: tomCasca, e: vento });
  }

  /** Galho curvo que vai de `a` até `b` com torções. */
  const ramo = (a, b, r0, r1, lados, curva = 0.6, passos = 6) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const caminho = [];
    const fase = s() * 6;
    const comp = A.distanceTo(B);
    for (let i = 0; i <= passos; i += 1) {
      const t = i / passos;
      const p = A.clone().lerp(B, t);
      const arco = Math.sin(t * Math.PI);
      p.y += arco * curva * comp * 0.25;
      p.x += Math.sin(t * 5 + fase) * arco * comp * 0.06;
      p.z += Math.cos(t * 4 + fase) * arco * comp * 0.06;
      caminho.push([p.x, p.y, p.z]);
    }
    tronco.tubo(caminho, caminho.map((_, i) => misturar(r0, r1, i / passos)), lados, { k: tomCasca, e: vento });
    return caminho;
  };

  const copas = [];
  const raioCopa = 6.4;
  const alturaCopa = (d) => 9.6 - (d / raioCopa) ** 2 * 2.0;

  const principais = 9;
  for (let i = 0; i < principais; i += 1) {
    const a = (i / principais) * Math.PI * 2 + s() * 0.35;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const alc = 2.7 + s() * 1.2;
    const ini = [dx * 0.8, topoTronco - 0.5 + s() * 0.4, dz * 0.8];
    const fim = [dx * alc, 6.2 + s() * 0.8, dz * alc];
    const c0 = ramo(ini, fim, 0.62, 0.3, 10, -0.3, 7);
    for (let j = 0; j < 3; j += 1) {
      const o = c0[j === 0 ? 4 : 7];
      const b = a + (j - 1) * 0.45 + (s() - 0.5) * 0.2;
      const d2 = alc + 1.4 + s() * 1.8;
      const f2 = [Math.cos(b) * d2, alturaCopa(d2) - 0.8 - s() * 0.5, Math.sin(b) * d2];
      const c1 = ramo(o, f2, 0.26, 0.12, 7, 0.4, 5);
      for (let k = 0; k < 3; k += 1) {
        const o2 = c1[k === 0 ? 3 : 5];
        const c = b + (k - 1) * 0.35 + (s() - 0.5) * 0.3;
        const d3 = Math.min(raioCopa + 0.4, d2 + 0.4 + s() * 1.3);
        const f3 = [Math.cos(c) * d3, alturaCopa(d3) + (s() - 0.3) * 0.6, Math.sin(c) * d3];
        ramo(o2, f3, 0.1, 0.025, 4, 0.5, 4);
        copas.push(f3);
      }
      copas.push([f2[0], f2[1] + 0.5, f2[2]]);
    }
  }
  const central = ramo([0.1, topoTronco + 0.4, 0], [0.4, 7.4, 0.2], 0.55, 0.25, 10, 0.2);
  for (let j = 0; j < 5; j += 1) {
    const b = (j / 5) * Math.PI * 2;
    const d = 1.2 + s() * 1.4;
    const f = [Math.cos(b) * d, alturaCopa(d) + 0.2, Math.sin(b) * d];
    ramo(central[central.length - 1], f, 0.2, 0.04, 6, 0.4, 5);
    copas.push(f);
  }

  // Folhagem em tufos achatados sobre as pontas, deixando os galhos à mostra.
  const centro = [0, 8.4, 0];
  const porPonta = Math.round(22 * Math.max(0.5, densidade));
  for (const p of copas) {
    const r0 = 0.8 + s() * 0.6;
    for (let i = 0; i < porPonta; i += 1) {
      const a = s() * Math.PI * 2;
      const r = Math.sqrt(s()) * r0;
      const c = [p[0] + Math.cos(a) * r, p[1] + 0.2 + (1 - r / r0) * 0.45 + (s() - 0.5) * 0.5, p[2] + Math.sin(a) * r];
      cartao(folhas, c, 0.65 + s() * 0.5, s, centro, 4, altura, { achatado: 0.2, tom: 1.2 });
    }
  }
  return { tronco: tronco.geometria("aVento"), folhas: folhas.geometria("aVento") };
}
