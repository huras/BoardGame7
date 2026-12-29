import { embaralhar } from "../../vitrine-tabuleiro/nucleo/aleatorio.js";
import { areaDoAnel, imagemSavannah } from "../dados/areas.js";

const PASSO = 7919;

/**
 * @param {*} areas
 * @param {object} casa
 */
export function areaDaCasa(areas, casa) {
  if (casa.portal === "caverna") return areas.caverna;
  if (casa.portal === "vila") return areas.vila;
  if (casa.plano === "chanfro" || casa.chanfro) {
    return casa.dungeonTipo === "vila" ? areas.vila : areas.caverna;
  }
  if (casa.plano !== "xz") return areas.dungeon;
  if (casa.bioma === "savannah") return areas.savannah;
  return areaDoAnel(areas, casa.anel);
}

/**
 * @param {*} mapa
 * @param {*} areas
 * @param {number} semente
 */
export function criarImagens(mapa, areas, semente) {
  /** @type {(object|null)[]} */
  const imagens = new Array(mapa.quantidade).fill(null);

  for (const casa of mapa.casas) {
    const area = areaDaCasa(areas, casa);

    if (casa.bioma === "savannah" && casa.savannahIndice != null) {
      imagens[casa.id] = imagemSavannah(areas, casa.savannahIndice);
      continue;
    }

    if (!area.imagens.length) {
      imagens[casa.id] = null;
      continue;
    }
    const baralho = embaralhar(
      area.imagens,
      (semente + casa.id * PASSO) >>> 0,
    );
    imagens[casa.id] = baralho[0] ?? null;
  }
  return imagens;
}

/**
 * @param {*} areas
 * @param {object} casa
 * @param {number} semente
 */
export function imagemDaCasa(areas, casa, semente) {
  if (casa.bioma === "savannah" && casa.savannahIndice != null) {
    return imagemSavannah(areas, casa.savannahIndice);
  }
  const area = areaDaCasa(areas, casa);
  if (!area.imagens.length) return null;
  return embaralhar(area.imagens, (semente + casa.id * PASSO) >>> 0)[0] ?? null;
}
