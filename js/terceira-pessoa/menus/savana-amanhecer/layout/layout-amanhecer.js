import { criarRuido, criarSorteio, misturar, suave } from "../../comum/ruido.js";
import { POSICAO_CAMERA, alturaNaTela, direcaoTela, escalaTela, noPlano, paraTela, pontoTela } from "./enquadramento.js";

export const NIVEL_AGUA = 0;
export const ALCANCE = 2200;

const ruido = criarRuido(1201);
const ruido2 = criarRuido(1307);

/** Sol baixo, escondido atrás do painel do menu. */
export const DIRECAO_SOL = direcaoTela(0.41, 0.33);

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
const RIO = [
  [0.2, 0.41, 0.03],
  [0.4, 0.425, 0.035],
  [0.55, 0.44, 0.04],
  [0.5, 0.455, 0.045],
  [0.6, 0.47, 0.05],
  [0.67, 0.49, 0.055],
  [0.58, 0.515, 0.06],
  [0.64, 0.545, 0.065],
  [0.8, 0.575, 0.07],
  [1.0, 0.61, 0.075],
  [1.5, 0.64, 0.075],
];

export const CURSO = amostrarCurva(
  RIO.map(([u, v, l]) => {
    const [x, , z] = noPlano(u, v, NIVEL_AGUA);
    return [x, z, l * 1.1 * Math.hypot(x, z)];
  }),
);

const CELULA = 60;
const MARGEM_BUSCA = 40;
/** Alarga o rio em profundidade para compensar o escorço da vista. */
const ESCORCO = 1.8;
const grade = new Map();
const chave = (i, j) => i * 100003 + j;
for (let i = 0; i < CURSO.length - 1; i += 1) {
  const a = CURSO[i];
  const b = CURSO[i + 1];
  const r = Math.max(a[2], b[2]) + MARGEM_BUSCA;
  const seg = { a, b };
  for (let ci = Math.floor((Math.min(a[0], b[0]) - r) / CELULA); ci <= Math.floor((Math.max(a[0], b[0]) + r) / CELULA); ci += 1) {
    for (let cj = Math.floor((Math.min(a[1], b[1]) - r * ESCORCO) / CELULA); cj <= Math.floor((Math.max(a[1], b[1]) + r * ESCORCO) / CELULA); cj += 1) {
      const k = chave(ci, cj);
      let lista = grade.get(k);
      if (!lista) grade.set(k, (lista = []));
      lista.push(seg);
    }
  }
}

/** Distância com sinal até a margem do rio (negativa dentro da água). */
export function margemRio(x, z) {
  const lista = grade.get(chave(Math.floor(x / CELULA), Math.floor(z / CELULA)));
  if (!lista) return MARGEM_BUSCA;
  let melhor = MARGEM_BUSCA;
  for (const { a, b } of lista) {
    const ex = b[0] - a[0];
    const ez = (b[1] - a[1]) / ESCORCO;
    const qx = x - a[0];
    const qz = (z - a[1]) / ESCORCO;
    const l2 = ex * ex + ez * ez || 1;
    let t = (qx * ex + qz * ez) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(qx - ex * t, qz - ez * t) - misturar(a[2], b[2], t);
    if (d < melhor) melhor = d;
  }
  if (melhor >= MARGEM_BUSCA) return MARGEM_BUSCA;
  return melhor + ruido2.fbm(x * 0.03, z * 0.03, 2) * 3;
}

const MORRO = (() => {
  const d = direcaoTela(0.85, 0.37);
  const l = Math.hypot(d[0], d[2]);
  return [(d[0] / l) * 1500, (d[2] / l) * 1500];
})();

/** Fim da encosta do mirante. */
export const FIM_ENCOSTA = 78;

function relevo(x, z) {
  const d = -z;
  let h = Math.max(0.8, 1.6 + ruido.fbm(x * 0.008, z * 0.008, 4) * 3 + ruido2.fbm(x * 0.04, z * 0.04, 2) * 0.4);

  // Serras baixas no horizonte e o morro da direita.
  const fundo = suave(1000, 1700, d);
  if (fundo > 0) {
    h += fundo * (20 + ruido.fbm(x * 0.0015, z * 0.0015, 4) * 70);
    const dm = Math.hypot((x - MORRO[0]) / 420, (z - MORRO[1]) / 300);
    h += Math.exp(-dm * dm) * 85 * (0.85 + ruido2.fbm(x * 0.004, z * 0.004, 3) * 0.5);
  }

  // Encosta gramada que desce do mirante até a planície.
  if (d < FIM_ENCOSTA + 20) {
    const dd = Math.max(d, 0.5);
    const t = Math.min(1, Math.max(0, (dd + ruido.fbm(x * 0.03, 3.3, 2) * 8 - 2) / (FIM_ENCOSTA - 2)));
    const v = misturar(1.06, 0.7, t ** 0.55);
    let encosta = alturaNaTela(v, dd) + ruido.fbm(x * 0.05, z * 0.05, 3) * dd * 0.06;
    if (d < 4) {
      const borda = 1.2 + ruido2.fbm(x * 0.8, 7.1, 2) * 0.4;
      const patamar = alturaNaTela(1.06, Math.max(borda, 0.6)) + Math.max(0, borda - d) * 0.04;
      encosta = misturar(Math.min(encosta, patamar), encosta, suave(borda, borda + 2.5, d));
    }
    encosta += ruido2.fbm(x * 0.5, z * 0.5, 2) * 0.06;
    // União suave com a planície.
    const k = 3;
    const mix = Math.max(k - Math.abs(h - encosta), 0) / k;
    h = Math.max(h, encosta) + mix * mix * k * 0.25;
  }
  return h;
}

/** Altura do terreno, com o leito do rio escavado. */
export function alturaTerreno(x, z) {
  const h = relevo(x, z);
  const m = margemRio(x, z);
  if (m >= MARGEM_BUSCA) return h;
  const perto = m < 0 ? misturar(NIVEL_AGUA - 2.5, NIVEL_AGUA - 0.15, suave(-6, 0, m)) : misturar(NIVEL_AGUA - 0.15, NIVEL_AGUA + 0.4, suave(0, 1.2, m));
  return misturar(perto, h, suave(0, 18, m));
}

/** Primeiro ponto do terreno atingido pelo raio de tela (u, v). */
export function chaoNaTela(u, v) {
  const r = direcaoTela(u, v);
  const y0 = POSICAO_CAMERA[1];
  let t0 = 0.5;
  for (let t = 0.5; t < ALCANCE; t *= 1.02) {
    if (y0 + r[1] * t <= alturaTerreno(r[0] * t, r[2] * t)) {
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

function marco(u, vBase, vTopo) {
  const [x, y, z] = chaoNaTela(u, vBase);
  const dist = Math.hypot(x, y - POSICAO_CAMERA[1], z);
  return { x, y, z, altura: pontoTela(u, vTopo, dist)[1] - y };
}

/** Acácias principais da composição. */
export const ACACIAS = Object.freeze([
  marco(0.84, 0.625, 0.43),
  marco(0.285, 0.53, 0.405),
  marco(0.52, 0.545, 0.48),
  marco(0.335, 0.53, 0.485),
  marco(0.4, 0.55, 0.505),
  marco(0.975, 0.5, 0.46),
  marco(0.465, 0.47, 0.43),
  marco(0.19, 0.495, 0.46),
  marco(0.72, 0.455, 0.425),
]);

/** Arvorezinhas e moitas de destaque. */
export const MOITAS = Object.freeze([
  marco(0.855, 0.83, 0.68),
  marco(0.675, 0.66, 0.605),
  marco(0.97, 0.71, 0.66),
  marco(0.82, 0.62, 0.585),
]);

export const FOLGA_RIO = 4;

/** Acácias da planície, separadas em duas faixas de detalhe. */
export function espalharAcacias({ densidade = 1, semente = 1401 } = {}) {
  const s = criarSorteio(semente);
  const meio = [];
  const longe = [];
  const total = Math.round(700 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 150 + 1100 * s() ** 0.9;
    const a = (s() - 0.5) * 2.3;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const altura = 5 + s() * 6;
    const giro = s() * Math.PI * 2;
    const tom = s();
    if (margemRio(x, z) < FOLGA_RIO + altura * 0.3) continue;
    if (ACACIAS.some((t) => Math.hypot(t.x - x, t.z - z) < t.altura * 2.5)) continue;
    // Mantém livre a vista em torno das acácias principais.
    const [u] = paraTela(x, 0, z);
    if (d < 400 && (Math.abs(u - 0.84) < 0.12 || Math.abs(u - 0.285) < 0.1)) continue;
    const y = alturaTerreno(x, z);
    (d < 320 ? meio : longe).push({ x, y, z, altura, giro, tom });
  }
  return { meio, longe };
}

/** Arbustos espalhados pela planície e pela encosta. */
export function espalharArbustos({ densidade = 1, semente = 1403 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(450 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 40 + 500 * s() ** 1.5;
    const a = (s() - 0.5) * 2.3;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const raio = (0.8 + s() * 1.4) * (1 + d / 400);
    const giro = s() * Math.PI * 2;
    const tom = s();
    if (margemRio(x, z) < raio + 1) continue;
    if ([...ACACIAS, ...MOITAS].some((t) => Math.hypot(t.x - x, t.z - z) < t.altura)) continue;
    lista.push({ x, y: alturaTerreno(x, z), z, raio, giro, tom });
  }
  return lista;
}

/** Capim da encosta, denso perto da câmera. */
export function espalharCapim({ densidade = 1, semente = 1405 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(32000 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 0.8 + 140 * s() ** 1.8;
    const a = (s() - 0.5) * 2.0;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const r = s();
    const giro = s() * Math.PI * 2;
    const r2 = s();
    const y = alturaTerreno(x, z);
    const moita = suave(-0.15, 0.15, ruido2.fbm(x * 0.1, z * 0.1, 3));
    // Perto da câmera o capim é medido pela tela; adiante cresce para cobrir a encosta.
    const altura = Math.min(escalaTela(d) * 0.12, 0.3 + d * 0.018) * (0.6 + r * 0.6 + moita * 0.4) * (1 - 0.5 * suave(50, 120, d));
    if (paraTela(x, y + altura, z)[1] > 1.35) continue;
    if (margemRio(x, z) < 0.5) continue;
    let folga = 1;
    for (const m of MOITAS) folga = Math.min(folga, 0.35 + 0.65 * suave(m.altura * 0.3, m.altura * 1.2, Math.hypot(m.x - x, m.z - z)));
    lista.push({ x, y, z, altura: altura * folga, giro, tom: Math.min(1, moita * 0.75 + r2 * 0.25) });
  }
  return lista;
}

/** Flores miúdas no capim do primeiro plano. */
export function espalharFlores({ densidade = 1, semente = 1407 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(160 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 4 + 14 * s() ** 1.4;
    const a = (s() - 0.5) * 1.6;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const y = alturaTerreno(x, z);
    const altura = Math.min(escalaTela(d) * 0.14, 0.4 + d * 0.02) * (0.9 + s() * 0.4);
    lista.push({ x, y, z, altura, giro: s() * Math.PI * 2, tom: s() });
  }
  return lista;
}
