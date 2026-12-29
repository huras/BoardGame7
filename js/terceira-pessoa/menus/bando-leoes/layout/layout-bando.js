import { criarRuido, criarSorteio, misturar, suave } from "../../comum/ruido.js";
import { VARIANTES } from "../leoes/escultura/anatomia.js";
import { DISTANCIA_FOCO, ENQUADRAMENTO, escalaTela } from "./enquadramento.js";

/** Direção de onde vem o sol: baixo, por trás e à direita do bando. */
export const DIRECAO_SOL = (() => {
  const d = [0.72, 0.42, -0.55];
  const l = Math.hypot(...d);
  return Object.freeze(d.map((v) => v / l));
})();

const ruido = criarRuido(731);

/** Campo plano sob o bando que sobe numa encosta suave ao fundo. */
export function alturaTerreno(x, z) {
  const d = -z;
  const subida = Math.max(0, d - 9);
  // Atrás dos arbustos o morro sobe mais, para fechar o céu em telas em retrato.
  const encosta = subida * 0.15 * suave(0, 14, subida) + subida * 0.02 + Math.max(0, d - 56) * 0.8;
  const ondas = ruido.fbm(x * 0.08, z * 0.08, 3) * (0.15 + subida * 0.03) * suave(7.5, 16, d);
  const miudo = ruido(x * 0.9, z * 0.9) * 0.012;
  return encosta + ondas + miudo;
}

/**
 * Coloca um leão de modo que os olhos caiam em (u, v) do quadro de referência.
 * `rumo` gira o corpo; `olhar` é o giro da cabeça em relação ao corpo.
 */
function posicionar({ id, variante, u, v, d, rumo, olhar, semente, tom }) {
  const V = VARIANTES[variante];
  const alturaOlhos = ENQUADRAMENTO.altura + (0.5 - v) * escalaTela(d);
  const escala = alturaOlhos / V.cabeca[1];
  const xOlhos = (u - 0.5) * escalaTela(d) * ENQUADRAMENTO.aspecto;
  const avanco = V.cabeca[2] * escala;
  return Object.freeze({
    id, variante, u, v, rumo, olhar, semente, tom, escala,
    olhos: [xOlhos, alturaOlhos, -d],
    x: xOlhos - Math.sin(rumo) * avanco,
    y: 0,
    z: -d - Math.cos(rumo) * avanco,
  });
}

export const BANDO = Object.freeze([
  posicionar({ id: "macho", variante: "macho", u: 0.493, v: 0.385, d: DISTANCIA_FOCO, rumo: 0, olhar: 0, semente: 11, tom: [1, 0.97, 0.93] }),
  posicionar({ id: "leoa-esquerda", variante: "femea", u: 0.285, v: 0.44, d: DISTANCIA_FOCO + 0.25, rumo: 0.06, olhar: -0.04, semente: 23, tom: [0.97, 0.98, 1] }),
  posicionar({ id: "leoa-direita", variante: "femea", u: 0.7, v: 0.47, d: DISTANCIA_FOCO + 0.1, rumo: -0.42, olhar: 0.6, semente: 37, tom: [1.05, 1, 0.93] }),
]);

/** Eixo do corpo de cada leão no chão, do peito à garupa. */
export const CORPOS = BANDO.map((l) => {
  const fx = Math.sin(l.rumo), fz = Math.cos(l.rumo);
  return { ax: l.x + fx * 0.05, az: l.z + fz * 0.05, bx: l.x - fx * 1.1 * l.escala, bz: l.z - fz * 1.1 * l.escala, raio: 0.2 * l.escala };
});

export function distanciaCorpos(x, z) {
  let menor = Infinity;
  for (const c of CORPOS) {
    const dx = c.bx - c.ax, dz = c.bz - c.az;
    const t = Math.min(1, Math.max(0, ((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz)));
    menor = Math.min(menor, Math.hypot(x - c.ax - dx * t, z - c.az - dz * t) - c.raio);
  }
  return menor;
}

/** Meia largura coberta pela vegetação a uma dada distância, com folga para todas as vistas. */
export const meiaLargura = (d) => 0.8 + d * 0.62;

export const FAIXAS = Object.freeze({ frente: [1.3, 3.4], perto: [3.2, 11], meio: [10, 34], longe: 90 });

/** Tufos de capim numa faixa de distância. */
export function espalharCapim({ faixa = "perto", densidade = 1 } = {}) {
  if (faixa === "frente") {
    // Só aparece em telas estreitas, abaixo do bando.
    const s = criarSorteio(505);
    return Array.from({ length: Math.round(320 * densidade) }, () => {
      const d = misturar(FAIXAS.frente[0], FAIXAS.frente[1], s());
      const x = 0.1 + (s() * 2 - 1) * (0.4 + d * 0.3);
      return { x, y: alturaTerreno(x, -d), z: -d, altura: 0.3 + s() * 0.2, giro: s() * 6.28, tom: 0.7 + s() * 0.4, largura: 1.4 };
    });
  }
  const perto = faixa === "perto";
  const [d0, d1] = FAIXAS[faixa];
  const s = criarSorteio(perto ? 101 : 202);
  const total = Math.round((perto ? 2600 : 5200) * densidade);
  const saida = [];
  for (let i = 0; i < total; i += 1) {
    // Mais amostras perto da câmera, onde cada tufo cobre mais tela.
    const t = s();
    const d = misturar(d0, d1, perto ? Math.pow(t, 0.8) : Math.pow(t, 1.3));
    const x = (s() * 2 - 1) * meiaLargura(d) - 0.3;
    const z = -d;
    const mancha = ruido.fbm(x * 0.5, z * 0.5, 2);
    let altura = (perto ? 0.34 : 0.6 + d * 0.015) * (0.7 + s() * 0.6) * (1 + mancha * 0.6);
    if (perto) {
      const folga = distanciaCorpos(x, z);
      if (folga < -0.05) continue;
      // Na frente do bando o capim baixa para não esconder os corpos.
      const naFrente = suave(1.5, 1.0, Math.abs(x - 0.15)) * suave(DISTANCIA_FOCO + 0.5, DISTANCIA_FOCO - 0.5, d);
      altura *= misturar(1.3, 0.8, naFrente) * misturar(0.6, 1, suave(-0.05, 0.3, folga));
    }
    saida.push({ x, y: alturaTerreno(x, z), z, altura, giro: s() * Math.PI * 2, tom: 0.7 + s() * 0.45 + mancha * 0.5, largura: 0.8 + s() * 0.5 });
  }
  return saida;
}

/** Hastes altas com sementes, escolhidas a dedo em volta do bando. */
export function espalharHastes({ densidade = 1 } = {}) {
  const s = criarSorteio(303);
  const fixas = [
    [-1.25, 5.2, 1.25], [-1.12, 5.6, 1.1], [-1.4, 6.2, 1.2], [-0.95, 4.8, 0.8],
    [0.02, 5.7, 0.72], [0.12, 5.9, 0.62], [-0.08, 5.5, 0.6],
    [1.3, 5.4, 1.2], [1.42, 6.0, 1.3], [1.2, 5.0, 0.85],
  ];
  const saida = fixas.map(([x, d, altura]) => ({ x, y: alturaTerreno(x, -d), z: -d, altura, giro: s() * 6.28, tom: 1 }));
  const extras = Math.round(160 * densidade);
  for (let i = 0; i < extras; i += 1) {
    const d = 4 + s() * 9;
    const x = (s() * 2 - 1) * meiaLargura(d) - 0.3;
    if (distanciaCorpos(x, -d) < 0.1) continue;
    const centro = Math.abs(x - 0.15) < 1.1;
    const altura = centro ? 0.4 + s() * 0.25 : 0.6 + s() * 0.6;
    saida.push({ x, y: alturaTerreno(x, -d), z: -d, altura, giro: s() * 6.28, tom: 0.85 + s() * 0.3 });
  }
  return saida;
}

/** Arbustos escuros na faixa do alto do quadro. */
export function espalharArbustos({ densidade = 1 } = {}) {
  const s = criarSorteio(404);
  const saida = [];
  const total = Math.round(140 * Math.max(0.5, densidade));
  for (let i = 0; i < total; i += 1) {
    const d = 26 + s() * 30;
    const x = (s() * 2 - 1) * meiaLargura(d);
    saida.push({ x, y: alturaTerreno(x, -d), z: -d, tamanho: 0.7 + s() * 1.3, giro: s() * 6.28, tom: 0.7 + s() * 0.5 });
  }
  return saida;
}
