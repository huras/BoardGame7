/**
 * Save/load em slots no localStorage. Cartas viram ids (o catálogo reconstrói
 * a instância); o tabuleiro é recriado a partir de casas + semente.
 */

import { CARTAS_SAVANNAH } from "./combate.js";
import { CARTAS_OBJETO } from "./objetos.js";
import { criarRival, ehCartaDeRival } from "./rivais.js";

export const QUANTIDADE_SLOTS = 3;
const VERSAO_SAVE = 1;
const PREFIXO_CHAVE = "espiral-espacada:slot:";

/** @type {Map<string, object>} */
const CATALOGO_CARTAS = new Map(
  [...CARTAS_SAVANNAH, ...CARTAS_OBJETO].map((c) => [c.id, c]),
);

/** Campos numéricos do jogador que vão direto para o save. */
const CAMPOS_JOGADOR = Object.freeze([
  "nivel",
  "exp",
  "hp",
  "hpMax",
  "str",
  "comida",
  "turnos",
  "cacaNivel",
  "cacaExp",
  "capturaNivel",
  "capturaExp",
]);

/** Campos numéricos do rival que vão direto para o save. */
const CAMPOS_RIVAL = Object.freeze(["nivel", "exp", "hp", "hpMax", "str", "comida"]);

/**
 * @typedef {{
 *   idCasa: number,
 *   idCarta: string,
 *   idCasaFundo?: number,
 *   nivel: number,
 *   exp: number,
 *   hp: number,
 *   hpMax: number,
 *   str: number,
 *   comida: number,
 *   objetos: string[],
 *   desmaiado: boolean,
 * }} RivalSalvo
 */

/**
 * @typedef {{
 *   versao: number,
 *   salvoEm: string,
 *   casas: number,
 *   semente: number,
 *   idPeao: number,
 *   visitadas: number[],
 *   jogador: Record<string, unknown> & { objetos: string[], missoes: object[] },
 *   residuos: { idCasa: number, idCarta: string, idCasaFundo?: number }[],
 *   rivais?: RivalSalvo[],
 * }} DadosSave
 */

/**
 * @param {number} slot 1..QUANTIDADE_SLOTS
 */
function chaveDoSlot(slot) {
  return `${PREFIXO_CHAVE}${slot}`;
}

/**
 * @param {string} id
 * @returns {object | null} cópia rasa (inventário não compartilha refs)
 */
export function cartaDoCatalogo(id) {
  const carta = CATALOGO_CARTAS.get(id);
  return carta ? { ...carta } : null;
}

/**
 * @param {{
 *   casas: number,
 *   semente: number,
 *   idPeao: number,
 *   visitadas: Iterable<number>,
 *   jogador: object,
 *   residuos: { idCasa: number, carta: { id: string, idCasaFundo?: number | null } }[],
 *   rivais?: import("./rivais.js").Rival[],
 * }} estado
 * @returns {DadosSave}
 */
export function serializarJogo({ casas, semente, idPeao, visitadas, jogador, residuos, rivais = [] }) {
  const dadosJogador = Object.fromEntries(CAMPOS_JOGADOR.map((k) => [k, jogador[k]]));
  return {
    versao: VERSAO_SAVE,
    salvoEm: new Date().toISOString(),
    casas,
    semente,
    idPeao,
    visitadas: [...visitadas],
    jogador: {
      ...dadosJogador,
      objetos: (jogador.objetos ?? []).map((c) => c.id),
      missoes: structuredClone(jogador.missoes ?? []),
    },
    residuos: residuos.map(({ idCasa, carta }) => ({
      idCasa,
      idCarta: carta.id,
      ...(Number.isInteger(carta.idCasaFundo) ? { idCasaFundo: carta.idCasaFundo } : {}),
    })),
    rivais: rivais.map((rival) => ({
      idCasa: rival.idCasa,
      idCarta: rival.carta.id,
      ...(Number.isInteger(rival.carta.idCasaFundo) ? { idCasaFundo: rival.carta.idCasaFundo } : {}),
      ...Object.fromEntries(CAMPOS_RIVAL.map((k) => [k, rival[k]])),
      objetos: rival.objetos.map((c) => c.id),
      desmaiado: Boolean(rival.desmaiado),
    })),
  };
}

/**
 * Separa rivais e resíduos do save. Save antigo (sem `rivais`) com carta de
 * tribo nos resíduos: a carta vira rival novo naquele tile.
 * @param {DadosSave} dados
 * @returns {{
 *   residuos: DadosSave["residuos"],
 *   rivais: { rival: import("./rivais.js").Rival, idCasaFundo?: number }[],
 * }}
 */
export function rivaisEResiduosDoSave(dados) {
  const residuos = [];
  const rivais = [];
  const casasComRival = new Set();

  for (const salvo of dados.rivais ?? []) {
    const carta = cartaDoCatalogo(salvo.idCarta);
    if (!carta || casasComRival.has(salvo.idCasa)) continue;
    const rival = criarRival(carta, salvo.idCasa);
    for (const campo of CAMPOS_RIVAL) {
      if (typeof salvo[campo] === "number") rival[campo] = salvo[campo];
    }
    rival.objetos = (salvo.objetos ?? []).map(cartaDoCatalogo).filter(Boolean);
    rival.desmaiado = Boolean(salvo.desmaiado);
    casasComRival.add(salvo.idCasa);
    rivais.push({ rival, idCasaFundo: salvo.idCasaFundo });
  }

  for (const r of dados.residuos ?? []) {
    const carta = CATALOGO_CARTAS.get(r.idCarta);
    if (!ehCartaDeRival(carta)) {
      residuos.push(r);
      continue;
    }
    if (casasComRival.has(r.idCasa)) continue;
    casasComRival.add(r.idCasa);
    rivais.push({ rival: criarRival({ ...carta }, r.idCasa), idCasaFundo: r.idCasaFundo });
  }

  return { residuos, rivais };
}

/**
 * Aplica o save sobre um jogador recém-criado.
 * @param {object} jogador
 * @param {DadosSave["jogador"]} dados
 */
export function aplicarJogadorSalvo(jogador, dados) {
  for (const campo of CAMPOS_JOGADOR) {
    if (typeof dados[campo] === "number") jogador[campo] = dados[campo];
  }
  jogador.objetos = (dados.objetos ?? []).map(cartaDoCatalogo).filter(Boolean);
  jogador.missoes = structuredClone(dados.missoes ?? []);
}

/**
 * @param {number} slot
 * @param {DadosSave} dados
 */
export function gravarSlot(slot, dados) {
  localStorage.setItem(chaveDoSlot(slot), JSON.stringify(dados));
}

/**
 * @param {number} slot
 * @returns {DadosSave | null}
 */
export function lerSlot(slot) {
  try {
    const bruto = localStorage.getItem(chaveDoSlot(slot));
    if (!bruto) return null;
    const dados = JSON.parse(bruto);
    return dados?.versao === VERSAO_SAVE ? dados : null;
  } catch {
    return null;
  }
}

/**
 * @param {number} slot
 */
export function apagarSlot(slot) {
  localStorage.removeItem(chaveDoSlot(slot));
}

/**
 * Lê todos os slots de uma vez (1 leitura por slot, sem repetição na UI).
 * @returns {(DadosSave | null)[]}
 */
export function lerTodosSlots() {
  return Array.from({ length: QUANTIDADE_SLOTS }, (_, i) => lerSlot(i + 1));
}
