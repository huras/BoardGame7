import {
  chancesNoTile,
  coletarAurasDoBoard,
  formatarChancePct,
} from "./motor-drops.js";
import { obterTabelaDrop } from "./definicoes-drops.js";

/**
 * Cache O(1) de chances por tile — rebuild quando auras mudam.
 */
export class CacheDrops {
  #cenario = null;
  /** @type {() => Array<{ espacoId: string, carta: object | null }>} */
  #obterCartasBoard = () => [];
  /** @type {() => string[]} */
  #obterIdsEspacos = () => [];
  /** @type {() => (id: string) => number} */
  #obterEspacoLivre = () => () => 0;
  /** @type {Map<string, Array<{ cartaId: string, rotulo: string, chance: number, texto: string }>>} */
  #porTile = new Map();
  #sujo = true;

  /**
   * @param {{
   *   obterCenario: () => object | null,
   *   obterCartasBoard: () => Array<{ espacoId: string, carta: object | null }>,
   *   obterIdsEspacos: () => string[],
   *   obterEspacoLivre: () => (id: string) => number,
   * }} deps
   */
  constructor(deps) {
    this.#obterCenario = deps.obterCenario;
    this.#obterCartasBoard = deps.obterCartasBoard;
    this.#obterIdsEspacos = deps.obterIdsEspacos;
    this.#obterEspacoLivre = deps.obterEspacoLivre;
  }

  #obterCenario = () => null;

  invalidar() {
    this.#sujo = true;
    this.#porTile.clear();
  }

  rebuild() {
    this.#porTile.clear();
    const cenario = this.#obterCenario();
    this.#cenario = cenario;
    if (!obterTabelaDrop(cenario)) {
      this.#sujo = false;
      return;
    }

    const auras = coletarAurasDoBoard(this.#obterCartasBoard());
    const espacoLivreFn = this.#obterEspacoLivre() || (() => 0);

    for (const tileId of this.#obterIdsEspacos()) {
      const espacoLivre = Number(espacoLivreFn(tileId)) || 0;
      const chances = chancesNoTile(tileId, { cenario, auras, espacoLivre });
      this.#porTile.set(
        tileId,
        chances
          .filter((c) => c.chance > 0)
          .map((c) => ({
            cartaId: c.cartaId,
            rotulo: c.rotulo,
            chance: c.chance,
            texto: `${c.rotulo} ${formatarChancePct(c.chance)}`,
          }))
      );
    }

    this.#sujo = false;
  }

  #garantir() {
    if (this.#sujo) this.rebuild();
  }

  /**
   * @param {string} tileId
   * @returns {Array<{ cartaId: string, rotulo: string, chance: number, texto: string }>}
   */
  obter(tileId) {
    this.#garantir();
    return this.#porTile.get(tileId) || [];
  }

  /**
   * Contexto fresco para rolagem (não usa cache de pesos — auras atuais).
   */
  contextoRolagem(tileId) {
    const cenario = this.#obterCenario();
    const auras = coletarAurasDoBoard(this.#obterCartasBoard());
    const espacoLivreFn = this.#obterEspacoLivre() || (() => 0);
    return {
      cenario,
      auras,
      espacoLivre: Number(espacoLivreFn(tileId)) || 0,
    };
  }
}
