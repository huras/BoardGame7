import { criarTrimesh } from "./mundo-fisico.js";

/** Células da grade do terreno por lado de cada bloco de colisão. */
const CELULAS_POR_BLOCO = 8;

/**
 * Colisão do chão da savana em blocos de trimesh recortados da própria
 * malha desenhada (mesmos vértices e mesma diagonal de cada célula), então o
 * pé nunca afunda nem flutua entre os vértices. Os blocos são carregados sob
 * demanda pelo gerenciador de colisores.
 */
export function criarProvedorTerreno({ geometria, segmentos, tamanho }) {
  const posicoes = geometria.attributes.position.array;
  const indices = geometria.index.array;
  const celula = tamanho / segmentos;
  const meio = tamanho / 2;
  const blocosPorLado = Math.ceil(segmentos / CELULAS_POR_BLOCO);
  const tamanhoBloco = celula * CELULAS_POR_BLOCO;

  /**
   * Põe em `saida` a chave de cada bloco que toca o quadrado de lado 2·raio
   * em volta de (x, z). Chaves do terreno são negativas.
   */
  function chavesPerto(x, y, z, raio, saida) {
    const bx0 = Math.max(0, Math.floor((x - raio + meio) / tamanhoBloco));
    const bx1 = Math.min(blocosPorLado - 1, Math.floor((x + raio + meio) / tamanhoBloco));
    const bz0 = Math.max(0, Math.floor((z - raio + meio) / tamanhoBloco));
    const bz1 = Math.min(blocosPorLado - 1, Math.floor((z + raio + meio) / tamanhoBloco));
    for (let bz = bz0; bz <= bz1; bz++) {
      for (let bx = bx0; bx <= bx1; bx++) saida.add(-1 - (bz * blocosPorLado + bx));
    }
  }

  /** Monta o bloco da chave e devolve os colisores criados. */
  function construir(chave) {
    const numero = -1 - chave;
    const bx = numero % blocosPorLado;
    const bz = Math.floor(numero / blocosPorLado);
    const ix0 = bx * CELULAS_POR_BLOCO;
    const iz0 = bz * CELULAS_POR_BLOCO;
    const ix1 = Math.min(segmentos, ix0 + CELULAS_POR_BLOCO);
    const iz1 = Math.min(segmentos, iz0 + CELULAS_POR_BLOCO);
    const remapa = new Map();
    const vertices = [];
    const triangulos = [];
    for (let iz = iz0; iz < iz1; iz++) {
      for (let ix = ix0; ix < ix1; ix++) {
        const base = (iz * segmentos + ix) * 6;
        for (let k = 0; k < 6; k++) {
          const v = indices[base + k];
          let local = remapa.get(v);
          if (local === undefined) {
            local = vertices.length / 3;
            remapa.set(v, local);
            vertices.push(posicoes[v * 3], posicoes[v * 3 + 1], posicoes[v * 3 + 2]);
          }
          triangulos.push(local);
        }
      }
    }
    return [criarTrimesh(new Float32Array(vertices), new Uint32Array(triangulos))];
  }

  return { chavesPerto, construir };
}
