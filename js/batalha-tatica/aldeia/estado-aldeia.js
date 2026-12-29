import {
  criarPoolTrabalhadoresInicial,
  normalizarTarefa,
} from "./trabalhadores.js";

export const ID_AREA_CIDADE = "estagio-6";

/**
 * @typedef {{
 *   cidadeDesbloqueada: boolean,
 *   madeira: number,
 *   comida: number,
 *   dia: number,
 *   diaIniciadoEm: number,
 *   turnosCidadeAposEstagio: number,
 *   trabalhadores: import("./trabalhadores.js").TrabalhadorAldeia[],
 *   missoesConcluidas: string[],
 *   partyBanco: object[] | null,
 * }} EstadoAldeia
 */

/**
 * @returns {EstadoAldeia}
 */
export function criarEstadoAldeiaInicial() {
  return {
    cidadeDesbloqueada: false,
    madeira: 0,
    comida: 0,
    dia: 1,
    diaIniciadoEm: Date.now(),
    turnosCidadeAposEstagio: 0,
    trabalhadores: criarPoolTrabalhadoresInicial(),
    missoesConcluidas: [],
    partyBanco: null,
  };
}

/**
 * @param {EstadoAldeia | null | undefined} bruto
 * @returns {EstadoAldeia}
 */
export function restaurarEstadoAldeia(bruto) {
  const base = criarEstadoAldeiaInicial();
  if (!bruto || typeof bruto !== "object") return base;
  const pool = Array.isArray(bruto.trabalhadores)
    ? bruto.trabalhadores
        .map((t) => {
          const id = String(t.id || "");
          // Descarta pool fake antigo (trab-1…trab-6 / Grob / Pika).
          if (!id || id.startsWith("trab-")) return null;
          return {
            id,
            nome: String(t.nome || "Unidade"),
            tarefa: normalizarTarefa(t.tarefa),
            sprite:
              typeof t.sprite === "string" && t.sprite ? t.sprite : null,
          };
        })
        .filter(Boolean)
    : [];
  const diaIniciadoEmBruto = Number(bruto.diaIniciadoEm);
  return {
    cidadeDesbloqueada: Boolean(bruto.cidadeDesbloqueada),
    madeira: Math.max(0, Math.floor(Number(bruto.madeira) || 0)),
    comida: Math.max(0, Math.floor(Number(bruto.comida) || 0)),
    dia: Math.max(1, Math.floor(Number(bruto.dia) || 1)),
    diaIniciadoEm: Number.isFinite(diaIniciadoEmBruto) && diaIniciadoEmBruto > 0
      ? diaIniciadoEmBruto
      : Date.now(),
    turnosCidadeAposEstagio: Math.max(
      0,
      Math.floor(Number(bruto.turnosCidadeAposEstagio) || 0),
    ),
    trabalhadores: /** @type {import("./trabalhadores.js").TrabalhadorAldeia[]} */ (
      pool
    ),
    missoesConcluidas: Array.isArray(bruto.missoesConcluidas)
      ? bruto.missoesConcluidas.map(String)
      : [],
    partyBanco: Array.isArray(bruto.partyBanco)
      ? JSON.parse(JSON.stringify(bruto.partyBanco))
      : null,
  };
}

/**
 * @param {EstadoAldeia} estado
 * @returns {object}
 */
export function serializarEstadoAldeia(estado) {
  const e = restaurarEstadoAldeia(estado);
  return {
    cidadeDesbloqueada: e.cidadeDesbloqueada,
    madeira: e.madeira,
    comida: e.comida,
    dia: e.dia,
    diaIniciadoEm: e.diaIniciadoEm,
    turnosCidadeAposEstagio: e.turnosCidadeAposEstagio,
    trabalhadores: e.trabalhadores.map((t) => ({ ...t })),
    missoesConcluidas: [...e.missoesConcluidas],
    partyBanco: e.partyBanco
      ? JSON.parse(JSON.stringify(e.partyBanco))
      : null,
  };
}

/**
 * Desbloqueia a cidade.
 * @param {EstadoAldeia} estado
 */
export function desbloquearCidade(estado) {
  if (!estado) return;
  estado.cidadeDesbloqueada = true;
  if (!Array.isArray(estado.trabalhadores)) {
    estado.trabalhadores = [];
  }
}

/**
 * @param {import("../exploracao/mundo.js").ProgressoMundo | null | undefined} progresso
 */
export function deveEntrarModoCidade(progresso) {
  return Boolean(progresso?.estadoAldeia?.cidadeDesbloqueada);
}

/**
 * @param {import("../exploracao/mundo.js").ProgressoMundo} progresso
 */
export function garantirEstadoAldeiaNoProgresso(progresso) {
  if (!progresso.estadoAldeia) {
    progresso.estadoAldeia = criarEstadoAldeiaInicial();
  } else {
    progresso.estadoAldeia = restaurarEstadoAldeia(progresso.estadoAldeia);
  }
  return progresso.estadoAldeia;
}
