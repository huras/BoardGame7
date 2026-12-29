/**
 * Real-time Zelda-like combat helpers for the exploration area.
 */

export const ALCANCE_AGGRO = 7;
export const ALCANCE_CONTATO = 0.85;
export const VELOCIDADE_HOSTIL = 3.2;
export const COOLDOWN_ATAQUE_S = 0.32;
export const DURACAO_ATAQUE_S = 0.22;
/** Melee reach in cells — generous so hits connect while enemies press in. */
export const ALCANCE_ATAQUE = 1.85;
export const LARGURA_ATAQUE = 1.4;
/** Min forward dot product (~80° cone each side). Closer than CORTE_OMNI ignores facing. */
export const CONE_ATAQUE_DOT = 0.15;
export const CORTE_OMNI = 0.7;
export const INVULN_S = 0.85;
export const KNOCKBACK = 2.4;

/**
 * Facing vector from JogadorArea.direcao (0 S, 1 W, 2 E, 3 N).
 */
export function vetorDirecao(direcao) {
  if (direcao === 1) return { x: -1, y: 0 };
  if (direcao === 2) return { x: 1, y: 0 };
  if (direcao === 3) return { x: 0, y: -1 };
  return { x: 0, y: 1 };
}

/**
 * Snap facing toward the nearest hostile in reach (helps standing attacks).
 */
export function olharParaHostilProximo(jogador, entidades) {
  let melhor = null;
  let melhorDist = ALCANCE_ATAQUE + 0.6;
  for (const e of entidades) {
    if (!e.hostil || e.coletada || e.hp <= 0) continue;
    const dx = e.x - jogador.x;
    const dy = e.y - jogador.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < melhorDist) {
      melhorDist = dist;
      melhor = e;
    }
  }
  if (!melhor) return;
  const dx = melhor.x - jogador.x;
  const dy = melhor.y - jogador.y;
  if (Math.abs(dy) >= Math.abs(dx)) {
    jogador.direcao = dy > 0 ? 0 : 3;
  } else {
    jogador.direcao = dx > 0 ? 2 : 1;
  }
}

/**
 * Visual AABB approx of the forward swing (for swipe flash).
 */
export function hitboxAtaque(jogador) {
  const dir = vetorDirecao(jogador.direcao);
  const cx = jogador.x + dir.x * (ALCANCE_ATAQUE * 0.45);
  const cy = jogador.y + dir.y * (ALCANCE_ATAQUE * 0.45);
  const halfAlong = ALCANCE_ATAQUE * 0.55;
  const halfSide = LARGURA_ATAQUE * 0.5;
  if (Math.abs(dir.x) > Math.abs(dir.y)) {
    return {
      x: cx - halfAlong,
      y: cy - halfSide,
      w: ALCANCE_ATAQUE * 1.1,
      h: LARGURA_ATAQUE,
    };
  }
  return {
    x: cx - halfSide,
    y: cy - halfAlong,
    w: LARGURA_ATAQUE,
    h: ALCANCE_ATAQUE * 1.1,
  };
}

/**
 * True if enemy is in melee range of a forward swing.
 */
export function estaNoAlcanceAtaque(jogador, entidade) {
  const dx = entidade.x - jogador.x;
  const dy = entidade.y - jogador.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > ALCANCE_ATAQUE) return false;
  // Very close: hit regardless of facing (enemy pressed into you).
  if (dist <= CORTE_OMNI) return true;
  const dir = vetorDirecao(jogador.direcao);
  const inv = 1 / (dist || 1);
  const dot = dx * inv * dir.x + dy * inv * dir.y;
  return dot >= CONE_ATAQUE_DOT;
}

/**
 * Move hostiles toward the player when in aggro range.
 * @returns {{ contactou: object | null }}
 */
export function atualizarHostis(entidades, jogador, dt) {
  let contactou = null;
  for (const e of entidades) {
    if (!e.hostil || e.coletada || e.hp <= 0) continue;

    const dx = jogador.x - e.x;
    const dy = jogador.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;

    if (dist < ALCANCE_AGGRO) {
      const nx = dx / dist;
      const ny = dy / dist;
      e.x += nx * VELOCIDADE_HOSTIL * dt;
      e.y += ny * VELOCIDADE_HOSTIL * dt;
    }

    if (dist < ALCANCE_CONTATO + (jogador.raio || 0.38)) {
      contactou = e;
    }
  }
  return { contactou };
}

/**
 * Apply player melee hit to hostiles in swing range.
 * @param {Set<string>} [jaAtingidos] — entity ids already hit this swing
 * @returns {object[]} newly hit entities
 */
export function aplicarAtaqueJogador(entidades, jogador, dano, jaAtingidos = null) {
  const atingidos = [];
  for (const e of entidades) {
    if (!e.hostil || e.coletada || e.hp <= 0) continue;
    if (jaAtingidos?.has(e.id)) continue;
    if (!estaNoAlcanceAtaque(jogador, e)) continue;

    e.hp = Math.max(0, (e.hp ?? 0) - dano);
    e.flashHit = 0.25;
    const dx = e.x - jogador.x;
    const dy = e.y - jogador.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    e.x += (dx / d) * 0.9;
    e.y += (dy / d) * 0.9;
    if (e.hp <= 0) {
      e.coletada = true;
    }
    jaAtingidos?.add(e.id);
    atingidos.push(e);
  }
  return atingidos;
}

/**
 * Knock player away from enemy and mark invulnerability.
 */
export function aplicarDanoContato(jogador, inimigo) {
  const dx = jogador.x - inimigo.x;
  const dy = jogador.y - inimigo.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  jogador.x += (dx / d) * KNOCKBACK;
  jogador.y += (dy / d) * KNOCKBACK;
  jogador.vx = (dx / d) * 4;
  jogador.vy = (dy / d) * 4;
  jogador.invulnRestante = INVULN_S;
  jogador.flashDano = 0.2;
}
