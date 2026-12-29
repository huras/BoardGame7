import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { distanciaAngular } from "../geometria-babel.js";
import { perfilParedao, PATAMARES, ANGULOS_CACHOEIRAS } from "./forma-paredao.js";

const PLANTAS_POR_BORDA = 40;
const PLANTAS_NO_TOPO = 70;
const PLANTAS_PERTO_CACHOEIRA = 45;
const CHANCE_ARVORE = 0.35;
const TONS_COPA = [0x55682a, 0x66762f, 0x4c5e26, 0x7a8436, 0x5d7030].map((c) => new THREE.Color(c));
const COR_TRONCO = new THREE.Color(0x4a3626);

function aleatorioSemente(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Arbustos e árvores low-poly sobre as bordas dos patamares e o começo do
 * platô de um setor, mesclados numa geometria só (relativa ao centro do setor).
 * Perto das cachoeiras a vegetação fica mais densa.
 */
export function criarVegetacaoSetor({ angIni, angFim, centro, semente }) {
  const rng = aleatorioSemente(semente);
  const baseCopa = new THREE.IcosahedronGeometry(1, 0);
  const baseTronco = new THREE.CylinderGeometry(0.35, 0.6, 1, 5).toNonIndexed();
  baseTronco.translate(0, 0.5, 0);
  const pecas = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();

  function adicionar(base, cor) {
    const g = base.clone().applyMatrix4(m);
    g.deleteAttribute("uv");
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      arr[v * 3] = cor.r;
      arr[v * 3 + 1] = cor.g;
      arr[v * 3 + 2] = cor.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    pecas.push(g);
  }

  function plantar(ang, r, y) {
    const x = Math.sin(ang) * r - centro.x;
    const z = Math.cos(ang) * r - centro.z;
    const yl = y - centro.y;
    const cor = TONS_COPA[Math.floor(rng() * TONS_COPA.length)].clone().multiplyScalar(0.85 + rng() * 0.3);
    if (rng() < CHANCE_ARVORE) {
      const altura = 5 + rng() * 5;
      m.compose(p.set(x, yl - 0.4, z), q.setFromEuler(e.set((rng() - 0.5) * 0.15, rng() * 3, (rng() - 0.5) * 0.15)), sc.set(1, altura, 1));
      adicionar(baseTronco, COR_TRONCO);
      const topo = new THREE.Vector3(0, 1, 0).applyMatrix4(m);
      const largura = 3.5 + rng() * 3;
      m.compose(p.copy(topo), q.setFromEuler(e.set(0, rng() * 3, 0)), sc.set(largura, largura * (0.45 + rng() * 0.2), largura));
      adicionar(baseCopa, cor);
    } else {
      const largura = 2 + rng() * 3.5;
      m.compose(p.set(x, yl + largura * 0.2, z), q.setFromEuler(e.set(0, rng() * 3, 0)), sc.set(largura, largura * (0.55 + rng() * 0.3), largura * (0.8 + rng() * 0.4)));
      adicionar(baseCopa, cor);
    }
  }

  function plantarEm(ang, patamar) {
    const perfil = perfilParedao(ang);
    if (perfil.fator < 0.9) return;
    const pat = perfil.patamares[patamar];
    const r = pat.rBordaIni + 2 + rng() * Math.max(0, pat.rBordaFim - pat.rBordaIni - 5);
    let y = pat.yTopo + 0.3;
    if (patamar === PATAMARES - 1) y += Math.max(0, (r - (pat.rBase + 70)) / 150) * 4.4;
    plantar(ang, r, y);
  }

  const arco = angFim - angIni;
  for (let pt = 0; pt < PATAMARES - 1; pt++) {
    for (let k = 0; k < PLANTAS_POR_BORDA; k++) plantarEm(angIni + rng() * arco, pt);
  }
  for (let k = 0; k < PLANTAS_NO_TOPO; k++) plantarEm(angIni + rng() * arco, PATAMARES - 1);

  for (const angC of ANGULOS_CACHOEIRAS) {
    const meio = (angIni + angFim) / 2;
    if (distanciaAngular(angC, meio) > arco / 2 + 0.04) continue;
    for (let k = 0; k < PLANTAS_PERTO_CACHOEIRA; k++) {
      const ang = angC + (rng() - 0.5) * 0.09;
      if (distanciaAngular(ang, meio) > arco / 2 || distanciaAngular(ang, angC) < 0.008) continue;
      plantarEm(ang, Math.floor(rng() * PATAMARES));
    }
  }

  baseCopa.dispose();
  baseTronco.dispose();
  if (!pecas.length) return null;
  const geo = mergeGeometries(pecas);
  pecas.forEach((g) => g.dispose());
  geo.computeVertexNormals();
  return geo;
}
