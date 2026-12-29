import { LAYOUT_ALDEIA } from "../dados/mapa-aldeia.js";
import { celulaEm } from "../dados/terreno.js";
import {
  aplicarPosContinua,
  posContinuaUnidade,
} from "../exploracao/fila-party.js";
import { atualizarFacingUnidade } from "../render/facing-unidade.js";
import {
  atualizarColetaMadeira,
  iniciarColetaMadeira,
  limparColetaMadeira,
  posicionarLenhador,
} from "./coleta-madeira.js";
import {
  TAREFAS_TRABALHO,
  idsNaPartyDoHeroi,
} from "./trabalhadores.js";

/** Velocidade de passeio (tiles/s). */
const VELOCIDADE_VAGAR = 0.85;
/** Raio em tiles em torno da âncora da tarefa. */
const RAIO_VAGAR = 2.4;

/**
 * @param {string} tarefa
 * @param {string} [unidadeId]
 * @param {import("./estado-aldeia.js").EstadoAldeia | null | undefined} [estadoAldeia]
 */
export function ancoraDaTarefa(tarefa, unidadeId = "", estadoAldeia = null) {
  if (tarefa === TAREFAS_TRABALHO.MADEIRA) return LAYOUT_ALDEIA.madeira;
  if (tarefa === TAREFAS_TRABALHO.COMIDA) {
    const fazendas = LAYOUT_ALDEIA.fazendas || [];
    if (fazendas.length) {
      const comidaIds = (estadoAldeia?.trabalhadores || [])
        .filter((t) => t.tarefa === TAREFAS_TRABALHO.COMIDA)
        .map((t) => t.id);
      const idx = Math.max(0, comidaIds.indexOf(unidadeId));
      const f = fazendas[idx % fazendas.length];
      return { x: f.x + 0.5, y: f.y + 0.5 };
    }
    return LAYOUT_ALDEIA.comida;
  }
  return LAYOUT_ALDEIA.fogueira;
}

/**
 * @param {import("./estado-aldeia.js").EstadoAldeia | null | undefined} estadoAldeia
 * @param {string} unidadeId
 */
export function tarefaDaUnidade(estadoAldeia, unidadeId) {
  const t = (estadoAldeia?.trabalhadores || []).find((w) => w.id === unidadeId);
  return t?.tarefa || TAREFAS_TRABALHO.PARTY;
}

/**
 * @param {object} estado
 * @param {import("./estado-aldeia.js").EstadoAldeia | null | undefined} estadoAldeia
 */
export function unidadesQueDevemVagar(estado, estadoAldeia) {
  if (!estado?.modoCidade) return [];
  const naParty = idsNaPartyDoHeroi(estadoAldeia?.trabalhadores);
  return (estado.unidades || []).filter((u) => {
    if (!u?.viva || u.estrutura || u.ocultaAteCena) return false;
    if (u.equipe !== "jogador" && u.equipe !== "aliado") return false;
    // Herói controlado pelo jogador não vaga.
    if (u.id === "j1") return false;
    if (naParty.has(u.id)) return false;
    return tarefaDaUnidade(estadoAldeia, u.id) !== TAREFAS_TRABALHO.PARTY;
  });
}

/**
 * @param {object} mapa
 * @param {number} ax
 * @param {number} ay
 * @param {number} [raio]
 * @param {string} [seedKey]
 */
function sortearPontoAndavel(mapa, ax, ay, raio = RAIO_VAGAR, seedKey = "") {
  for (let tentativa = 0; tentativa < 14; tentativa++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 0.35 + Math.random() * raio;
    const fx = ax + Math.cos(ang) * dist;
    const fy = ay + Math.sin(ang) * dist;
    const tx = Math.round(fx);
    const ty = Math.round(fy);
    const cel = celulaEm(mapa, tx, ty);
    if (cel && !cel.bloqueia) {
      return { x: fx, y: fy };
    }
  }
  void seedKey;
  return { x: ax, y: ay };
}

/**
 * Após atribuir tarefa: unidade caminha até o posto (sem teleport).
 * @param {object} estado
 * @param {import("./estado-aldeia.js").EstadoAldeia | null | undefined} estadoAldeia
 * @param {string} trabalhadorId
 * @param {(id: string, x: number, y: number) => void} [definirVisual]
 */
export function aplicarAtribuicaoTrabalhoVisual(
  estado,
  estadoAldeia,
  trabalhadorId,
  definirVisual,
) {
  if (!estado?.modoCidade || !trabalhadorId) return;
  const u = (estado.unidades || []).find((x) => x && x.id === trabalhadorId);
  if (!u || u.estrutura) return;

  const tarefa = tarefaDaUnidade(estadoAldeia, trabalhadorId);
  const agora = performance.now();

  if (tarefa === TAREFAS_TRABALHO.PARTY) {
    if (u.vagarAldeia) delete u.vagarAldeia;
    limparColetaMadeira(u);
    return;
  }

  if (tarefa === TAREFAS_TRABALHO.MADEIRA) {
    if (u.vagarAldeia) delete u.vagarAldeia;
    const lenhadores = unidadesQueDevemVagar(estado, estadoAldeia).filter(
      (x) =>
        x.id !== u.id &&
        tarefaDaUnidade(estadoAldeia, x.id) === TAREFAS_TRABALHO.MADEIRA,
    );
    iniciarColetaMadeira(u, estado.mapa, lenhadores, agora, estado);
    const pos = posContinuaUnidade(u);
    definirVisual?.(u.id, pos.x, pos.y);
    return;
  }

  limparColetaMadeira(u);
  const ancora = ancoraDaTarefa(tarefa, u.id, estadoAldeia);
  const ponto = sortearPontoAndavel(
    estado.mapa,
    ancora.x,
    ancora.y,
    RAIO_VAGAR * 0.7,
    u.id,
  );
  u.vagarAldeia = {
    alvoX: ponto.x,
    alvoY: ponto.y,
    pausaAte: agora,
  };
  const pos = posContinuaUnidade(u);
  definirVisual?.(u.id, pos.x, pos.y);
}

/**
 * Coloca vagantes junto à âncora da tarefa (ao entrar na cidade).
 * @param {object} estado
 * @param {import("./estado-aldeia.js").EstadoAldeia | null | undefined} estadoAldeia
 * @param {(id: string, x: number, y: number) => void} [definirVisual]
 */
export function posicionarVagantesAldeia(estado, estadoAldeia, definirVisual) {
  if (!estado?.modoCidade) return;
  const agora = performance.now();
  const vagantes = unidadesQueDevemVagar(estado, estadoAldeia);
  const lenhadores = vagantes.filter(
    (u) => tarefaDaUnidade(estadoAldeia, u.id) === TAREFAS_TRABALHO.MADEIRA,
  );

  for (const u of vagantes) {
    const tarefa = tarefaDaUnidade(estadoAldeia, u.id);
    if (tarefa === TAREFAS_TRABALHO.MADEIRA) {
      posicionarLenhador(u, estado.mapa, lenhadores, definirVisual);
      continue;
    }
    limparColetaMadeira(u);
    const ancora = ancoraDaTarefa(tarefa, u.id, estadoAldeia);
    const ponto = sortearPontoAndavel(
      estado.mapa,
      ancora.x,
      ancora.y,
      RAIO_VAGAR * 0.7,
      u.id,
    );
    aplicarPosContinua(u, ponto.x, ponto.y);
    definirVisual?.(u.id, ponto.x, ponto.y);
    u.vagarAldeia = {
      alvoX: ponto.x,
      alvoY: ponto.y,
      pausaAte: agora + 600 + Math.random() * 1200,
    };
  }
  // Quem voltou pra party: limpa AI de vagar / coleta.
  const naParty = idsNaPartyDoHeroi(estadoAldeia?.trabalhadores);
  for (const u of estado.unidades || []) {
    if (!u || u.estrutura) continue;
    if (u.id === "j1" || naParty.has(u.id)) {
      if (u.vagarAldeia) delete u.vagarAldeia;
      limparColetaMadeira(u);
    }
  }
}

/**
 * Avança o passeio dos vagantes (chamar no frame da aldeia).
 * @param {object} estado
 * @param {import("./estado-aldeia.js").EstadoAldeia | null | undefined} estadoAldeia
 * @param {number} dtMs
 * @param {(id: string, x: number, y: number) => void} [definirVisual]
 */
/** Pausa salva com performance.now() absoluto quebra após reload. */
const PAUSA_MAX_MS = 8000;

export function atualizarVagarAldeia(estado, estadoAldeia, dtMs, definirVisual) {
  if (!estado?.modoCidade) return;
  const agora = performance.now();
  const dt = Math.min(0.05, Math.max(0, dtMs / 1000));
  const vagantes = unidadesQueDevemVagar(estado, estadoAldeia);
  const lenhadores = vagantes.filter(
    (u) => tarefaDaUnidade(estadoAldeia, u.id) === TAREFAS_TRABALHO.MADEIRA,
  );

  for (const u of vagantes) {
    const tarefa = tarefaDaUnidade(estadoAldeia, u.id);

    if (tarefa === TAREFAS_TRABALHO.MADEIRA) {
      if (u.vagarAldeia) delete u.vagarAldeia;
      atualizarColetaMadeira(u, estado, lenhadores, dt, agora, definirVisual);
      continue;
    }

    limparColetaMadeira(u);
    const ancora = ancoraDaTarefa(tarefa, u.id, estadoAldeia);
    if (!u.vagarAldeia) {
      const ponto = sortearPontoAndavel(estado.mapa, ancora.x, ancora.y);
      u.vagarAldeia = {
        alvoX: ponto.x,
        alvoY: ponto.y,
        pausaAte: agora,
      };
    }
    const vag = u.vagarAldeia;
    // Snapshot antigo: pausaAte veio de outra sessão (relógio performance).
    if (
      !Number.isFinite(vag.pausaAte) ||
      vag.pausaAte > agora + PAUSA_MAX_MS ||
      vag.pausaAte < agora - 60_000
    ) {
      vag.pausaAte = agora;
    }
    const pos = posContinuaUnidade(u);

    if (agora < (vag.pausaAte || 0)) {
      definirVisual?.(u.id, pos.x, pos.y);
      continue;
    }

    const dx = vag.alvoX - pos.x;
    const dy = vag.alvoY - pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) {
      const proximo = sortearPontoAndavel(estado.mapa, ancora.x, ancora.y);
      vag.alvoX = proximo.x;
      vag.alvoY = proximo.y;
      vag.pausaAte = agora + 900 + Math.random() * 2200;
      continue;
    }

    const passo = Math.min(dist, VELOCIDADE_VAGAR * dt);
    const nx = pos.x + (dx / dist) * passo;
    const ny = pos.y + (dy / dist) * passo;
    const cel = celulaEm(estado.mapa, Math.round(nx), Math.round(ny));
    if (!cel || cel.bloqueia) {
      const proximo = sortearPontoAndavel(estado.mapa, ancora.x, ancora.y);
      vag.alvoX = proximo.x;
      vag.alvoY = proximo.y;
      continue;
    }
    atualizarFacingUnidade(u, dx, dy);
    aplicarPosContinua(u, nx, ny);
    definirVisual?.(u.id, nx, ny);
  }
}
