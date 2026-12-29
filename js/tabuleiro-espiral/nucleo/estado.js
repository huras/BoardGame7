import { embaralhar } from "../../vitrine-tabuleiro/nucleo/aleatorio.js";
import { areaDoAnel } from "../dados/areas.js";

const PASSO = 7919;

/**
 * Imagem por casa (ciclo por anel).
 * @param {*} mapa
 * @param {readonly object[]} areas
 * @param {number} semente
 */
export function criarImagens(mapa, areas, semente) {
  /** @type {(object|null)[]} */
  const imagens = new Array(mapa.quantidade).fill(null);
  /** @type {Map<number, number[]>} */
  const porAnel = new Map();

  for (const casa of mapa.casas) {
    if (!porAnel.has(casa.anel)) porAnel.set(casa.anel, []);
    porAnel.get(casa.anel).push(casa.id);
  }

  for (const [anel, ids] of porAnel) {
    const area = areaDoAnel(areas, anel);
    const pool = area.imagens.length > 0 ? area.imagens : [];
    if (pool.length === 0) continue;
    const ordem = embaralhar(ids, (semente + anel * PASSO) >>> 0);
    ordem.forEach((id, i) => {
      imagens[id] = pool[i % pool.length];
    });
  }
  return imagens;
}

/**
 * Imagem para uma nova ponta (anel conhecido).
 * @param {readonly object[]} areas
 * @param {number} anel
 * @param {number} semente
 * @param {number} id
 */
export function imagemDaPonta(areas, anel, semente, id) {
  const area = areaDoAnel(areas, anel);
  if (area.imagens.length === 0) return null;
  const baralho = embaralhar(area.imagens, (semente + anel * PASSO + id) >>> 0);
  return baralho[0] ?? null;
}
