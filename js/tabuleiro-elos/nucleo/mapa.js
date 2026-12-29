/**
 * Mapa estático: 9 anéis ocos 5×5 (sem casas no buraco) ligados por pontes
 * de 3 casas nos meios das bordas. Grafo 4-vizinhos para movimento.
 */

import { PARAMETROS as P } from "../dados/parametros.js";

const DIR = Object.freeze([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]);

function chaveCelula(x, z) {
  return `${x},${z}`;
}

function meioDaBorda() {
  return (P.tamanhoAnel - 1) >> 1;
}

function passoEntreAneis() {
  return P.tamanhoAnel + P.comprimentoPonte;
}

function extensaoGrade() {
  const g = P.gradeAneis;
  return g * P.tamanhoAnel + (g - 1) * P.comprimentoPonte;
}

/**
 * Origem (canto superior-esquerdo) do anel na grade de células.
 * @param {number} anelLinha
 * @param {number} anelColuna
 */
function origemDoAnel(anelLinha, anelColuna) {
  const passo = passoEntreAneis();
  return { x: anelColuna * passo, z: anelLinha * passo };
}

function indiceAnel(anelLinha, anelColuna) {
  return anelLinha * P.gradeAneis + anelColuna;
}

/**
 * Gera o mapa completo uma vez. Imutável na prática (arrays congelados).
 * @returns {{
 *   casas: readonly object[],
 *   porCelula: Map<string, number>,
 *   vizinhos: readonly number[][],
 *   extensao: number,
 *   deslocamento: number,
 *   idInicial: number,
 *   casasPorAnel: readonly number[][],
 * }}
 */
export function construirMapa() {
  const tamanho = P.tamanhoAnel;
  const ponteLen = P.comprimentoPonte;
  const grade = P.gradeAneis;
  const meio = meioDaBorda();
  const extensao = extensaoGrade();
  const deslocamento = (extensao - 1) / 2;

  /** @type {object[]} */
  const casas = [];
  /** @type {Map<string, number>} */
  const porCelula = new Map();

  function adicionarCasa(parcial) {
    const id = casas.length;
    const mundo = {
      x: parcial.x - deslocamento,
      z: parcial.z - deslocamento,
    };
    const casa = {
      id,
      x: parcial.x,
      z: parcial.z,
      mundo,
      tipo: parcial.tipo,
      anel: parcial.anel ?? null,
      aneisLigados: parcial.aneisLigados ?? null,
    };
    casas.push(casa);
    porCelula.set(chaveCelula(parcial.x, parcial.z), id);
    return id;
  }

  // Anéis ocos
  for (let ar = 0; ar < grade; ar += 1) {
    for (let ac = 0; ac < grade; ac += 1) {
      const anel = indiceAnel(ar, ac);
      const { x: ox, z: oz } = origemDoAnel(ar, ac);
      for (let lz = 0; lz < tamanho; lz += 1) {
        for (let lx = 0; lx < tamanho; lx += 1) {
          const naBorda = lx === 0 || lx === tamanho - 1 || lz === 0 || lz === tamanho - 1;
          if (!naBorda) continue;
          adicionarCasa({
            x: ox + lx,
            z: oz + lz,
            tipo: "anel",
            anel,
          });
        }
      }
    }
  }

  // Pontes horizontais (meio da borda direita → esquerda)
  for (let ar = 0; ar < grade; ar += 1) {
    for (let ac = 0; ac < grade - 1; ac += 1) {
      const { x: ox, z: oz } = origemDoAnel(ar, ac);
      const a = indiceAnel(ar, ac);
      const b = indiceAnel(ar, ac + 1);
      for (let i = 0; i < ponteLen; i += 1) {
        adicionarCasa({
          x: ox + tamanho + i,
          z: oz + meio,
          tipo: "ponte",
          aneisLigados: [a, b],
        });
      }
    }
  }

  // Pontes verticais (meio da borda inferior → superior)
  for (let ar = 0; ar < grade - 1; ar += 1) {
    for (let ac = 0; ac < grade; ac += 1) {
      const { x: ox, z: oz } = origemDoAnel(ar, ac);
      const a = indiceAnel(ar, ac);
      const b = indiceAnel(ar + 1, ac);
      for (let i = 0; i < ponteLen; i += 1) {
        adicionarCasa({
          x: ox + meio,
          z: oz + tamanho + i,
          tipo: "ponte",
          aneisLigados: [a, b],
        });
      }
    }
  }

  // Adjacência 4-vizinhos
  /** @type {number[][]} */
  const vizinhos = casas.map(() => []);
  for (const casa of casas) {
    for (const [dx, dz] of DIR) {
      const idViz = porCelula.get(chaveCelula(casa.x + dx, casa.z + dz));
      if (idViz != null) vizinhos[casa.id].push(idViz);
    }
  }

  /** @type {number[][]} */
  const casasPorAnel = Array.from({ length: grade * grade }, () => []);
  for (const casa of casas) {
    if (casa.tipo === "anel" && casa.anel != null) {
      casasPorAnel[casa.anel].push(casa.id);
    }
  }

  // Peão: meio da borda superior do anel central
  const centro = (grade - 1) >> 1;
  const { x: oxC, z: ozC } = origemDoAnel(centro, centro);
  const idInicial = porCelula.get(chaveCelula(oxC + meio, ozC));
  if (idInicial == null) {
    throw new Error("Falha ao localizar casa inicial do peão.");
  }

  // Centros dos buracos 3×3 (só decoração — fora do grafo)
  const ladoBuraco = tamanho - 2;
  /** @type {object[]} */
  const buracos = [];
  for (let ar = 0; ar < grade; ar += 1) {
    for (let ac = 0; ac < grade; ac += 1) {
      const anel = indiceAnel(ar, ac);
      const { x: ox, z: oz } = origemDoAnel(ar, ac);
      const cx = ox + meio;
      const cz = oz + meio;
      buracos.push(
        Object.freeze({
          anel,
          x: cx,
          z: cz,
          lado: ladoBuraco,
          mundo: Object.freeze({
            x: cx - deslocamento,
            z: cz - deslocamento,
          }),
        }),
      );
    }
  }

  return Object.freeze({
    casas: Object.freeze(casas),
    porCelula,
    vizinhos: Object.freeze(vizinhos.map((lista) => Object.freeze(lista))),
    extensao,
    deslocamento,
    idInicial,
    casasPorAnel: Object.freeze(casasPorAnel.map((lista) => Object.freeze(lista))),
    quantidadeAneis: grade * grade,
    buracos: Object.freeze(buracos),
  });
}

/**
 * @param {ReturnType<typeof construirMapa>} mapa
 * @param {number} id
 */
export function posicaoMundoDaCasa(mapa, id) {
  return mapa.casas[id].mundo;
}

/**
 * @param {ReturnType<typeof construirMapa>} mapa
 * @param {number} id
 * @param {number} deltaX  +1 leste / -1 oeste
 * @param {number} deltaZ  +1 sul / -1 norte
 */
export function vizinhaNoMapa(mapa, id, deltaX, deltaZ) {
  const casa = mapa.casas[id];
  const alvo = mapa.porCelula.get(chaveCelula(casa.x + deltaX, casa.z + deltaZ));
  return alvo ?? id;
}
