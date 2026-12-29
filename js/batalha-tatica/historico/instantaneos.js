import { INTERVALO_SNAPSHOT } from "../params.js";
import { clonarProfundo } from "../utilitarios.js";
import { TIPOS_EVENTO } from "./tipos-evento.js";

/**
 * @param {object} estado
 * @param {number} indiceEventos quantidade de eventos já aplicados
 */
export function criarInstantaneo(estado, indiceEventos) {
  return {
    indice: indiceEventos,
    estado: clonarProfundo(estado),
  };
}

/**
 * Decide se deve gravar snapshot após o evento no índice `indice` (1-based count = eventos.length).
 * @param {object} evento
 * @param {number} indiceApos
 */
export function deveGravarInstantaneo(evento, indiceApos) {
  if (evento.tipo === TIPOS_EVENTO.FASE_MUDOU) return true;
  if (evento.tipo === TIPOS_EVENTO.PARTIDA_ENCERRADA) return true;
  if (evento.tipo === TIPOS_EVENTO.PARTIDA_INICIADA) return true;
  if (evento.tipo === TIPOS_EVENTO.UNIDADES_REVELADAS) return true;
  return indiceApos % INTERVALO_SNAPSHOT === 0;
}
