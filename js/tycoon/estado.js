/** Estado do modo tycoon · Guilda do Lote Negro */

import {
  criarSedeEtapasZeradas,
  migrarSedeDeProgressoLegado,
  progressoGlobalSede,
  sincronizarFlagsSede,
} from "./sede.js";

export const ENERGIA_MAX = 5;
export const LIMIAR_NOTORIEDADE_JUNO = 8;
export const LIMIAR_NOTORIEDADE_SABLE = 14;
export const LIMIAR_MINERAL = 22;

export function criarEstadoTycoonInicial() {
  const estado = {
    dia: 1,
    energia: ENERGIA_MAX,
    madeira: 0,
    pedra: 0,
    ferro: 0,
    ouro: 12,
    sede: 0,
    sedeNivel: 0,
    sedeEtapas: criarSedeEtapasZeradas(),
    notoriedade: 0,
    arco: "obra",
    flags: {
      sedeAberta: false,
      junoRecrutada: false,
      sableRecrutada: false,
      mineralBoato: false,
      assembleiaFeita: false,
      v1Concluido: false,
      visitaSelene: false,
      visitaMara: false,
      visitaRook: false,
      visitaWren: false,
      cenaWren: false,
      cenaMara: false,
      cenaSelene: false,
      cenaJuno: false,
      cenaSable: false,
    },
    afinidade: {
      selene: 0,
      vera: 0,
      iris: 0,
      mara: 0,
      livia: 0,
      nessa: 0,
      rook: 0,
      cass: 0,
      wren: 0,
      juno: 0,
      sable: 0,
    },
    questsFeitas: [],
    log: [],
  };
  sincronizarFlagsSede(estado);
  return estado;
}

export function serializarEstadoTycoon(estado) {
  if (!estado) return null;
  return JSON.parse(JSON.stringify(estado));
}

export function restaurarEstadoTycoon(salvo) {
  const base = criarEstadoTycoonInicial();
  if (!salvo || typeof salvo !== "object") return base;

  let sedeEtapas = salvo.sedeEtapas;
  if (!sedeEtapas || typeof sedeEtapas !== "object") {
    sedeEtapas = migrarSedeDeProgressoLegado(salvo.sede);
  } else {
    sedeEtapas = {
      ...criarSedeEtapasZeradas(),
      ...sedeEtapas,
    };
  }

  const estado = {
    ...base,
    ...salvo,
    sedeEtapas,
    flags: { ...base.flags, ...(salvo.flags || {}) },
    afinidade: { ...base.afinidade, ...(salvo.afinidade || {}) },
    questsFeitas: Array.isArray(salvo.questsFeitas)
      ? [...salvo.questsFeitas]
      : [],
    log: Array.isArray(salvo.log) ? [...salvo.log].slice(-12) : [],
  };
  sincronizarFlagsSede(estado);
  return estado;
}

/** @deprecated Prefer sincronizarFlagsSede — mantido pra imports antigos */
export function atualizarNivelSede(estado) {
  return sincronizarFlagsSede(estado);
}

export function podeGastarEnergia(estado, custo) {
  return estado.energia >= custo;
}

export function gastarEnergia(estado, custo) {
  estado.energia = Math.max(0, estado.energia - custo);
  return estado;
}

export function encerrarDiaEstado(estado) {
  estado.dia += 1;
  estado.energia = ENERGIA_MAX;
  return estado;
}

export function empurrarLog(estado, texto) {
  estado.log = [...(estado.log || []), texto].slice(-12);
  return estado;
}

export { progressoGlobalSede };
