/**
 * Geometria do minimapa (pura, sem DOM): projeção mundo → tela girando com a câmera, enquadramento
 * da sala atual, contornos com os vãos das portas e plantas derivadas (fábrica, mapas de caixas).
 *
 * Convenção da tela: a frente da câmera (fx, fz) aponta para cima (−y); a direita da câmera vai
 * para +x. É a mesma conta das setas de dano em hud-vida.js.
 */

/** Raio visível (m) do minimapa: o enquadramento da sala fica entre estes limites. */
export const LIMITES_RAIO = Object.freeze({ min: 14, max: 60 });
/** Folga sobre a meia-extensão da sala ao enquadrar. */
const FOLGA_ENQUADRAR = 1.15;

/**
 * Ponto do mundo relativo à jogadora (dx, dz) em pixels a partir do centro.
 * @param {number} dx @param {number} dz @param {number} fx @param {number} fz frente unitária
 * @param {number} escala px por metro
 * @param {{ x: number, y: number }} saida
 */
export function paraTela(dx, dz, fx, fz, escala, saida) {
  const frente = dx * fx + dz * fz;
  const lado = dx * -fz + dz * fx;
  saida.x = lado * escala;
  saida.y = -frente * escala;
  return saida;
}

/**
 * Matriz do canvas (a, b, c, d, e, f) que leva o mundo (x, z) à tela, com a jogadora em (cx, cy).
 * Equivale a `paraTela` + centro: serve para desenhar caminhos inteiros com um `setTransform`.
 * @param {number[]} saida 6 números
 */
export function matrizMundoTela(px, pz, fx, fz, escala, cx, cy, saida) {
  const a = -fz * escala;
  const b = -fx * escala;
  const c = fx * escala;
  const d = -fz * escala;
  saida[0] = a;
  saida[1] = b;
  saida[2] = c;
  saida[3] = d;
  saida[4] = cx - (a * px + c * pz);
  saida[5] = cy - (b * px + d * pz);
  return saida;
}

/**
 * Raio do mundo (m) que enquadra a sala no minimapa.
 * @param {{ x: [number, number], z: [number, number] } | null} sala
 * @param {{ min: number, max: number }} [limites]
 */
export function enquadrar(sala, limites = LIMITES_RAIO) {
  if (!sala) return limites.min;
  const meia = Math.max(sala.x[1] - sala.x[0], sala.z[1] - sala.z[0]) / 2;
  return Math.min(limites.max, Math.max(limites.min, meia * FOLGA_ENQUADRAR));
}

/**
 * Vizinhas de cada sala pelas portas.
 * @param {{ a: string, b: string }[]} portas
 * @returns {Map<string, Set<string>>}
 */
export function vizinhasDe(portas) {
  const mapa = new Map();
  const ligar = (de, para) => {
    if (!mapa.has(de)) mapa.set(de, new Set());
    mapa.get(de).add(para);
  };
  for (const p of portas) {
    ligar(p.a, p.b);
    ligar(p.b, p.a);
  }
  return mapa;
}

/**
 * Passagens onde duas salas retangulares se encostam (faixa comum com comprimento > 0).
 * @param {{ id: string, x: [number, number], z: [number, number] }[]} salas
 */
export function passagensEntre(salas) {
  const portas = [];
  for (let i = 0; i < salas.length; i += 1) {
    for (let j = i + 1; j < salas.length; j += 1) {
      const a = salas[i];
      const b = salas[j];
      let eixo = null;
      let plano = 0;
      let faixa = null;
      if (a.x[1] === b.x[0] || a.x[0] === b.x[1]) {
        eixo = "x";
        plano = a.x[1] === b.x[0] ? a.x[1] : a.x[0];
        faixa = [Math.max(a.z[0], b.z[0]), Math.min(a.z[1], b.z[1])];
      } else if (a.z[1] === b.z[0] || a.z[0] === b.z[1]) {
        eixo = "z";
        plano = a.z[1] === b.z[0] ? a.z[1] : a.z[0];
        faixa = [Math.max(a.x[0], b.x[0]), Math.min(a.x[1], b.x[1])];
      }
      if (!eixo || faixa[1] - faixa[0] <= 0) continue;
      portas.push({ id: `${a.id}-${b.id}`, a: a.id, b: b.id, eixo, plano, faixa });
    }
  }
  return portas;
}

/** Vão da porta ao longo da parede: centrado na faixa, com `largura` quando o mapa diz. */
export function vaoDaPorta(porta) {
  const meio = (porta.faixa[0] + porta.faixa[1]) / 2;
  const meia = Math.min(porta.faixa[1] - porta.faixa[0], porta.largura ?? Infinity) / 2;
  return [meio - meia, meio + meia];
}

/**
 * Paredes da sala como segmentos [x0, z0, x1, z1], com os vãos das portas dela recortados.
 * @param {{ id: string, x: [number, number], z: [number, number] }} sala
 * @param {{ a: string, b: string, eixo: "x" | "z", plano: number, faixa: [number, number], largura?: number }[]} portas
 */
export function contornoSala(sala, portas) {
  const [x0, x1] = sala.x;
  const [z0, z1] = sala.z;
  const lados = [
    { eixo: "z", plano: z0, de: x0, ate: x1 },
    { eixo: "x", plano: x1, de: z0, ate: z1 },
    { eixo: "z", plano: z1, de: x0, ate: x1 },
    { eixo: "x", plano: x0, de: z0, ate: z1 },
  ];
  const segmentos = [];
  for (const lado of lados) {
    const vaos = portas
      .filter((p) => (p.a === sala.id || p.b === sala.id) && p.eixo === lado.eixo && p.plano === lado.plano)
      .map(vaoDaPorta)
      .sort((u, v) => u[0] - v[0]);
    let cursor = lado.de;
    const empurrar = (de, ate) => {
      if (ate - de <= 1e-6) return;
      segmentos.push(lado.eixo === "z" ? [de, lado.plano, ate, lado.plano] : [lado.plano, de, lado.plano, ate]);
    };
    for (const [v0, v1] of vaos) {
      empurrar(cursor, Math.max(cursor, v0));
      cursor = Math.max(cursor, v1);
    }
    empurrar(cursor, lado.ate);
  }
  return segmentos;
}

/**
 * Planta de uma sala só para os mapas de teste (listas de caixas): os limites do piso.
 * @param {{ tipo: string, centro: number[], medidas: number[] }[]} caixas
 * @param {string} nome
 */
export function plantaDeCaixas(caixas, nome) {
  const pisos = caixas.filter((c) => c.tipo === "piso");
  const base = pisos.length > 0 ? pisos : caixas;
  if (base.length === 0) return null;
  const x = [Infinity, -Infinity];
  const z = [Infinity, -Infinity];
  for (const c of base) {
    x[0] = Math.min(x[0], c.centro[0] - c.medidas[0] / 2);
    x[1] = Math.max(x[1], c.centro[0] + c.medidas[0] / 2);
    z[0] = Math.min(z[0], c.centro[2] - c.medidas[2] / 2);
    z[1] = Math.max(z[1], c.centro[2] + c.medidas[2] / 2);
  }
  const sala = { id: "area", nome, x, z };
  return {
    captura: { modo: "aberto" },
    salas: [sala],
    portas: [],
    salaEm: (px, pz) => (px >= x[0] && px < x[1] && pz >= z[0] && pz < z[1] ? "area" : null),
  };
}
