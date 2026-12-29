/**
 * Cartas que ficam deitadas no tile (animais e objetos) — reencontráveis ao
 * parar de novo. Não andam (só rivais jogam). Personagens da tribo não ficam
 * aqui: viram rivais. Em casa com névoa ficam ocultos.
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../../dados/parametros.js";
import { FUNDO_BARALHO_SAVANNAH } from "./constantes.js";
import { criarPecaCarta } from "./peca-carta.js";
import { criarFaceCarta, criarTexturaVerso } from "./textura-carta.js";

/**
 * @typedef {{
 *   carta: object,
 *   peca: ReturnType<typeof criarPecaCarta>,
 *   raiz: THREE.Group,
 *   centro: THREE.Vector3,
 *   ocultaNoEncontro: boolean,
 *   naNevoa: boolean,
 * }} ItemResidual
 */

/**
 * Ponto da raiz da peça sobre o tile.
 * @param {{ plano: string, mundo: { x: number, y: number, z: number } }} casa
 * @param {THREE.Vector3} saida
 */
function posicaoNoTile(casa, saida) {
  const m = casa.mundo;
  const y = (casa.plano === "xz" ? 0 : m.y) + (P.alturaPeca ?? 0.22) + 0.03;
  return saida.set(m.x, y, m.z);
}

/**
 * @param {{
 *   cena: THREE.Scene,
 *   pedirQuadro: () => void,
 *   casaRevelada?: (idCasa: number) => boolean,
 *   aoMudarOcupacao?: (idCasa: number) => void,
 * }} opcoes
 */
export function criarCartasResiduais({
  cena,
  pedirQuadro,
  casaRevelada = () => true,
  aoMudarOcupacao = () => {},
}) {
  /** @type {Map<number, ItemResidual>} */
  const porCasa = new Map();
  /** @type {THREE.Texture | null} */
  let texturaVerso = null;

  async function garantirVerso() {
    if (!texturaVerso) {
      texturaVerso = await criarTexturaVerso(FUNDO_BARALHO_SAVANNAH);
    }
    return texturaVerso;
  }

  /**
   * @param {number} idCasa
   */
  function remover(idCasa) {
    const item = porCasa.get(idCasa);
    if (!item) return;
    cena.remove(item.raiz);
    item.peca.destruir();
    porCasa.delete(idCasa);
    pedirQuadro();
    aoMudarOcupacao(idCasa);
  }

  /**
   * Move a carta dentro do tile (vaga ao dividir o tile com peças em pé).
   * @param {number} idCasa
   * @param {{ dx: number, dz: number }} vaga
   */
  function deslocar(idCasa, { dx, dz }) {
    const item = porCasa.get(idCasa);
    if (!item) return;
    item.raiz.position.set(item.centro.x + dx, item.centro.y, item.centro.z + dz);
    pedirQuadro();
  }

  /**
   * Deixa a carta full-art deitada no tile (visível no mapa).
   * @param {object} casa
   * @param {object} carta
   */
  async function deixarNoTile(casa, carta) {
    const anterior = porCasa.get(casa.id);
    if (anterior) {
      cena.remove(anterior.raiz);
      anterior.peca.destruir();
      porCasa.delete(casa.id);
    }

    const [verso, face] = await Promise.all([garantirVerso(), criarFaceCarta(carta)]);
    const peca = criarPecaCarta(face, verso);

    const raiz = new THREE.Group();
    raiz.name = "carta-residual";
    posicaoNoTile(casa, raiz.position);

    const escala = (P.deckEscalaNoTile ?? 0.36) * 0.92;
    // Face (+Z) para cima após −90° em X
    peca.grupo.rotation.set(-Math.PI / 2, 0, 0.08);
    peca.grupo.scale.setScalar(escala);
    peca.grupo.position.set(0.1, 0, 0.08);
    raiz.add(peca.grupo);
    cena.add(raiz);

    /** @type {ItemResidual} */
    const item = {
      carta,
      peca,
      raiz,
      centro: raiz.position.clone(),
      ocultaNoEncontro: false,
      naNevoa: !casaRevelada(casa.id),
    };
    aplicarVisibilidade(item);
    porCasa.set(casa.id, item);
    pedirQuadro();
    aoMudarOcupacao(casa.id);
  }

  /** @param {ItemResidual} item */
  function aplicarVisibilidade(item) {
    item.raiz.visible = !item.ocultaNoEncontro && !item.naNevoa;
  }

  /** Reavalia a névoa de todas as peças (chame quando uma casa for revelada). */
  function sincronizarNevoa() {
    for (const [idCasa, item] of porCasa) {
      const naNevoa = !casaRevelada(idCasa);
      if (naNevoa === item.naNevoa) continue;
      item.naNevoa = naNevoa;
      aplicarVisibilidade(item);
      pedirQuadro();
    }
  }

  /**
   * Esconde temporariamente (durante reencontro).
   * @param {number} idCasa
   * @param {boolean} visivel
   */
  function definirVisivel(idCasa, visivel) {
    const item = porCasa.get(idCasa);
    if (item) {
      item.ocultaNoEncontro = !visivel;
      aplicarVisibilidade(item);
      pedirQuadro();
    }
  }

  /**
   * @param {number} idCasa
   */
  function obterCarta(idCasa) {
    return porCasa.get(idCasa)?.carta ?? null;
  }

  /**
   * @param {number} idCasa
   */
  function tem(idCasa) {
    return porCasa.has(idCasa);
  }

  /**
   * @returns {{ idCasa: number, carta: object }[]}
   */
  function listar() {
    return [...porCasa].map(([idCasa, item]) => ({ idCasa, carta: item.carta }));
  }

  function destruirTudo() {
    for (const id of [...porCasa.keys()]) remover(id);
    if (texturaVerso) {
      texturaVerso.dispose();
      texturaVerso = null;
    }
  }

  return Object.freeze({
    deixarNoTile,
    remover,
    deslocar,
    sincronizarNevoa,
    definirVisivel,
    obterCarta,
    tem,
    listar,
    destruirTudo,
  });
}
