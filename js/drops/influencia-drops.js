/**
 * Resumo legível de como uma carta no tabuleiro altera os sorteios ao redor.
 * Compara as chances dos tiles no raio com e sem a aura dela.
 */
import {
  AURAS_DROP,
  obterTabelaDrop,
  raioDaAura,
} from "./definicoes-drops.js";
import { chancesNoTile, coletarAurasDoBoard } from "./motor-drops.js";
import { distanciaManhattan } from "../peca-jogador.js";

/** Diferença abaixo disso é ruído de ponto flutuante. */
const EPSILON = 1e-6;

function idDaCarta(carta) {
  return String(carta?.cartaId || carta?.id || "");
}

export function cartaInfluenciaDrops(carta) {
  return Boolean(AURAS_DROP[idDaCarta(carta)]);
}

/**
 * @typedef {{
 *   cartaId: string,
 *   rotulo: string,
 *   fator: number,
 *   bloqueado: boolean,
 *   chanceAntes: number,
 *   chanceDepois: number,
 * }} LinhaInfluencia
 *
 * @param {string} espacoId tile onde a carta está
 * @param {object} carta instância da carta
 * @param {{
 *   obterCenario: () => object,
 *   obterCartasBoard: () => Array<{ espacoId: string, carta: object }>,
 *   obterIdsEspacos: () => string[],
 *   obterOcupado: () => (id: string) => boolean,
 * }} deps
 * @returns {{ raio: number, tilesAfetados: number, linhas: LinhaInfluencia[] } | null}
 */
export function resumirInfluenciaDrops(espacoId, carta, deps) {
  const cartaId = idDaCarta(carta);
  const aura = AURAS_DROP[cartaId];
  if (!aura || !espacoId) return null;

  const cenario = deps?.obterCenario?.();
  if (!obterTabelaDrop(cenario)?.length) return null;

  const auras = coletarAurasDoBoard(deps?.obterCartasBoard?.() || []);
  const indice = auras.findIndex(
    (a) => a.espacoId === espacoId && a.cartaId === cartaId
  );
  const semEla = indice >= 0 ? auras.filter((_, i) => i !== indice) : auras;

  const espacoLivreDe = deps?.obterEspacoLivre?.() || (() => 0);
  const idsEspacos = deps?.obterIdsEspacos?.() || [];
  const raio = raioDaAura(cartaId);

  const acumulado = new Map();
  let tilesAfetados = 0;

  for (const tileId of idsEspacos) {
    if (distanciaManhattan(tileId, espacoId) > raio) continue;
    const espacoLivre = Number(espacoLivreDe(tileId)) || 0;
    if (espacoLivre <= 0) continue;

    const antes = chancesNoTile(tileId, {
      cenario,
      auras: semEla,
      espacoLivre,
    });
    const depois = chancesNoTile(tileId, { cenario, auras, espacoLivre });
    if (!antes.length || !depois.length) continue;

    tilesAfetados += 1;
    const mapaAntes = new Map(antes.map((c) => [c.cartaId, c.chance]));

    for (const item of depois) {
      const registro = acumulado.get(item.cartaId) || {
        cartaId: item.cartaId,
        rotulo: item.rotulo,
        somaAntes: 0,
        somaDepois: 0,
      };
      registro.somaAntes += mapaAntes.get(item.cartaId) ?? 0;
      registro.somaDepois += item.chance;
      acumulado.set(item.cartaId, registro);
    }
  }

  if (!tilesAfetados) return null;

  const bloqueados = new Set(aura.zerar || []);
  const multiplicadores = aura.multiplicadores || {};
  const linhas = [];

  for (const registro of acumulado.values()) {
    const chanceAntes = registro.somaAntes / tilesAfetados;
    const chanceDepois = registro.somaDepois / tilesAfetados;
    if (Math.abs(chanceDepois - chanceAntes) < EPSILON) continue;
    linhas.push({
      cartaId: registro.cartaId,
      rotulo: registro.rotulo,
      fator: Number(multiplicadores[registro.cartaId]) || 1,
      bloqueado: bloqueados.has(registro.cartaId),
      chanceAntes,
      chanceDepois,
    });
  }

  if (!linhas.length) return null;

  // Maiores ganhos primeiro; bloqueios sempre no fim.
  linhas.sort((a, b) => {
    if (a.bloqueado !== b.bloqueado) return a.bloqueado ? 1 : -1;
    return (
      b.chanceDepois - b.chanceAntes - (a.chanceDepois - a.chanceAntes)
    );
  });

  return { raio, tilesAfetados, linhas };
}
