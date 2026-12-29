/**
 * Porte da chefe goblin: corpo mais cheio, com busto, quadril e coxas maiores que os das outras.
 * Trabalha sobre o corpo liso já montado, antes dos detalhes finos.
 */
import * as THREE from "three";
import { secaoDaPernaNua } from "./pernas-princesa.js";
import { alisarRegiao, normaisDaMalha, vizinhosDaMalha } from "./refinamento-malha.js";
import { assentarNoCampo, elipsoide, secao, unir } from "./superficie-implicita.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const gauss = (d, r) => Math.exp(-((d / r) ** 2));

/** Centro aproximado de cada seio da chefe (lado esquerdo). */
export const SEIO_CHEFE = { x: 0.074, y: 1.195, z: 0.098 };

/** Volume de cada seio da chefe: largo e alto, com o alto inclinado para o peito. */
const BUSTO = { dentro: 0.073, fora: 0.066, cima: 0.095, baixo: 0.08, rz: 0.08, inclinacao: 0.35 };

/** Quanto o tronco e as pernas engordam em cada altura: [y, largura, frente, costas]. */
const PORTE = [
  [0.1, 1.0, 1.0, 1.0],
  [0.2, 1.1, 1.08, 1.1],
  [0.36, 1.22, 1.15, 1.25],
  [0.48, 1.16, 1.12, 1.12],
  [0.62, 1.2, 1.18, 1.18],
  [0.76, 1.18, 1.15, 1.18],
  [0.86, 1.14, 1.1, 1.2],
  [0.94, 1.12, 1.1, 1.14],
  [1.02, 1.12, 1.16, 1.1],
  [1.1, 1.1, 1.1, 1.08],
  [1.2, 1.08, 1.04, 1.08],
  [1.3, 1.04, 1.02, 1.05],
  [1.38, 1.0, 1.0, 1.0],
];

function porteEm(y, porte) {
  if (y <= porte[0][0]) return porte[0].slice(1);
  for (let i = 1; i < porte.length; i += 1) {
    const b = porte[i];
    if (y > b[0]) continue;
    const a = porte[i - 1];
    const t = smoothstep(y, a[0], b[0]);
    return [1, 2, 3].map((k) => lerp(a[k], b[k], t));
  }
  return [1, 1, 1];
}

const pesoBraco = (pesos) => pesos.reduce((s, [o, w]) => (/Arm|Hand/.test(o) ? s + w : s), 0);
const pesoMao = (pesos) => pesos.reduce((s, [o, w]) => (/Hand/.test(o) ? s + w : s), 0);

/** Engorda tronco, quadril e pernas a partir dos eixos do corpo. */
function encherCorpo(pontos, braco, porte, nadegas) {
  pontos.forEach((p, i) => {
    const k = 1 - braco[i];
    if (k <= 0 || p.y < 0.1 || p.y > 1.38) return;
    const [lx, lf, lc] = porteEm(p.y, porte).map((v) => 1 + (v - 1) * k);
    const lado = p.x < 0 ? -1 : 1;
    const ax = Math.abs(p.x);
    /* Nas pernas o eixo é o da coxa; no tronco, o meio do corpo. */
    const perna = 1 - smoothstep(p.y, 0.74, 0.86);
    const s = secaoDaPernaNua(clamp(p.y, 0.16, 0.86));
    const cx = s.cx * perna;
    const cz = s.cz * perna;
    const dx = ax - cx;
    const dz = p.z - cz;
    /* Por dentro da coxa engorda menos, para as pernas não se cruzarem. */
    const dentro = dx < 0 ? lerp(1, lx, 0.25) : lx;
    let nx = cx + dx * dentro;
    if (perna > 0) nx = Math.max(nx, Math.min(ax, 0.004));
    /* Mantém o vão entre as coxas. */
    if (perna > 0 && dx < 0) nx += 0.003 * k * perna * smoothstep(ax, 0, 0.01) * (1 - smoothstep(ax, 0.02, 0.07)) * smoothstep(p.y, 0.6, 0.7);
    p.x = lado * nx;
    p.z = cz + dz * (dz > 0 ? lf : lc);
    /* Nádegas mais redondas. */
    if (dz < 0) p.z -= nadegas * k * gauss(ax - 0.08, 0.06) * gauss(p.y - 0.86, 0.07) * smoothstep(-dz, 0.03, 0.1);
  });
}

/** Suaviza a passagem entre o quadril e as coxas depois de encher o corpo. */
function alisarQuadril(pontos, indices, braco) {
  const regiao = new Map();
  const meio = new Set();
  pontos.forEach((p, i) => {
    if (braco[i] > 0.05 || p.y < 0.66 || p.y > 0.94) return;
    const k = smoothstep(p.y, 0.66, 0.72) * (1 - smoothstep(p.y, 0.88, 0.94));
    if (k <= 1e-3) return;
    regiao.set(i, k * 0.7);
    if (Math.abs(p.x) < 1e-6) meio.add(i);
  });
  alisarRegiao(pontos, vizinhosDaMalha(pontos.length, indices), regiao, 6, 0.5, meio);
}

/** Braços um pouco mais grossos. */
function encherBracos(pontos, indices, braco, mao, quanto) {
  const normais = normaisDaMalha(pontos, indices);
  pontos.forEach((p, i) => {
    const k = braco[i] * (1 - mao[i]) * smoothstep(p.y, 0.98, 1.06);
    if (k > 0) p.addScaledVector(normais[i], quanto * k * lerp(0.6, 1, smoothstep(p.y, 1.05, 1.25)));
  });
}

/** Caixa torácica por baixo do busto. */
function caixaToracica(x, y, z, torax) {
  const t = smoothstep(y, 1.08, 1.3);
  const rx = lerp(0.098 * torax, 0.122, t);
  const zf = lerp(0.066 * torax, 0.072, t) - 0.035 * smoothstep(y, 1.29, 1.37);
  return secao(x, z, { rx, zf, zb: 0.075 }, 2.2);
}

function seioChefe(ax, y, z, seio, busto) {
  const dx = ax - seio.x;
  const dy = y - seio.y;
  const dz = z - seio.z + busto.inclinacao * Math.max(0, dy) * smoothstep(dy, 0, 0.05);
  const rx = lerp(busto.dentro, busto.fora, smoothstep(dx, -0.03, 0.03));
  const ry = lerp(busto.baixo, busto.cima, smoothstep(dy, -0.03, 0.03));
  return elipsoide(dx, dy, dz, 0, 0, 0, rx, ry, busto.rz);
}

/** Superfície lisa do busto: os dois seios unidos ao tórax, mais suavemente em cima. */
function campoDoBusto({ seio, busto, torax }) {
  return (x, y, z) => {
    const ax = Math.abs(x);
    let seios = seioChefe(ax, y, z, seio, busto);
    if (ax < 0.08) seios = unir(seios, seioChefe(-ax, y, z, seio, busto), 0.022);
    const concordancia = lerp(0.035, 0.065, smoothstep(y, seio.y - 0.04, seio.y + 0.05));
    return unir(caixaToracica(x, y, z, torax), seios, concordancia);
  };
}

/** Alisa a pele pela vizinhança no espaço, sem depender do formato dos triângulos. */
function alisarNoEspaco(pontos, indices, vizinhos, regiao, meio, raio, vezes) {
  const chave = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + (z + 500);
  const centro = new THREE.Vector3();
  for (let vez = 0; vez < vezes; vez += 1) {
    const normais = normaisDaMalha(pontos, indices);
    const grade = new Map();
    pontos.forEach((p, i) => {
      if (!vizinhos[i].length || p.y < 1.0 || p.y > 1.42 || p.z < -0.08 || Math.abs(p.x) > 0.22) return;
      const k = chave(Math.floor(p.x / raio), Math.floor(p.y / raio), Math.floor(p.z / raio));
      const lista = grade.get(k);
      if (lista) lista.push(i);
      else grade.set(k, [i]);
    });
    const novos = [];
    for (const [i, peso] of regiao) {
      const p = pontos[i];
      const n = normais[i];
      const gx = Math.floor(p.x / raio);
      const gy = Math.floor(p.y / raio);
      const gz = Math.floor(p.z / raio);
      centro.set(0, 0, 0);
      let soma = 0;
      for (let a = -1; a <= 1; a += 1) {
        for (let b = -1; b <= 1; b += 1) {
          for (let c = -1; c <= 1; c += 1) {
            const lista = grade.get(chave(gx + a, gy + b, gz + c));
            if (!lista) continue;
            for (const j of lista) {
              const d2 = p.distanceToSquared(pontos[j]);
              if (d2 > raio * raio || n.dot(normais[j]) < 0.2) continue;
              const w = Math.exp(-d2 / (raio * raio * 0.25));
              centro.addScaledVector(pontos[j], w);
              soma += w;
            }
          }
        }
      }
      const h = centro.divideScalar(soma).sub(p).dot(n);
      const q = p.clone().addScaledVector(n, h * peso * 0.5);
      if (meio.has(i)) q.x = 0;
      novos.push(q);
    }
    let k = 0;
    for (const i of regiao.keys()) pontos[i].copy(novos[k++]);
  }
}

/**
 * Molda o busto da chefe: abre espaço no peito e assenta a pele sobre o volume redondo dos seios.
 */
function encherBusto(pontos, indices, pesos, braco, campo) {
  const regiao = new Map();
  const meio = new Set();
  const vizinhos = vizinhosDaMalha(pontos.length, indices);
  pontos.forEach((p, i) => {
    if (!vizinhos[i].length || p.z < -0.01 || p.y < 1.07 || p.y > 1.36) return;
    const ax = Math.abs(p.x);
    const k =
      smoothstep(p.y, 1.07, 1.13) *
      (1 - smoothstep(p.y, 1.3, 1.36)) *
      smoothstep(p.z, -0.01, 0.04) *
      (1 - smoothstep(ax, 0.115, 0.145)) *
      (1 - smoothstep(braco[i], 0.1, 0.45));
    if (k <= 1e-3) return;
    regiao.set(i, k);
    if (ax < 1e-6) meio.add(i);
  });
  /* Aproxima a pele do volume novo antes de assentá-la. */
  for (const [i, k] of regiao) {
    const p = pontos[i];
    const lado = p.x < 0 ? -1 : 1;
    const ax = Math.abs(p.x);
    const dx = ax - 0.055;
    const h = p.y - 1.222;
    const w = k * (1 - smoothstep(Math.hypot(dx / 0.1, h / 0.1), 0.3, 1.2));
    const abre = dx * 0.3 * w * (dx < 0 ? smoothstep(ax, 0, 0.04) : 1) + 0.01 * w * smoothstep(ax, 0, 0.08);
    p.x = lado * (ax + abre);
    p.y += h * 0.35 * w;
    p.z += Math.max(0, p.z - 0.05) * 0.4 * w;
  }
  assentarNoCampo(pontos, vizinhos, regiao, campo, 24, meio);
  alisarNoEspaco(pontos, indices, vizinhos, regiao, meio, 0.012, 3);
  /* O busto acompanha o peito, mesmo na parte de baixo, com passagem suave para a barriga. */
  for (const [i, k] of regiao) {
    const p = pontos[i];
    const preso = k * smoothstep(p.z, 0.06, 0.13) * smoothstep(p.y, 1.09, 1.16);
    if (preso > 0) pesos[i] = [...pesos[i].map(([o, w]) => [o, w * (1 - preso)]), ["Spine2", preso]];
  }
}

/**
 * Dá ao corpo liso o porte da chefe.
 * @param {THREE.Vector3[]} pontos
 * @param {number[]} indices
 * @param {[string, number][][]} pesos
 */
export function moldarCorpoChefe(pontos, indices, pesos) {
  moldarCorpoCheio(pontos, indices, pesos, {
    porte: PORTE, seio: SEIO_CHEFE, busto: BUSTO, torax: 1, nadegas: 0.008, bracos: 0.0055,
  });
}

/**
 * Molda o corpo liso com proporções e busto dados.
 * @param {THREE.Vector3[]} pontos
 * @param {number[]} indices
 * @param {[string, number][][]} pesos
 * @param {{ porte: number[][], seio: { x: number, y: number, z: number }, busto: typeof BUSTO, torax: number, nadegas: number, bracos: number }} forma
 *   porte: [y, largura, frente, costas]; torax: escala da base da caixa torácica;
 *   nadegas e bracos: quanto cada um engorda, em metros
 */
export function moldarCorpoCheio(pontos, indices, pesos, forma) {
  const braco = pesos.map(pesoBraco);
  const mao = pesos.map(pesoMao);
  encherCorpo(pontos, braco, forma.porte, forma.nadegas);
  alisarQuadril(pontos, indices, braco);
  if (forma.bracos) encherBracos(pontos, indices, braco, mao, forma.bracos);
  encherBusto(pontos, indices, pesos, braco, campoDoBusto(forma));
}
