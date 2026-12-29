import {
  areaIdDoEstagio,
  criarMapaDaArea,
  obterArea,
} from "../dados/areas.js";
import { indiceInvestigaveisPorTile } from "../dados/investigaveis.js";
import { criarUnidadesPalicada } from "../dados/estruturas-mapa.js";
import { ESPACAMENTO_FILA_EXPLORACAO } from "../params.js";
import { clonarProfundo } from "../utilitarios.js";

/**
 * Progresso de mundo (exploração entre áreas).
 * @typedef {{
 *   estagiosConcluidos: number[],
 *   areaAtualId: string | null,
 *   investigacoesFeitas: string[],
 *   estadoAldeia?: import("../aldeia/estado-aldeia.js").EstadoAldeia | null,
 *   mapaMundo?: { noAtualId: string, presenter: "3d" } | null,
 * }} ProgressoMundo
 */

/**
 * @returns {ProgressoMundo}
 */
export function criarProgressoMundoVazio() {
  return {
    estagiosConcluidos: [],
    areaAtualId: null,
    investigacoesFeitas: [],
    estadoAldeia: null,
    mapaMundo: null,
  };
}

/**
 * @param {ProgressoMundo} progresso
 * @param {number} indice
 */
export function marcarEstagioConcluido(progresso, indice) {
  const n = Math.floor(indice);
  if (!progresso.estagiosConcluidos.includes(n)) {
    progresso.estagiosConcluidos.push(n);
    progresso.estagiosConcluidos.sort((a, b) => a - b);
  }
}

/**
 * @param {ProgressoMundo} progresso
 * @param {number} indice
 */
export function estagioFoiConcluido(progresso, indice) {
  return progresso.estagiosConcluidos.includes(Math.floor(indice));
}

/**
 * Estado visual de um portal.
 * @param {object} portal
 * @param {ProgressoMundo} progresso
 * @returns {"disponivel" | "fronteira" | "bloqueado" | "oculto"}
 */
export function estadoPortal(portal, progresso) {
  if (!portal) return "oculto";
  if (portal.soExploracao) return "disponivel";

  if (portal.exigeConcluido != null) {
    if (!estagioFoiConcluido(progresso, portal.exigeConcluido)) {
      return "bloqueado";
    }
  }

  if (portal.iniciaBatalha != null) {
    if (estagioFoiConcluido(progresso, portal.iniciaBatalha)) {
      return "disponivel";
    }
    // Próximo estágio ainda não limpo — entrar inicia batalha
    const maxConcluido = progresso.estagiosConcluidos.reduce(
      (m, v) => Math.max(m, v),
      0,
    );
    if (portal.iniciaBatalha === maxConcluido + 1) return "fronteira";
    if (portal.iniciaBatalha > maxConcluido + 1) return "bloqueado";
    return "disponivel";
  }

  return "disponivel";
}

/**
 * Resolve o que acontece ao atravessar o portal.
 * @param {object} portal
 * @param {ProgressoMundo} progresso
 * @returns {{
 *   tipo: "bloqueado" | "area" | "batalha",
 *   areaId?: string,
 *   destinoX?: number,
 *   destinoY?: number,
 *   indiceBatalha?: number,
 *   mensagem?: string,
 * }}
 */
export function resolverTravessiaPortal(portal, progresso) {
  const est = estadoPortal(portal, progresso);
  if (est === "bloqueado" || est === "oculto") {
    return {
      tipo: "bloqueado",
      mensagem: portal.rotulo
        ? `${portal.rotulo} — ainda não é seguro.`
        : "Ainda não é seguro por aqui.",
    };
  }

  if (est === "fronteira" && portal.iniciaBatalha != null) {
    return {
      tipo: "batalha",
      indiceBatalha: portal.iniciaBatalha,
      destinoX: portal.destinoX,
      destinoY: portal.destinoY,
      areaId: portal.destinoAreaId,
    };
  }

  // Área já limpa (ou subzona pacífica)
  if (
    portal.iniciaBatalha != null &&
    !estagioFoiConcluido(progresso, portal.iniciaBatalha) &&
    est !== "fronteira"
  ) {
    return {
      tipo: "bloqueado",
      mensagem: "Ainda não é seguro por aqui.",
    };
  }

  return {
    tipo: "area",
    areaId: portal.destinoAreaId,
    destinoX: portal.destinoX,
    destinoY: portal.destinoY,
  };
}

/**
 * Monta estado de exploração a partir da área + party clonada.
 * @param {string} areaId
 * @param {object[]} unidadesParty — unidades vivas do jogador/aliados a preservar
 * @param {{ x?: number, y?: number }} [spawn]
 */
export function montarEstadoExploracao(areaId, unidadesParty, spawn = {}) {
  const area = obterArea(areaId);
  if (!area) throw new Error(`Área desconhecida: ${areaId}`);

  const mapa = criarMapaDaArea(area);
  const sx = Number.isFinite(spawn.x) ? spawn.x : area.spawnX;
  const sy = Number.isFinite(spawn.y) ? spawn.y : area.spawnY;

  const party = (unidadesParty || [])
    .filter((u) => u && u.viva && (u.equipe === "jogador" || u.equipe === "aliado") && !u.estrutura)
    .map((u, i) => {
      const c = clonarProfundo(u);
      c.jaAgida = false;
      c.ocultaAteCena = false;
      // Fila contínua atrás do spawn (não empilha no tile do líder).
      const fx = sx;
      const fy = sy + i * ESPACAMENTO_FILA_EXPLORACAO;
      c.fx = fx;
      c.fy = fy;
      c.x = Math.round(fx);
      c.y = Math.round(fy);
      return c;
    });

  // Garante j1
  if (!party.some((u) => u.id === "j1") && party[0]) {
    party[0].id = "j1";
  }

  const estruturas =
    area.estagioIndice === 5 ||
    areaId === "estagio-5" ||
    area.estagioIndice === 6 ||
    areaId === "estagio-6" ||
    area.modoCidade
      ? criarUnidadesPalicada(mapa)
      : [];

  /** @type {{ x: number, y: number }[]} */
  const rastroParty = party.map((u) => ({ x: u.fx, y: u.fy })).reverse();

  return {
    mapa,
    unidades: [...party, ...estruturas],
    itensChao: [],
    fase: "jogador",
    turno: 1,
    encerrada: false,
    vencedor: null,
    aguardaRevelacao: false,
    timelineDesbloqueada: true,
    areaId: area.id,
    exploracao: true,
    modoCidade: Boolean(area.modoCidade),
    rastroParty,
  };
}

/**
 * @param {string} areaId
 */
export function obterContextoArea(areaId) {
  const area = obterArea(areaId);
  if (!area) return null;
  return {
    area,
    portaisPorTile: new Map(
      (area.portais || []).map((p) => [`${p.x},${p.y}`, p]),
    ),
    investigaveisPorTile: indiceInvestigaveisPorTile(area.investigaveis || []),
  };
}

export { areaIdDoEstagio, obterArea };
