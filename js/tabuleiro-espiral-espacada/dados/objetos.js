/**
 * Cartas de objeto (inventário do jogador, máx. 5).
 */

import { cartaSavannahDaCasa } from "./combate.js";

export const LIMITE_OBJETOS = 5;

/** Chance de achar um objeto no lugar do animal ao comprar no tile. */
export const CHANCE_OBJETO_SAVANNAH = 0.2;

export const CARTA_LANCA_CACA = Object.freeze({
  id: "hunting-spear",
  tipo: "objeto",
  nome: "Lança de caça",
  nomeCientifico: null,
  str: null,
  fullArt: true,
  bioma: "savannah",
  url: "assets/fire-emblem/cat-womans/savannah/hunting-spear.jpg",
  efeito: "caca-arremesso-extra",
  /** STR extra enquanto estiver no inventário. */
  bonusStr: 1,
  texto:
    "Objeto. +1 STR. Na caça, você ganha um arremesso extra.",
});

export const CARTAS_OBJETO = Object.freeze([CARTA_LANCA_CACA]);

/**
 * @param {{ objetos?: object[] }} jogador
 * @param {string} id
 */
export function temObjeto(jogador, id) {
  return (jogador.objetos ?? []).some((c) => c.id === id);
}

/**
 * @param {{ objetos?: object[] }} jogador
 */
export function temLancaCaca(jogador) {
  return temObjeto(jogador, CARTA_LANCA_CACA.id);
}

/**
 * STR extra dos objetos do inventário. Cópias do mesmo objeto não acumulam.
 * @param {{ objetos?: { id: string, bonusStr?: number }[] }} jogador
 */
export function bonusStrDosObjetos(jogador) {
  const porId = new Map();
  for (const objeto of jogador.objetos ?? []) {
    if (objeto.bonusStr) porId.set(objeto.id, objeto.bonusStr);
  }
  let total = 0;
  for (const bonus of porId.values()) total += bonus;
  return total;
}

/**
 * STR usada no combate: base (níveis) + objetos.
 * @param {{ str: number, objetos?: object[] }} jogador
 */
export function strEfetiva(jogador) {
  return jogador.str + bonusStrDosObjetos(jogador);
}

/**
 * Carta nova ao comprar no tile (objeto aleatório ou animal da savannah).
 * @param {object} casa
 */
export function cartaNovaNoTile(casa) {
  if (
    CARTAS_OBJETO.length > 0 &&
    Math.random() < CHANCE_OBJETO_SAVANNAH
  ) {
    const i = Math.floor(Math.random() * CARTAS_OBJETO.length);
    // Cópia: várias lanças no inventário não compartilham a mesma ref.
    return { ...CARTAS_OBJETO[i] };
  }
  return cartaSavannahDaCasa(casa);
}

/**
 * @param {object} carta
 */
export function ehObjeto(carta) {
  return carta?.tipo === "objeto";
}
