import {
  CAPACIDADE_TILE,
  criarInstanciaCarta,
  custoEspacoDaCarta,
  custoEspacoDoCatalogo,
  embaralhar,
  idEspaco,
  montarDeck,
  recriarCarta,
  serializarCarta,
} from "./dados-cartas.js";

/**
 * Builds the deck from scenario data, spreads it onto tiles, tracks the hand.
 * Safe against incomplete/evolving deck lists (unknown ids are skipped upstream).
 *
 * Cada casa comporta CAPACIDADE_TILE pontos de espaço e guarda uma lista de
 * cartas; cada carta consome `custoEspaco` pontos.
 */
export class Baralho {
  #mao = [];
  /** @type {Map<string, object[]>} */
  #noTabuleiro = new Map();
  #naoEspalhadas = [];
  #aoMudarMao;

  constructor({ aoMudarMao } = {}) {
    this.#aoMudarMao = aoMudarMao;
  }

  get mao() {
    return this.#mao.slice();
  }

  get totalNoTabuleiro() {
    let total = 0;
    for (const cartas of this.#noTabuleiro.values()) total += cartas.length;
    return total;
  }

  /** Adiciona a carta na casa sem validar espaço (uso interno do setup). */
  #empilhar(idEspacoAlvo, carta) {
    const atuais = this.#noTabuleiro.get(idEspacoAlvo);
    if (atuais) atuais.push(carta);
    else this.#noTabuleiro.set(idEspacoAlvo, [carta]);
  }

  /**
   * Places fixed scenario cards, then randomly deals the scenario deck.
   * @param {string[]} idsEspacos
   * @param {{ excluirIds?: string[], composicao?: Array<{cartaId:string,quantidade:number}>, cartasFixas?: Array<{cartaId:string,linha:number,coluna:number}> }} opcoes
   */
  espalharNosEspacos(idsEspacos, opcoes = {}) {
    const {
      excluirIds = [],
      composicao = [],
      cartasFixas = [],
    } = opcoes;

    const exclusoes = new Set(excluirIds);
    this.#noTabuleiro.clear();
    this.#naoEspalhadas = [];

    for (const fixa of cartasFixas) {
      const espacoId = idEspaco(fixa.linha, fixa.coluna);
      const carta = criarInstanciaCarta(fixa.cartaId);
      if (!carta) {
        console.warn(`[cartas] Fixed card skipped:`, fixa);
        continue;
      }
      if (!idsEspacos.includes(espacoId)) {
        console.warn(`[cartas] Fixed card tile missing: ${espacoId}`);
        continue;
      }
      this.#empilhar(espacoId, carta);
      exclusoes.add(espacoId);
    }

    const alvos = embaralhar(
      idsEspacos.filter((id) => id && !exclusoes.has(id))
    );
    const deck = embaralhar(montarDeck(composicao));

    const limite = Math.min(deck.length, alvos.length);
    for (let i = 0; i < limite; i += 1) {
      this.#empilhar(alvos[i], deck[i]);
    }

    if (deck.length > limite) {
      this.#naoEspalhadas = deck.slice(limite);
      console.info(
        `[cartas] ${this.#naoEspalhadas.length} card(s) left undealt (more cards than free tiles).`
      );
    }

    return this.#noTabuleiro;
  }

  /** @returns {object[]} lista viva não é exposta — sempre uma cópia rasa. */
  obterCartasNoEspaco(idEspacoAlvo) {
    return (this.#noTabuleiro.get(idEspacoAlvo) || []).slice();
  }

  /** Primeira carta da casa (compatibilidade com hover, HUD e telas 1-carta). */
  obterCartaNoEspaco(idEspacoAlvo) {
    return this.#noTabuleiro.get(idEspacoAlvo)?.[0] || null;
  }

  temCartaNoEspaco(idEspacoAlvo) {
    return Boolean(this.#noTabuleiro.get(idEspacoAlvo)?.length);
  }

  /** Pontos de espaço consumidos pelas cartas já na casa. */
  espacoUsado(idEspacoAlvo) {
    const cartas = this.#noTabuleiro.get(idEspacoAlvo);
    if (!cartas?.length) return 0;
    return cartas.reduce((total, carta) => total + custoEspacoDaCarta(carta), 0);
  }

  espacoLivre(idEspacoAlvo) {
    return Math.max(0, CAPACIDADE_TILE - this.espacoUsado(idEspacoAlvo));
  }

  cabeNoEspaco(idEspacoAlvo, cartaId) {
    return custoEspacoDoCatalogo(cartaId) <= this.espacoLivre(idEspacoAlvo);
  }

  /**
   * Places a new card instance on a tile that still has room (dynamic drops).
   * @returns {object | null}
   */
  colocarNoEspaco(idEspacoAlvo, cartaId) {
    if (!idEspacoAlvo || !cartaId) return null;
    const carta = criarInstanciaCarta(cartaId);
    if (!carta) return null;
    if (custoEspacoDaCarta(carta) > this.espacoLivre(idEspacoAlvo)) return null;
    this.#empilhar(idEspacoAlvo, carta);
    return carta;
  }

  /** @returns {Array<{ espacoId: string, carta: object }>} */
  listarCartasNoTabuleiro() {
    const lista = [];
    for (const [espacoId, cartas] of this.#noTabuleiro) {
      for (const carta of cartas) lista.push({ espacoId, carta });
    }
    return lista;
  }

  /**
   * Remove a carta da casa. Sem `idCarta`, age sobre a primeira.
   * @returns {object | null}
   */
  #removerDoEspaco(idEspacoAlvo, idCarta) {
    const cartas = this.#noTabuleiro.get(idEspacoAlvo);
    if (!cartas?.length) return null;
    const idx = idCarta
      ? cartas.findIndex((c) => c.id === idCarta || c.cartaId === idCarta)
      : 0;
    if (idx < 0) return null;
    const [carta] = cartas.splice(idx, 1);
    if (!cartas.length) this.#noTabuleiro.delete(idEspacoAlvo);
    return carta;
  }

  coletarDoEspaco(idEspacoAlvo, idCarta = null) {
    const carta = this.#removerDoEspaco(idEspacoAlvo, idCarta);
    if (!carta) return null;

    this.#mao.push(carta);
    this.#aoMudarMao?.(this.mao, carta);
    return carta;
  }

  /** Removes a card from the board without adding it to the player hand. */
  descartarDoEspaco(idEspacoAlvo, idCarta = null) {
    return this.#removerDoEspaco(idEspacoAlvo, idCarta);
  }

  /** Adds a card instance straight into the hand (quest gifts, etc.). */
  adicionarAMao(carta) {
    if (!carta) return null;
    this.#mao.push(carta);
    this.#aoMudarMao?.(this.mao, carta);
    return carta;
  }

  /**
   * Removes a card from the hand by instance id (or catalog id if unique).
   * @returns {object | null}
   */
  descartarDaMao(idAlvo) {
    if (!idAlvo) return null;
    const idx = this.#mao.findIndex(
      (c) => c.id === idAlvo || c.cartaId === idAlvo
    );
    if (idx < 0) return null;
    const [carta] = this.#mao.splice(idx, 1);
    this.#aoMudarMao?.(this.mao, null);
    return carta;
  }

  /** Clears only board cards; the hand is kept across scenario transitions. */
  limparTabuleiro() {
    this.#noTabuleiro.clear();
    this.#naoEspalhadas = [];
  }

  idsComCarta() {
    return [...this.#noTabuleiro.keys()];
  }

  serializar() {
    const tabuleiro = {};
    for (const [espacoId, cartas] of this.#noTabuleiro) {
      const salvas = cartas.map(serializarCarta).filter(Boolean);
      if (salvas.length) tabuleiro[espacoId] = salvas;
    }
    return {
      mao: this.#mao.map(serializarCarta).filter(Boolean),
      tabuleiro,
      naoEspalhadas: this.#naoEspalhadas.map(serializarCarta).filter(Boolean),
    };
  }

  restaurarEstado({ mao = [], tabuleiro = {}, naoEspalhadas = [] } = {}) {
    this.#mao = (mao || []).map(recriarCarta).filter(Boolean);
    this.#noTabuleiro.clear();
    for (const [espacoId, salvo] of Object.entries(tabuleiro || {})) {
      // Saves antigos guardavam uma única carta por casa (objeto, não lista).
      const salvas = Array.isArray(salvo) ? salvo : [salvo];
      const cartas = salvas.map(recriarCarta).filter(Boolean);
      if (cartas.length) this.#noTabuleiro.set(espacoId, cartas);
    }
    this.#naoEspalhadas = (naoEspalhadas || []).map(recriarCarta).filter(Boolean);
    this.#aoMudarMao?.(this.mao);
  }
}
