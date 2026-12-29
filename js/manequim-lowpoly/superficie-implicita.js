/**
 * Superfícies implícitas (campos de distância com sinal) para esculpir formas orgânicas.
 *
 * Volumes simples se juntam com uniões suaves, e uma malha já existente é assentada sobre a
 * superfície resultante, mantendo a topologia e os pesos de pele.
 */
import * as THREE from "three";

/** União suave de dois campos; `k` é o raio da concordância. */
export function unir(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Interseção suave de dois campos. */
export function cruzar(a, b, k) {
  return -unir(-a, -b, k);
}

/** Elipsoide alinhado aos eixos. */
export function elipsoide(x, y, z, cx, cy, cz, rx, ry, rz) {
  const dx = x - cx;
  const dy = y - cy;
  const dz = z - cz;
  const ux = dx / rx;
  const uy = dy / ry;
  const uz = dz / rz;
  const k0 = Math.sqrt(ux * ux + uy * uy + uz * uz);
  const vx = ux / rx;
  const vy = uy / ry;
  const vz = uz / rz;
  const k1 = Math.sqrt(vx * vx + vy * vy + vz * vz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

/** Distância aproximada a uma seção horizontal, com raios diferentes na frente e atrás. */
export function secao(x, z, s, exp = 2) {
  const dx = x - (s.cx ?? 0);
  const dz = z - (s.cz ?? 0);
  const rz = dz > 0 ? s.zf : s.zb;
  const u = Math.abs(dx / s.rx);
  const v = Math.abs(dz / rz);
  const k0 = (u ** exp + v ** exp) ** (1 / exp);
  return (k0 - 1) * Math.min(s.rx, rz);
}

const E = 0.0004;
/** Gradiente do campo, estimado com quatro amostras nos cantos de um tetraedro. */
function gradiente(campo, p, alvo) {
  const { x, y, z } = p;
  const a = campo(x + E, y - E, z - E);
  const b = campo(x - E, y - E, z + E);
  const c = campo(x - E, y + E, z - E);
  const d = campo(x + E, y + E, z + E);
  return alvo.set(a - b - c + d, -a - b + c + d, -a + b - c + d).normalize();
}

const g = new THREE.Vector3();
function projetar(campo, p, passos) {
  for (let i = 0; i < passos; i += 1) {
    const d = campo(p.x, p.y, p.z);
    if (Math.abs(d) < 2e-5) break;
    p.addScaledVector(gradiente(campo, p, g), -THREE.MathUtils.clamp(d, -0.006, 0.006));
  }
  return p;
}

/**
 * Assenta os vértices da região sobre o campo, relaxando a malha entre as projeções para os
 * triângulos ficarem bem distribuídos. A força de cada vértice mistura o resultado com a forma original.
 * @param {THREE.Vector3[]} pontos
 * @param {number[][]} vizinhos
 * @param {Map<number, number>} regiao vértice -> força
 * @param {(x: number, y: number, z: number) => number} campo
 * @param {number} [vezes]
 * @param {Set<number>} [noMeio] vértices presos ao plano x = 0
 */
export function assentarNoCampo(pontos, vizinhos, regiao, campo, vezes = 12, noMeio = new Set()) {
  const lista = [...regiao.keys()];
  const origem = lista.map((v) => pontos[v].clone());
  const media = new THREE.Vector3();
  /* Vértices do plano de simetria ficam presos nele. */
  const assentar = (v, passos) => {
    const p = pontos[v];
    if (!noMeio.has(v)) return projetar(campo, p, passos);
    for (let i = 0; i < passos; i += 1) {
      p.x = 0;
      projetar(campo, p, 1);
    }
    p.x = 0;
    return p;
  };
  for (const v of lista) assentar(v, 10);
  for (let i = 0; i < vezes; i += 1) {
    const novos = lista.map((v) => {
      media.set(0, 0, 0);
      for (const w of vizinhos[v]) media.add(pontos[w]);
      media.divideScalar(vizinhos[v].length);
      const p = pontos[v];
      gradiente(campo, p, g);
      media.sub(p);
      media.addScaledVector(g, -media.dot(g));
      return p.clone().addScaledVector(media, 0.5);
    });
    lista.forEach((v, k) => {
      pontos[v].copy(novos[k]);
      assentar(v, 2);
    });
  }
  lista.forEach((v, k) => {
    pontos[v].lerpVectors(origem[k], pontos[v], regiao.get(v));
    if (noMeio.has(v)) pontos[v].x = 0;
  });
}
