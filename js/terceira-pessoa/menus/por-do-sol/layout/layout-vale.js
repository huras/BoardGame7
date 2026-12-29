import { alturaNaTela, direcaoTela, noPlano, pontoTela } from "./enquadramento.js";
import { criarRuido, misturar, suave } from "../../comum/ruido.js";

/**
 * Geografia do vale. O rio é desenhado em coordenadas de tela, como na referência, e
 * projetado sobre o nível da água.
 */

export const NIVEL_AGUA = 0;
export const ALCANCE = 2600;

const ruido = criarRuido(71);
const ruido2 = criarRuido(193);

/** Pico distante e o sol logo atrás dele. */
export const PICO = (() => {
  const distancia = 1500;
  const d = direcaoTela(0.735, 0.27);
  const l = Math.hypot(d[0], d[2]);
  const topo = pontoTela(0.735, 0.17, distancia);
  return { x: (d[0] / l) * distancia, z: (d[2] / l) * distancia, distancia, altura: topo[1] };
})();
export const DIRECAO_SOL = direcaoTela(0.742, 0.215);

/** Catmull-Rom centrípeta simplificada sobre pontos [x, z, largura]. */
function amostrarCurva(pontos, passos = 10) {
  const saida = [];
  const p = (i) => pontos[Math.max(0, Math.min(pontos.length - 1, i))];
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < passos; k += 1) {
      const t = k / passos;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3);
      saida.push([cr(0), cr(1), misturar(b[2], c[2], t)]);
    }
  }
  saida.push(pontos[pontos.length - 1]);
  return saida;
}

/** [u, v, meia-largura em fração da distância]. */
const projetar = (lista) =>
  lista.map(([u, v, l]) => {
    const [x, , z] = noPlano(u, v, NIVEL_AGUA);
    return [x, z, l * 1.2 * Math.hypot(x, z)];
  });

const RIO_PRINCIPAL = [
  [0.64, 0.318, 0.05],
  [0.78, 0.33, 0.06],
  [0.86, 0.35, 0.06],
  [0.7, 0.375, 0.055],
  [0.52, 0.405, 0.055],
  [0.44, 0.435, 0.06],
  [0.52, 0.465, 0.06],
  [0.56, 0.495, 0.06],
  [0.42, 0.525, 0.06],
  [0.22, 0.545, 0.06],
  [0.0, 0.56, 0.06],
  [-0.4, 0.57, 0.06],
];
const BRACO_NORTE = [
  [0.54, 0.475, 0.035],
  [0.66, 0.455, 0.03],
  [0.8, 0.455, 0.03],
  [0.95, 0.48, 0.035],
  [1.4, 0.49, 0.035],
];
const BRACO_SUL = [
  [0.5, 0.51, 0.035],
  [0.64, 0.53, 0.03],
  [0.78, 0.53, 0.03],
  [0.92, 0.485, 0.03],
];
const BRACO_LONGE = [
  [0.82, 0.345, 0.04],
  [0.95, 0.36, 0.04],
  [1.4, 0.37, 0.04],
];

export const CURSOS = [RIO_PRINCIPAL, BRACO_NORTE, BRACO_SUL, BRACO_LONGE].map((c) => amostrarCurva(projetar(c)));

// Grade espacial dos segmentos para consultas rápidas.
const CELULA = 80;
const grade = new Map();
const chave = (i, j) => i * 100003 + j;
const MARGEM_BUSCA = 60;
/** O rio é alargado em profundidade para compensar o escorço da vista rasante. */
export const ESCORCO_RIO = 2.1;
for (const curso of CURSOS) {
  for (let i = 0; i < curso.length - 1; i += 1) {
    const a = curso[i];
    const b = curso[i + 1];
    const r = Math.max(a[2], b[2]) + MARGEM_BUSCA;
    const i0 = Math.floor((Math.min(a[0], b[0]) - r) / CELULA);
    const i1 = Math.floor((Math.max(a[0], b[0]) + r) / CELULA);
    const j0 = Math.floor((Math.min(a[1], b[1]) - r * ESCORCO_RIO) / CELULA);
    const j1 = Math.floor((Math.max(a[1], b[1]) + r * ESCORCO_RIO) / CELULA);
    const seg = { a, b };
    for (let ci = i0; ci <= i1; ci += 1) {
      for (let cj = j0; cj <= j1; cj += 1) {
        const k = chave(ci, cj);
        let lista = grade.get(k);
        if (!lista) grade.set(k, (lista = []));
        lista.push(seg);
      }
    }
  }
}

/** Distância com sinal até a margem do rio (negativa dentro da água). */
export function distanciaRio(x, z) {
  const lista = grade.get(chave(Math.floor(x / CELULA), Math.floor(z / CELULA)));
  if (!lista) return MARGEM_BUSCA;
  let melhor = MARGEM_BUSCA;
  for (const { a, b } of lista) {
    const ex = b[0] - a[0];
    const ez = (b[1] - a[1]) / ESCORCO_RIO;
    const qx = x - a[0];
    const qz = (z - a[1]) / ESCORCO_RIO;
    const l2 = ex * ex + ez * ez || 1;
    let t = (qx * ex + qz * ez) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(qx - ex * t, qz - ez * t) - misturar(a[2], b[2], t);
    if (d < melhor) melhor = d;
  }
  return melhor;
}

/** Margem irregular: o rio serpenteia um pouco além da curva base. */
export function margemRio(x, z) {
  const d = distanciaRio(x, z);
  if (d >= MARGEM_BUSCA) return d;
  return d + ruido2.fbm(x * 0.02, z * 0.02, 2) * 6;
}

/** Altura do terreno sem o leito do rio. */
function relevo(x, z) {
  const d = -z;
  let h = 3 + ruido.fbm(x * 0.004, z * 0.004, 4) * 9 + ruido2.fbm(x * 0.02, z * 0.02, 2) * 1.5;
  h = Math.max(h, 1.2);
  // Colinas baixas nas laterais do vale.
  const lateral = suave(0.55, 1.3, Math.abs(x) / Math.max(d, 1));
  h += lateral * suave(150, 600, d) * (30 + ruido.fbm(x * 0.003 + 9, z * 0.003, 3) * 30);
  // Serras no horizonte.
  const fundo = suave(1900, 2500, d);
  if (fundo > 0) h += fundo * (10 + ruido.cristas(x * 0.0016, z * 0.0016, 4) * 60);
  // Encosta do mirante: o chão sobe na tela conforme se afasta, até encontrar o vale.
  if (d < 400) {
    const dd = Math.max(d, 1);
    const t = Math.min(1, Math.max(0, (dd + ruido.fbm(x * 0.012, 3.3, 2) * 20 - 12) / 230));
    const v = misturar(1.06, 0.6, t ** 0.8);
    let encosta = alturaNaTela(v, dd) + ruido.fbm(x * 0.04, z * 0.04, 3) * dd * 0.025;
    // Borda do mirante irregular e levemente ondulada.
    if (d < 6) {
      const borda = 1.15 + ruido2.fbm(x * 0.9, 7.1, 2) * 0.6;
      const patamar = alturaNaTela(v, Math.max(borda, 0.6)) + Math.max(0, borda - d) * 0.05;
      const onda = ruido2.fbm(x * 1.6, z * 1.6, 2) * 0.025;
      encosta = misturar(Math.min(encosta, patamar), encosta, suave(borda, borda + 3, d)) + onda * (1 - suave(2, 6, d));
    }
    h = Math.max(h, encosta);
  }
  return h;
}

/** Altura final do terreno, com o leito do rio escavado. */
export function alturaTerreno(x, z) {
  const h = relevo(x, z);
  const m = margemRio(x, z);
  if (m >= MARGEM_BUSCA) return h;
  const margem = suave(0, 40, m);
  const leito = NIVEL_AGUA - 4;
  const banco = NIVEL_AGUA + 0.6;
  const perto = m < 0 ? misturar(leito, NIVEL_AGUA - 0.2, suave(-8, 0, m)) : misturar(NIVEL_AGUA - 0.2, banco, suave(0, 1.5, m));
  return misturar(perto, h, margem);
}

/** Primeiro ponto do terreno atingido pelo raio de tela (u, v). */
export function chaoNaTela(u, v) {
  const r = direcaoTela(u, v);
  const y0 = pontoTela(u, v, 0)[1];
  let t0 = 1;
  for (let t = 1; t < ALCANCE; t *= 1.02) {
    const x = r[0] * t;
    const y = y0 + r[1] * t;
    const z = r[2] * t;
    if (y <= alturaTerreno(x, z)) {
      let a = t0;
      let b = t;
      for (let i = 0; i < 16; i += 1) {
        const m = (a + b) / 2;
        if (y0 + r[1] * m <= alturaTerreno(r[0] * m, r[2] * m)) b = m;
        else a = m;
      }
      return [r[0] * b, alturaTerreno(r[0] * b, r[2] * b), r[2] * b];
    }
    t0 = t;
  }
  return noPlano(u, v, 0);
}
