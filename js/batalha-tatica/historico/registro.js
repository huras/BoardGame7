import { aplicarEvento, criarPartida } from "../motor/motor-tatica.js";
import { clonarProfundo } from "../utilitarios.js";
import { TIPOS_EVENTO } from "./tipos-evento.js";
import { criarInstantaneo, deveGravarInstantaneo } from "./instantaneos.js";

/**
 * Registro event-sourced com cursor de timeline.
 * Indice 0 = estado inicial; indice N = primeiros N eventos aplicados.
 */
export function criarRegistro(opcoesPartida = {}) {
  const estadoInicial = criarPartida(opcoesPartida);
  const eventoInicio = {
    tipo: TIPOS_EVENTO.PARTIDA_INICIADA,
    seed: estadoInicial.seed,
    turno: 1,
  };

  const registro = {
    estadoInicial: clonarProfundo(estadoInicial),
    eventos: /** @type {object[]} */ ([eventoInicio]),
    instantaneos: [criarInstantaneo(estadoInicial, 0)],
    cursor: 1,
  };

  // Aplica PARTIDA_INICIADA (noop) e snapshot no índice 1
  const aposInicio = clonarProfundo(estadoInicial);
  aplicarEvento(aposInicio, eventoInicio);
  registro.instantaneos.push(criarInstantaneo(aposInicio, 1));
  return registro;
}

/**
 * Prepara branch Engage-style: descarta o futuro se o cursor não estiver no head.
 * @param {object} registro
 */
export function prepararBranch(registro) {
  if (registro.cursor < registro.eventos.length) {
    truncar(registro, registro.cursor);
  }
}

/**
 * @param {object} registro
 * @param {object[]} novosEventos
 */
export function acrescentarEventos(registro, novosEventos) {
  prepararBranch(registro);
  if (!novosEventos?.length) return;

  let estado = estadoEm(registro, registro.cursor);
  for (const ev of novosEventos) {
    registro.eventos.push(ev);
    aplicarEvento(estado, ev);
    const indice = registro.eventos.length;
    if (deveGravarInstantaneo(ev, indice)) {
      registro.instantaneos.push(criarInstantaneo(estado, indice));
    }
  }
  registro.cursor = registro.eventos.length;
}

/**
 * Descarta eventos após `indice` e limpa snapshots órfãos.
 * @param {object} registro
 * @param {number} indice
 */
export function truncar(registro, indice) {
  const i = Math.max(0, Math.min(indice, registro.eventos.length));
  registro.eventos.length = i;
  registro.instantaneos = registro.instantaneos.filter((s) => s.indice <= i);
  if (!registro.instantaneos.some((s) => s.indice === 0)) {
    registro.instantaneos.unshift(criarInstantaneo(registro.estadoInicial, 0));
  }
  registro.cursor = i;
}

/**
 * @param {object} registro
 * @param {number} indice
 */
export function definirCursor(registro, indice) {
  registro.cursor = Math.max(0, Math.min(indice, registro.eventos.length));
  return estadoEm(registro, registro.cursor);
}

/**
 * @param {object} registro
 * @param {number} indice
 */
export function estadoEm(registro, indice) {
  const alvo = Math.max(0, Math.min(indice, registro.eventos.length));
  let melhor = registro.instantaneos[0];
  for (const snap of registro.instantaneos) {
    if (snap.indice <= alvo && snap.indice >= melhor.indice) {
      melhor = snap;
    }
  }
  const estado = clonarProfundo(melhor.estado);
  for (let i = melhor.indice; i < alvo; i++) {
    aplicarEvento(estado, registro.eventos[i]);
  }
  return estado;
}

export function estaNoPresente(registro) {
  return registro.cursor === registro.eventos.length;
}

export function indiceHead(registro) {
  return registro.eventos.length;
}

/**
 * Índices de eventos de mudança de fase (para marcas no scrubber).
 * @param {object} registro
 */
export function indicesFase(registro) {
  const marcas = [];
  for (let i = 0; i < registro.eventos.length; i++) {
    if (registro.eventos[i].tipo === TIPOS_EVENTO.FASE_MUDOU) {
      marcas.push(i + 1);
    }
  }
  return marcas;
}

/**
 * Recria registro a partir de save compacto (sem instantaneos).
 * @param {{ estadoInicial: object, eventos: object[], cursor?: number }} dados
 */
export function recriarRegistroDeSnapshot(dados) {
  if (!dados?.estadoInicial || !Array.isArray(dados.eventos)) {
    throw new Error("Snapshot de registro inválido.");
  }

  const estadoInicial = clonarProfundo(dados.estadoInicial);
  const eventos = clonarProfundo(dados.eventos);
  const registro = {
    estadoInicial,
    eventos,
    instantaneos: [criarInstantaneo(estadoInicial, 0)],
    cursor: 0,
  };

  let estado = clonarProfundo(estadoInicial);
  for (let i = 0; i < eventos.length; i++) {
    aplicarEvento(estado, eventos[i]);
    const indice = i + 1;
    if (deveGravarInstantaneo(eventos[i], indice)) {
      registro.instantaneos.push(criarInstantaneo(estado, indice));
    }
  }

  const cursorAlvo =
    dados.cursor == null ? eventos.length : Number(dados.cursor);
  registro.cursor = Math.max(0, Math.min(cursorAlvo, eventos.length));
  return registro;
}
