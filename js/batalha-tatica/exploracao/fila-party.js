import { ESPACAMENTO_FILA_EXPLORACAO } from "../params.js";
import { atualizarFacingUnidade } from "../render/facing-unidade.js";

/**
 * Party de exploração em ordem de fila (líder primeiro).
 * Na aldeia, só entram unidades atribuídas à "Party do herói" (+ líder).
 * @param {object} estado
 * @param {object} lider
 * @param {import("../aldeia/estado-aldeia.js").EstadoAldeia | null} [estadoAldeia]
 */
export function partyEmFila(estado, lider, estadoAldeia = null) {
  if (!lider) return [];
  /** @type {Set<string> | null} */
  let filtroParty = null;
  if (estado?.modoCidade && Array.isArray(estadoAldeia?.trabalhadores)) {
    filtroParty = new Set(
      estadoAldeia.trabalhadores
        .filter((t) => t.tarefa === "party")
        .map((t) => t.id),
    );
  }
  return (estado?.unidades || [])
    .filter((u) => {
      if (
        !u?.viva ||
        u.estrutura ||
        u.ocultaAteCena ||
        (u.equipe !== "jogador" && u.equipe !== "aliado")
      ) {
        return false;
      }
      if (!filtroParty) return true;
      if (u.id === lider.id) return true;
      return filtroParty.has(u.id);
    })
    .sort((a, b) => {
      if (a.id === lider.id) return -1;
      if (b.id === lider.id) return 1;
      return String(a.id).localeCompare(String(b.id));
    });
}

/**
 * @param {object} u
 * @returns {{ x: number, y: number }}
 */
export function posContinuaUnidade(u) {
  const x = Number.isFinite(u?.fx) ? u.fx : u?.x;
  const y = Number.isFinite(u?.fy) ? u.fy : u?.y;
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
  };
}

/**
 * @param {object} u
 * @param {number} x
 * @param {number} y
 */
export function aplicarPosContinua(u, x, y) {
  u.fx = x;
  u.fy = y;
  u.x = Math.round(x);
  u.y = Math.round(y);
}

/**
 * Garante rastro contínuo no estado (trilha que a fila persegue).
 * @param {object} estado
 * @param {object} lider
 * @param {object[]} party
 */
export function garantirRastroParty(estado, lider, party) {
  if (Array.isArray(estado.rastroParty) && estado.rastroParty.length) {
    return estado.rastroParty;
  }
  const cabeca = posContinuaUnidade(lider);
  /** @type {{ x: number, y: number }[]} */
  const rastro = [{ x: cabeca.x, y: cabeca.y }];
  // Semeia pontos atrás do líder para a fila já nascer espaçada.
  for (let i = 1; i < party.length; i++) {
    const p = party[i];
    const atual = posContinuaUnidade(p);
    const dist = Math.hypot(atual.x - cabeca.x, atual.y - cabeca.y);
    if (dist > 0.05) {
      empurrarRastro(rastro, atual.x, atual.y, 0.02);
    } else {
      empurrarRastro(
        rastro,
        cabeca.x,
        cabeca.y + i * ESPACAMENTO_FILA_EXPLORACAO,
        0.02,
      );
    }
  }
  estado.rastroParty = rastro;
  return rastro;
}

/**
 * @param {{ x: number, y: number }[]} rastro
 * @param {number} x
 * @param {number} y
 * @param {number} [minDist]
 */
export function empurrarRastro(rastro, x, y, minDist = 0.05) {
  const ultimo = rastro[rastro.length - 1];
  if (!ultimo) {
    rastro.push({ x, y });
    return;
  }
  const d = Math.hypot(x - ultimo.x, y - ultimo.y);
  if (d < minDist) {
    ultimo.x = x;
    ultimo.y = y;
    return;
  }
  rastro.push({ x, y });
  while (rastro.length > 480) rastro.shift();
}

/**
 * Ponto a `distancia` atrás da ponta do rastro.
 * @param {{ x: number, y: number }[]} rastro
 * @param {number} distancia
 */
export function pontoAtrasNoRastro(rastro, distancia) {
  if (!rastro?.length) return { x: 0, y: 0 };
  if (distancia <= 0) {
    const p = rastro[rastro.length - 1];
    return { x: p.x, y: p.y };
  }
  let restante = distancia;
  for (let i = rastro.length - 1; i > 0; i--) {
    const a = rastro[i];
    const b = rastro[i - 1];
    const seg = Math.hypot(a.x - b.x, a.y - b.y);
    if (seg <= 1e-6) continue;
    if (seg >= restante) {
      const t = restante / seg;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
    }
    restante -= seg;
  }
  const primeiro = rastro[0];
  return { x: primeiro.x, y: primeiro.y };
}

/**
 * Atualiza posições contínuas da party a partir do rastro.
 * @param {object[]} party
 * @param {{ x: number, y: number }[]} rastro
 * @param {(id: string, x: number, y: number) => void} [definirVisual]
 */
export function sincronizarFilaNoRastro(party, rastro, definirVisual) {
  const espaco = ESPACAMENTO_FILA_EXPLORACAO;
  for (let i = 0; i < party.length; i++) {
    const u = party[i];
    const ant = posContinuaUnidade(u);
    const p =
      i === 0
        ? rastro[rastro.length - 1]
        : pontoAtrasNoRastro(rastro, i * espaco);
    if (!p) continue;
    // Líder: p já é a ponta do rastro (= posição atual) → delta frame é ~0.
    // Usar o último segmento do rastro; seguidores olham para a ponta (à frente).
    if (i === 0) {
      if (rastro.length >= 2) {
        const a = rastro[rastro.length - 1];
        const b = rastro[rastro.length - 2];
        atualizarFacingUnidade(u, a.x - b.x, a.y - b.y);
      } else {
        atualizarFacingUnidade(u, p.x - ant.x, p.y - ant.y);
      }
    } else {
      // Ponto um pouco mais perto da ponta = à frente do seguidor.
      const aFrente = pontoAtrasNoRastro(rastro, Math.max(0, i * espaco - 0.08));
      if (aFrente) {
        atualizarFacingUnidade(u, aFrente.x - p.x, aFrente.y - p.y);
      }
    }
    aplicarPosContinua(u, p.x, p.y);
    definirVisual?.(u.id, p.x, p.y);
  }
}
