import { LAYOUT_ALDEIA } from "../dados/mapa-aldeia.js";
import { celulaEm } from "../dados/terreno.js";
import {
  caminhoLivreAte,
  linhaAndavel,
  puxarCordaCaminho,
} from "../exploracao/caminho-livre.js";
import {
  aplicarPosContinua,
  posContinuaUnidade,
} from "../exploracao/fila-party.js";
import { atualizarFacingUnidade } from "../render/facing-unidade.js";

/** Velocidade dos lenhadores (tiles/s). */
const VELOCIDADE = 0.95;
/** Distância pra considerar chegada. */
const CHEGOU = 0.12;
/**
 * Centro visual do tile sob Math.round (*.5 arredonda pro vizinho +X/+Y).
 * Perto do galpão isso empurrava o waypoint pra dentro do footprint bloqueado.
 */
const CENTRO_TILE = 0.45;
/** Hits de machado por ciclo na árvore. */
const HITS_POR_CICLO = 4;
/** Duração de cada hit (ms). */
const HIT_MS = 420;
/** Pausa no depósito antes de sair de novo (ms). */
const PAUSA_DEPOSITO_MS = 700;
/** Offset do stand point em relação ao centro da árvore. */
const DIST_STAND = 0.55;
/** Ticks sem progresso antes de replanejar caminho. */
const TICKS_TRAVADO = 24;

/**
 * @typedef {"indoArvore" | "cortando" | "indoDeposito" | "depositando"} FaseColeta
 */

/**
 * @typedef {{
 *   fase: FaseColeta,
 *   arvoreX: number,
 *   arvoreY: number,
 *   standX: number,
 *   standY: number,
 *   hitsRestantes: number,
 *   hitAte: number,
 *   lunge: number,
 *   caminho: { x: number, y: number }[],
 *   caminhoIdx: number,
 *   ticksTravado: number,
 * }} EstadoColetaMadeira
 */

/**
 * Frente do galpão (drop-off andável — o footprint do galpão bloqueia).
 */
export function pontoDepositoMadeira() {
  const d = LAYOUT_ALDEIA.madeira;
  return { x: d.x, y: d.y };
}

/**
 * @param {object} mapa
 * @param {{ x: number, y: number }} tile
 */
function tileCorteValido(mapa, tile) {
  const cel = celulaEm(mapa, tile.x, tile.y);
  if (!cel) return false;
  return cel.terrenoId === "floresta" || !cel.bloqueia;
}

/**
 * Escolhe árvore de corte, evitando as já usadas por outros lenhadores.
 * @param {object} mapa
 * @param {string} unidadeId
 * @param {object[]} outrasUnidades
 */
export function escolherArvoreCorte(mapa, unidadeId, outrasUnidades = []) {
  const lista = LAYOUT_ALDEIA.arvoresCorte || [];
  const ocupadas = new Set();
  for (const u of outrasUnidades) {
    if (!u || u.id === unidadeId) continue;
    const c = u.coletaMadeira;
    if (c && Number.isFinite(c.arvoreX) && Number.isFinite(c.arvoreY)) {
      ocupadas.add(`${Math.round(c.arvoreX)},${Math.round(c.arvoreY)}`);
    }
  }
  const candidatas = lista.filter(
    (t) =>
      tileCorteValido(mapa, t) && !ocupadas.has(`${t.x},${t.y}`),
  );
  const pool = candidatas.length
    ? candidatas
    : lista.filter((t) => tileCorteValido(mapa, t));
  if (!pool.length) {
    const dep = pontoDepositoMadeira();
    return { x: Math.round(dep.x) - 2, y: Math.round(dep.y) - 2 };
  }
  let h = (Math.random() * 1e9) | 0;
  for (let i = 0; i < unidadeId.length; i++) {
    h = (h * 31 + unidadeId.charCodeAt(i)) | 0;
  }
  return pool[Math.abs(h) % pool.length];
}

/**
 * Ponto de trabalho ao lado da árvore (em direção ao depósito).
 * @param {number} arvoreX
 * @param {number} arvoreY
 */
function standDaArvore(arvoreX, arvoreY) {
  const dep = pontoDepositoMadeira();
  const cx = arvoreX + CENTRO_TILE;
  const cy = arvoreY + CENTRO_TILE;
  let dx = dep.x - cx;
  let dy = dep.y - cy;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  return {
    x: cx + dx * DIST_STAND,
    y: cy + dy * DIST_STAND,
    arvoreCx: cx,
    arvoreCy: cy,
  };
}

/**
 * @param {object} mapa
 * @param {number} x
 * @param {number} y
 */
function andavel(mapa, x, y) {
  const cel = celulaEm(mapa, Math.round(x), Math.round(y));
  return Boolean(cel && !cel.bloqueia);
}

/**
 * Centro contínuo seguro de um tile (não cai no limite *.5 do Math.round).
 * @param {number} tx
 * @param {number} ty
 */
function centroTile(tx, ty) {
  return { x: tx + CENTRO_TILE, y: ty + CENTRO_TILE };
}

/**
 * Tile andável mais próximo de um ponto contínuo.
 * @param {object} mapa
 * @param {number} fx
 * @param {number} fy
 */
function tileAndavelProximo(mapa, fx, fy) {
  const tx = Math.round(fx);
  const ty = Math.round(fy);
  if (andavel(mapa, tx, ty)) return { x: tx, y: ty };
  for (let r = 1; r <= 4; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        if (andavel(mapa, tx + dx, ty + dy)) {
          return { x: tx + dx, y: ty + dy };
        }
      }
    }
  }
  return { x: tx, y: ty };
}

/**
 * Empurra unidade pra fora de tile bloqueado (cantos do galpão).
 * @param {object} u
 * @param {object} mapa
 * @param {(id: string, x: number, y: number) => void} [definirVisual]
 */
function garantirPosAndavel(u, mapa, definirVisual) {
  const pos = posContinuaUnidade(u);
  if (andavel(mapa, pos.x, pos.y)) return pos;
  const tile = tileAndavelProximo(mapa, pos.x, pos.y);
  const p = centroTile(tile.x, tile.y);
  aplicarPosContinua(u, p.x, p.y);
  definirVisual?.(u.id, p.x, p.y);
  return p;
}

/**
 * Waypoints contínuos: centros dos tiles + destino final (se a linha for limpa).
 * @param {object} estado
 * @param {number} ox
 * @param {number} oy
 * @param {number} destX
 * @param {number} destY
 * @returns {{ x: number, y: number }[] | null}
 */
function calcularCaminhoContinuo(estado, ox, oy, destX, destY) {
  const mapa = estado?.mapa;
  if (!mapa) return null;
  const origem = tileAndavelProximo(mapa, ox, oy);
  const destino = tileAndavelProximo(mapa, destX, destY);
  let tiles = caminhoLivreAte(estado, origem.x, origem.y, destino.x, destino.y);
  if (!tiles?.length) return null;
  tiles = puxarCordaCaminho(estado, tiles);
  /** @type {{ x: number, y: number }[]} */
  const pts = [];
  for (let i = 1; i < tiles.length; i++) {
    pts.push(centroTile(tiles[i].x, tiles[i].y));
  }
  const destSeguro = andavel(mapa, destX, destY)
    ? { x: destX, y: destY }
    : centroTile(destino.x, destino.y);
  const ultimo = pts[pts.length - 1];
  if (!ultimo) {
    pts.push(destSeguro);
  } else if (Math.hypot(ultimo.x - destSeguro.x, ultimo.y - destSeguro.y) > CHEGOU) {
    if (linhaAndavel(estado, ultimo.x, ultimo.y, destSeguro.x, destSeguro.y)) {
      pts.push(destSeguro);
    } else {
      // Atalho contínuo cortaria o galpão — fica no centro do tile de destino.
      const centroDest = centroTile(destino.x, destino.y);
      if (
        Math.hypot(ultimo.x - centroDest.x, ultimo.y - centroDest.y) > CHEGOU
      ) {
        pts.push(centroDest);
      } else {
        pts[pts.length - 1] = centroDest;
      }
    }
  } else {
    pts[pts.length - 1] = destSeguro;
  }
  return pts;
}

/**
 * @param {EstadoColetaMadeira} c
 * @param {object} estado
 * @param {number} ox
 * @param {number} oy
 * @param {number} destX
 * @param {number} destY
 */
function prepararCaminho(c, estado, ox, oy, destX, destY) {
  const pts = calcularCaminhoContinuo(estado, ox, oy, destX, destY);
  c.caminho = pts || [];
  c.caminhoIdx = 0;
  c.ticksTravado = 0;
  return Boolean(pts?.length);
}

/**
 * Inicia / reinicia o ciclo de coleta na unidade.
 * @param {object} u
 * @param {object} mapa
 * @param {object[]} outras
 * @param {number} [agora]
 * @param {object} [estado]
 */
export function iniciarColetaMadeira(
  u,
  mapa,
  outras = [],
  agora = performance.now(),
  estado = null,
) {
  const arvore = escolherArvoreCorte(mapa, u.id, outras);
  const stand = standDaArvore(arvore.x, arvore.y);
  /** @type {EstadoColetaMadeira} */
  u.coletaMadeira = {
    fase: "indoArvore",
    arvoreX: arvore.x,
    arvoreY: arvore.y,
    standX: stand.x,
    standY: stand.y,
    hitsRestantes: HITS_POR_CICLO,
    hitAte: agora,
    lunge: 0,
    caminho: [],
    caminhoIdx: 0,
    ticksTravado: 0,
  };
  if (u.vagarAldeia) delete u.vagarAldeia;
  const est = estado || { mapa };
  const pos = posContinuaUnidade(u);
  prepararCaminho(u.coletaMadeira, est, pos.x, pos.y, stand.x, stand.y);
  return u.coletaMadeira;
}

/**
 * Coloca lenhador perto do galpão e inicia ciclo.
 * @param {object} u
 * @param {object} mapa
 * @param {object[]} outras
 * @param {(id: string, x: number, y: number) => void} [definirVisual]
 */
export function posicionarLenhador(u, mapa, outras, definirVisual) {
  const dep = pontoDepositoMadeira();
  // Só no pátio sul do galpão (não espalha pro footprint bloqueado).
  let px = dep.x;
  let py = dep.y;
  for (let i = 0; i < 10; i++) {
    const ox = (Math.random() - 0.5) * 1.2;
    const oy = Math.random() * 0.55;
    const tx = dep.x + ox;
    const ty = dep.y + oy;
    if (andavel(mapa, tx, ty)) {
      px = tx;
      py = ty;
      break;
    }
  }
  if (!andavel(mapa, px, py)) {
    const tile = tileAndavelProximo(mapa, dep.x, dep.y);
    const c = centroTile(tile.x, tile.y);
    px = c.x;
    py = c.y;
  }
  aplicarPosContinua(u, px, py);
  definirVisual?.(u.id, px, py);
  iniciarColetaMadeira(u, mapa, outras, performance.now(), { mapa });
}

/**
 * Segue waypoints do caminho; true se chegou no destino final.
 * @returns {boolean}
 */
function seguirCaminho(u, mapa, c, dt, definirVisual) {
  garantirPosAndavel(u, mapa, definirVisual);
  const pos = posContinuaUnidade(u);
  if (!c.caminho?.length || c.caminhoIdx >= c.caminho.length) {
    return true;
  }
  const alvo = c.caminho[c.caminhoIdx];
  const dx = alvo.x - pos.x;
  const dy = alvo.y - pos.y;
  const dist = Math.hypot(dx, dy);
  if (dist < CHEGOU) {
    c.caminhoIdx += 1;
    c.ticksTravado = 0;
    if (c.caminhoIdx >= c.caminho.length) {
      aplicarPosContinua(u, alvo.x, alvo.y);
      definirVisual?.(u.id, alvo.x, alvo.y);
      return true;
    }
    return false;
  }
  const passo = Math.min(dist, VELOCIDADE * dt);
  let nx = pos.x + (dx / dist) * passo;
  let ny = pos.y + (dy / dist) * passo;
  if (!andavel(mapa, nx, ny)) {
    // Desliza no eixo livre pra contornar cantos do galpão.
    const sx = pos.x + Math.sign(dx) * passo;
    const sy = pos.y + Math.sign(dy) * passo;
    if (Math.abs(dx) >= Math.abs(dy) && andavel(mapa, sx, pos.y)) {
      nx = sx;
      ny = pos.y;
    } else if (andavel(mapa, pos.x, sy)) {
      nx = pos.x;
      ny = sy;
    } else if (andavel(mapa, sx, pos.y)) {
      nx = sx;
      ny = pos.y;
    } else {
      c.ticksTravado = (c.ticksTravado | 0) + 1;
      // Waypoint no canto: pula pro próximo se existir.
      if ((c.ticksTravado | 0) >= 8 && c.caminhoIdx + 1 < c.caminho.length) {
        c.caminhoIdx += 1;
        c.ticksTravado = 0;
      }
      return false;
    }
  }
  atualizarFacingUnidade(u, dx, dy);
  aplicarPosContinua(u, nx, ny);
  definirVisual?.(u.id, nx, ny);
  c.ticksTravado = 0;
  return false;
}

/**
 * Tick do lenhador (visual only — não altera estoque).
 * @param {object} u
 * @param {object} estado
 * @param {object[]} lenhadores
 * @param {number} dt
 * @param {number} agora
 * @param {(id: string, x: number, y: number) => void} [definirVisual]
 */
export function atualizarColetaMadeira(u, estado, lenhadores, dt, agora, definirVisual) {
  const mapa = estado.mapa;
  if (!u.coletaMadeira) {
    iniciarColetaMadeira(u, mapa, lenhadores, agora, estado);
  }
  const c = u.coletaMadeira;
  const stand = standDaArvore(c.arvoreX, c.arvoreY);

  if (c.fase === "indoArvore") {
    if (!c.caminho?.length) {
      const pos = posContinuaUnidade(u);
      if (!prepararCaminho(c, estado, pos.x, pos.y, c.standX, c.standY)) {
        iniciarColetaMadeira(u, mapa, lenhadores, agora, estado);
      }
      return;
    }
    const chegou = seguirCaminho(u, mapa, c, dt, definirVisual);
    if ((c.ticksTravado | 0) >= TICKS_TRAVADO) {
      iniciarColetaMadeira(u, mapa, lenhadores, agora, estado);
      return;
    }
    if (chegou) {
      c.fase = "cortando";
      c.hitsRestantes = HITS_POR_CICLO;
      c.hitAte = agora + HIT_MS;
      c.lunge = 0;
      c.caminho = [];
      c.caminhoIdx = 0;
      aplicarPosContinua(u, c.standX, c.standY);
      definirVisual?.(u.id, c.standX, c.standY);
    }
    return;
  }

  if (c.fase === "cortando") {
    const dx = stand.arvoreCx - c.standX;
    const dy = stand.arvoreCy - c.standY;
    atualizarFacingUnidade(u, dx, dy);
    const ciclo = 1 - Math.max(0, (c.hitAte - agora) / HIT_MS);
    const pulso = Math.sin(Math.min(1, Math.max(0, ciclo)) * Math.PI);
    c.lunge = pulso * 0.14;
    const len = Math.hypot(dx, dy) || 1;
    const vx = c.standX + (dx / len) * c.lunge;
    const vy = c.standY + (dy / len) * c.lunge;
    definirVisual?.(u.id, vx, vy);

    if (agora >= c.hitAte) {
      c.hitsRestantes -= 1;
      if (c.hitsRestantes <= 0) {
        c.fase = "indoDeposito";
        c.lunge = 0;
        aplicarPosContinua(u, c.standX, c.standY);
        definirVisual?.(u.id, c.standX, c.standY);
        const dep = pontoDepositoMadeira();
        const pos = posContinuaUnidade(u);
        prepararCaminho(c, estado, pos.x, pos.y, dep.x, dep.y);
      } else {
        c.hitAte = agora + HIT_MS;
      }
    }
    return;
  }

  if (c.fase === "indoDeposito") {
    const dep = pontoDepositoMadeira();
    if (!c.caminho?.length) {
      const pos = posContinuaUnidade(u);
      if (!prepararCaminho(c, estado, pos.x, pos.y, dep.x, dep.y)) {
        // Sem path: tenta de novo no próximo ciclo de árvore.
        iniciarColetaMadeira(u, mapa, lenhadores, agora, estado);
      }
      return;
    }
    const chegou = seguirCaminho(u, mapa, c, dt, definirVisual);
    if ((c.ticksTravado | 0) >= TICKS_TRAVADO) {
      const pos = posContinuaUnidade(u);
      if (!prepararCaminho(c, estado, pos.x, pos.y, dep.x, dep.y)) {
        iniciarColetaMadeira(u, mapa, lenhadores, agora, estado);
      }
      return;
    }
    if (chegou) {
      c.fase = "depositando";
      c.hitAte = agora + PAUSA_DEPOSITO_MS;
      c.caminho = [];
      c.caminhoIdx = 0;
      aplicarPosContinua(u, dep.x, dep.y);
      definirVisual?.(u.id, dep.x, dep.y);
    }
    return;
  }

  if (c.fase === "depositando") {
    const dep = pontoDepositoMadeira();
    definirVisual?.(u.id, dep.x, dep.y);
    if (agora >= c.hitAte) {
      iniciarColetaMadeira(u, mapa, lenhadores, agora, estado);
    }
  }
}

/**
 * Limpa estado de coleta (ao sair da tarefa madeira).
 * @param {object} u
 */
export function limparColetaMadeira(u) {
  if (u?.coletaMadeira) delete u.coletaMadeira;
}
