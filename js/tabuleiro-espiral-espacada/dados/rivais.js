/**
 * Rivais: personagens da tribo que ficaram no tabuleiro e jogam como o
 * jogador (rolam o dado, compram/encontram cartas, sobem de nível, acampam).
 * O estado tem o mesmo formato do jogador para reaproveitar as regras de combate.
 */

import {
  CARTA_BUFALO,
  CARTA_ZEBRA,
  CARTA_ZEBRA_GREVY,
  CARTAS_TRIBO_SAVANNAH,
  JOGADOR_INICIAL,
} from "./combate.js";
import { CARTAS_OBJETO, CHANCE_OBJETO_SAVANNAH, cartaNovaNoTile } from "./objetos.js";

const IDS_TRIBO = new Set(CARTAS_TRIBO_SAVANNAH.map((c) => c.id));
const ANIMAIS_SAVANNAH = Object.freeze([CARTA_ZEBRA_GREVY, CARTA_BUFALO, CARTA_ZEBRA]);

/**
 * @typedef {{
 *   idCasa: number,
 *   carta: object,
 *   nome: string,
 *   nivel: number,
 *   exp: number,
 *   hp: number,
 *   hpMax: number,
 *   str: number,
 *   comida: number,
 *   objetos: object[],
 *   desmaiado: boolean,
 * }} Rival
 */

/**
 * Carta que vira rival ao ficar no tabuleiro (personagem com peça em pé).
 * @param {object | null | undefined} carta
 */
export function ehCartaDeRival(carta) {
  return Boolean(carta && IDS_TRIBO.has(carta.id) && carta.imagemPeca);
}

/**
 * Rival novo a partir da carta: STR da carta, HP base do jogador.
 * @param {object} carta
 * @param {number} idCasa
 * @returns {Rival}
 */
export function criarRival(carta, idCasa) {
  return {
    idCasa,
    carta,
    nome: carta.nome ?? "Rival",
    nivel: JOGADOR_INICIAL.nivel,
    exp: 0,
    hp: JOGADOR_INICIAL.hpMax,
    hpMax: JOGADOR_INICIAL.hpMax,
    str: carta.str ?? JOGADOR_INICIAL.str,
    comida: 0,
    objetos: [],
    desmaiado: false,
  };
}

/**
 * Carta que o rival compra: tribo vira um animal (novos rivais só surgem
 * pelo jogador), o resto segue a compra normal.
 * @param {object} casa
 * @param {() => number} [aleatorio]
 */
export function cartaParaRival(casa, aleatorio = Math.random) {
  const carta = cartaNovaNoTile(casa);
  if (!IDS_TRIBO.has(carta.id)) return carta;
  if (CARTAS_OBJETO.length > 0 && aleatorio() < CHANCE_OBJETO_SAVANNAH) {
    return { ...CARTAS_OBJETO[Math.floor(aleatorio() * CARTAS_OBJETO.length)] };
  }
  return ANIMAIS_SAVANNAH[Math.floor(aleatorio() * ANIMAIS_SAVANNAH.length)];
}

/**
 * HP esgotado: desmaia (perde o próximo turno).
 * @param {Rival} rival
 * @returns {boolean} true se desmaiou agora
 */
export function verificarDesmaio(rival) {
  if (rival.hp > 0 || rival.desmaiado) return false;
  rival.hp = 0;
  rival.desmaiado = true;
  return true;
}

/**
 * Turno perdido pelo desmaio: acorda com metade do HP (arredondado pra cima).
 * @param {Rival} rival
 */
export function acordarDoDesmaio(rival) {
  rival.desmaiado = false;
  rival.hp = Math.ceil(rival.hpMax / 2);
}

/**
 * Carta de combate do rival quando o jogador o enfrenta (STR atual).
 * @param {Rival} rival
 * @param {number} strAtual STR efetiva (base + objetos)
 */
export function cartaDeCombateDoRival(rival, strAtual) {
  return { ...rival.carta, str: strAtual };
}
