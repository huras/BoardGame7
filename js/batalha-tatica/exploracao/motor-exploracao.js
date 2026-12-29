import { obterInvestigavel } from "../dados/investigaveis.js";
import { MS_POR_CELULA_EXPLORACAO } from "../params.js";
import { atualizarFacingUnidade } from "../render/facing-unidade.js";
import { aguardarMs, lerp } from "../utilitarios.js";
import {
  caminhoLivreAte,
  linhaAndavel,
  puxarCordaCaminho,
  pontoAndavelNoMapa,
  tileAdjacenteMaisProximo,
} from "./caminho-livre.js";
import {
  empurrarRastro,
  garantirRastroParty,
  partyEmFila,
  posContinuaUnidade,
  sincronizarFilaNoRastro,
} from "./fila-party.js";
import { limparCancelarAndarExploracao } from "./locomocao-wasd.js";
import {
  estadoPortal,
  resolverTravessiaPortal,
} from "./mundo.js";

/**
 * @param {object} estado
 * @returns {object | null}
 */
export function liderExploracao(estado) {
  return (
    (estado?.unidades || []).find((u) => u.id === "j1" && u.viva) ||
    (estado?.unidades || []).find(
      (u) => u.viva && u.equipe === "jogador" && !u.estrutura,
    ) ||
    null
  );
}

/**
 * Tile lógico a partir da posição contínua.
 * @param {object} u
 */
function tileDeUnidade(u) {
  const p = posContinuaUnidade(u);
  return { x: Math.round(p.x), y: Math.round(p.y) };
}

/**
 * Mesmo critério da batalha: unidade “está” no tile de Math.round(fx/fy).
 * @param {object} u
 * @param {number} tx
 * @param {number} ty
 */
function estaNoTile(u, tx, ty) {
  const t = tileDeUnidade(u);
  return t.x === (tx | 0) && t.y === (ty | 0);
}

/**
 * @param {object} a
 * @param {object} b
 */
function tilesAdjacentesOuIguais(a, b) {
  const ta = tileDeUnidade(a);
  const tb = tileDeUnidade(b);
  return Math.abs(ta.x - tb.x) + Math.abs(ta.y - tb.y) <= 1;
}

/**
 * Aliados/party/NPCs faláveis sob o clique (não o próprio herói).
 * @param {object} estado
 * @param {{ x: number, y: number, fx?: number, fy?: number }} cel
 * @param {object} lider
 */
export function unidadeFalavelNoClique(estado, cel, lider) {
  if (!estado || !cel || !lider) return null;
  const tx = cel.x | 0;
  const ty = cel.y | 0;
  /** @type {object[]} */
  const vivos = (estado.unidades || []).filter(
    (u) =>
      u &&
      u.viva &&
      !u.estrutura &&
      u.id !== lider.id &&
      (u.equipe === "jogador" || u.equipe === "aliado"),
  );
  const noTile = vivos.find((u) => {
    const t = tileDeUnidade(u);
    return t.x === tx && t.y === ty;
  });
  if (noTile) return noTile;

  if (Number.isFinite(cel.fx) && Number.isFinite(cel.fy)) {
    let melhor = null;
    let melhorD = 0.7;
    for (const u of vivos) {
      const p = posContinuaUnidade(u);
      const d = Math.hypot(p.x - cel.fx, p.y - cel.fy);
      if (d < melhorD) {
        melhorD = d;
        melhor = u;
      }
    }
    return melhor;
  }
  return null;
}

/**
 * Destino contínuo perto do alvo (mesmo tile se andável, senão adjacente).
 * @param {object} estado
 * @param {object} lider
 * @param {object} alvo
 */
function destinoParaFalarCom(estado, lider, alvo) {
  const ta = tileDeUnidade(alvo);
  const pa = posContinuaUnidade(alvo);
  if (pontoAndavelNoMapa(estado.mapa, pa.x, pa.y)) {
    return { x: pa.x, y: pa.y, tileX: ta.x, tileY: ta.y };
  }
  if (pontoAndavelNoMapa(estado.mapa, ta.x, ta.y)) {
    return { x: ta.x, y: ta.y, tileX: ta.x, tileY: ta.y };
  }
  const tl = tileDeUnidade(lider);
  const adj = tileAdjacenteMaisProximo(estado, tl.x, tl.y, ta.x, ta.y);
  if (adj) {
    return { x: adj.x, y: adj.y, tileX: adj.x, tileY: adj.y, caminho: adj.caminho };
  }
  return null;
}

/**
 * @param {object} lider
 * @param {object} alvo
 */
function virarParaAlvo(lider, alvo) {
  const a = posContinuaUnidade(lider);
  const b = posContinuaUnidade(alvo);
  atualizarFacingUnidade(lider, b.x - a.x, b.y - a.y);
  atualizarFacingUnidade(alvo, a.x - b.x, a.y - b.y);
}

/**
 * Destino contínuo do clique (centro do tile se não houver fx/fy).
 * @param {{ x: number, y: number, fx?: number, fy?: number }} cel
 */
function destinoContinuoDoClique(cel) {
  if (Number.isFinite(cel?.fx) && Number.isFinite(cel?.fy)) {
    return { x: cel.fx, y: cel.fy };
  }
  return { x: cel.x, y: cel.y };
}

/**
 * Converte path em tiles para waypoints contínuos (origem/fim livres) + corda.
 * @param {object} estado
 * @param {{ x: number, y: number }[]} caminhoTiles
 * @param {{ x: number, y: number }} origem
 * @param {{ x: number, y: number }} destino
 */
export function caminhoTilesParaContinuo(estado, caminhoTiles, origem, destino) {
  if (!caminhoTiles?.length) return null;
  /** @type {{ x: number, y: number }[]} */
  const pts = [{ x: origem.x, y: origem.y }];
  for (let i = 1; i < caminhoTiles.length - 1; i++) {
    const t = caminhoTiles[i];
    pts.push({ x: t.x, y: t.y });
  }
  const ultimo = caminhoTiles[caminhoTiles.length - 1];
  const fim = destino || { x: ultimo.x, y: ultimo.y };
  if (
    Math.round(fim.x) === ultimo.x &&
    Math.round(fim.y) === ultimo.y
  ) {
    pts.push({ x: fim.x, y: fim.y });
  } else {
    pts.push({ x: ultimo.x, y: ultimo.y });
  }
  /** @type {{ x: number, y: number }[]} */
  const limpo = [];
  for (const p of pts) {
    const ant = limpo[limpo.length - 1];
    if (!ant || Math.hypot(p.x - ant.x, p.y - ant.y) > 0.001) limpo.push(p);
  }
  if (limpo.length < 2) return limpo.length ? limpo : null;
  return puxarCordaCaminho(estado, limpo);
}

/**
 * Ponto amostrado ao longo da polilinha (distância desde o início).
 * @param {{ de: {x:number,y:number}, para: {x:number,y:number}, len: number, inicio: number }[]} segs
 * @param {number} dist
 */
function pontoNaPolilinha(segs, dist) {
  if (!segs.length) return { x: 0, y: 0 };
  if (dist <= 0) return { x: segs[0].de.x, y: segs[0].de.y };
  const ultimo = segs[segs.length - 1];
  const total = ultimo.inicio + ultimo.len;
  if (dist >= total) return { x: ultimo.para.x, y: ultimo.para.y };
  for (const seg of segs) {
    if (dist <= seg.inicio + seg.len) {
      const t = (dist - seg.inicio) / seg.len;
      return {
        x: lerp(seg.de.x, seg.para.x, t),
        y: lerp(seg.de.y, seg.para.y, t),
      };
    }
  }
  return { x: ultimo.para.x, y: ultimo.para.y };
}

/**
 * Move o líder em trajetória contínua (velocidade constante); a party segue o rastro.
 * @param {object} deps
 * @param {object} estado
 * @param {{x:number,y:number}[]} caminhoContinuo
 */
export async function animarCaminhoExploracao(deps, estado, caminhoContinuo) {
  const lider = liderExploracao(estado);
  if (!lider || !caminhoContinuo?.length) return false;

  limparCancelarAndarExploracao(estado);
  const { renderizador, aoAtualizar, foiCancelado, estadoAldeia } = deps;
  const party = partyEmFila(estado, lider, estadoAldeia || null);
  if (estado.modoCidade) {
    const idsFila = party.map((u) => u.id).join(",");
    if (estado._chaveFilaAldeia !== idsFila) {
      estado.rastroParty = null;
      estado._chaveFilaAldeia = idsFila;
    }
  }
  const rastro = garantirRastroParty(estado, lider, party);
  const definirVisual = (id, x, y) =>
    renderizador?.definirPosicaoVisual?.(id, x, y);

  sincronizarFilaNoRastro(party, rastro, definirVisual);

  /** @type {{ de: {x:number,y:number}, para: {x:number,y:number}, len: number, inicio: number }[]} */
  const segs = [];
  let comprimento = 0;
  for (let i = 1; i < caminhoContinuo.length; i++) {
    const de = caminhoContinuo[i - 1];
    const para = caminhoContinuo[i];
    const len = Math.hypot(para.x - de.x, para.y - de.y);
    if (len < 1e-6) continue;
    segs.push({ de, para, len, inicio: comprimento });
    comprimento += len;
  }
  if (!segs.length) {
    const fim = caminhoContinuo[caminhoContinuo.length - 1];
    aplicarFimMovimento(fim, rastro, party, definirVisual, renderizador, estado, aoAtualizar);
    return true;
  }

  const msTotal = Math.max(90, comprimento * MS_POR_CELULA_EXPLORACAO);
  let ultimoPan = 0;
  const ok = await aguardarMs(
    msTotal,
    (t) => {
      const dist = t * comprimento;
      const p = pontoNaPolilinha(segs, dist);
      empurrarRastro(rastro, p.x, p.y, 0.03);
      sincronizarFilaNoRastro(party, rastro, definirVisual);
      if (dist - ultimoPan > 0.35 || t >= 0.999) {
        ultimoPan = dist;
        renderizador?.panPara?.(p.x + 0.5, p.y + 0.5, 0.2);
      }
    },
    foiCancelado,
  );
  if (!ok) return false;

  const fim = segs[segs.length - 1].para;
  aplicarFimMovimento(fim, rastro, party, definirVisual, renderizador, estado, aoAtualizar);
  return true;
}

/**
 * @param {{x:number,y:number}} fim
 */
function aplicarFimMovimento(
  fim,
  rastro,
  party,
  definirVisual,
  renderizador,
  estado,
  aoAtualizar,
) {
  empurrarRastro(rastro, fim.x, fim.y, 0.01);
  sincronizarFilaNoRastro(party, rastro, definirVisual);
  renderizador?.snapVisual?.(estado);
  aoAtualizar?.(estado);
}

/**
 * Monta e anima um caminho até destinoContinuo.
 * @returns {Promise<boolean>}
 */
async function andarAte(deps, estado, origem, tileOrigem, destinoContinuo, alvoTileX, alvoTileY, permitirAdjacente = false) {
  /** @type {{ x: number, y: number }[] | null} */
  let caminhoContinuo = null;
  if (linhaAndavel(estado, origem.x, origem.y, destinoContinuo.x, destinoContinuo.y)) {
    caminhoContinuo = [
      { x: origem.x, y: origem.y },
      { x: destinoContinuo.x, y: destinoContinuo.y },
    ];
  } else {
    let caminhoTiles = caminhoLivreAte(
      estado,
      tileOrigem.x,
      tileOrigem.y,
      alvoTileX,
      alvoTileY,
    );
    if (!caminhoTiles && permitirAdjacente) {
      const adj = tileAdjacenteMaisProximo(
        estado,
        tileOrigem.x,
        tileOrigem.y,
        alvoTileX,
        alvoTileY,
      );
      if (adj) {
        destinoContinuo = { x: adj.x, y: adj.y };
        caminhoTiles = adj.caminho;
      }
    }
    if (!caminhoTiles) return false;
    caminhoContinuo = caminhoTilesParaContinuo(
      estado,
      caminhoTiles,
      origem,
      destinoContinuo,
    );
  }
  if (!caminhoContinuo?.length) return false;
  return animarCaminhoExploracao(deps, estado, caminhoContinuo);
}

/**
 * Clique na exploração: falar com unidade / POI / portal / andar.
 * @returns {Promise<{
 *   ok: boolean,
 *   acao?: "mover" | "investigar" | "portal" | "falar" | "nada",
 *   investigavel?: object,
 *   portal?: object,
 *   unidadeFala?: object,
 *   mensagem?: string,
 * }>}
 */
export async function processarCliqueExploracao(deps, ctx) {
  const {
    estado,
    cel,
    portaisPorTile,
    investigaveisPorTile,
    progresso,
    investigacoesFeitas,
  } = ctx;
  const lider = liderExploracao(estado);
  if (!lider) return { ok: false, acao: "nada" };

  const chave = `${cel.x},${cel.y}`;
  const portal = portaisPorTile?.get(chave) || null;
  const investigavel = investigaveisPorTile?.get(chave) || null;
  const origem = posContinuaUnidade(lider);
  const tileOrigem = tileDeUnidade(lider);
  const alvoFala = unidadeFalavelNoClique(estado, cel, lider);

  // Clique em aliado/NPC → aproxima e conversa.
  if (alvoFala) {
    if (tilesAdjacentesOuIguais(lider, alvoFala)) {
      virarParaAlvo(lider, alvoFala);
      return { ok: true, acao: "falar", unidadeFala: alvoFala };
    }
    const dest = destinoParaFalarCom(estado, lider, alvoFala);
    if (!dest) {
      return {
        ok: false,
        acao: "nada",
        mensagem: "Não consigo chegar perto.",
      };
    }
    const okAndar = await andarAte(
      deps,
      estado,
      origem,
      tileOrigem,
      { x: dest.x, y: dest.y },
      dest.tileX,
      dest.tileY,
      true,
    );
    if (!okAndar) {
      return {
        ok: false,
        acao: "nada",
        mensagem: "Não consigo chegar perto.",
      };
    }
    const alvoAgora =
      (estado.unidades || []).find((u) => u.id === alvoFala.id && u.viva) ||
      alvoFala;
    if (tilesAdjacentesOuIguais(lider, alvoAgora)) {
      virarParaAlvo(lider, alvoAgora);
      return { ok: true, acao: "falar", unidadeFala: alvoAgora };
    }
    return {
      ok: true,
      acao: "mover",
      mensagem: "Preciso chegar mais perto pra falar.",
    };
  }

  // Eventos de tile só se o herói já ocuparia esse tile numa batalha.
  if (portal && estaNoTile(lider, portal.x, portal.y)) {
    return { ok: true, acao: "portal", portal };
  }

  if (
    investigavel &&
    !portal &&
    estaNoTile(lider, investigavel.x, investigavel.y)
  ) {
    if (
      investigavel.umaVez &&
      investigacoesFeitas?.includes(investigavel.id)
    ) {
      return {
        ok: true,
        acao: "nada",
        mensagem: "Já investiguei isso.",
      };
    }
    return { ok: true, acao: "investigar", investigavel };
  }

  const emVila = Boolean(estado?.modoCidade);
  // Aventura: chão vazio não anda (WASD). Vila: clique-pra-andar liberado.
  if (!portal && !investigavel && !emVila) {
    return { ok: true, acao: "nada" };
  }

  let alvoTileX = cel.x;
  let alvoTileY = cel.y;
  let destinoContinuo = destinoContinuoDoClique(cel);
  // POI/portal: termina no centro lógico do tile (mesmo Math.round da batalha).
  if (investigavel || portal) {
    destinoContinuo = { x: alvoTileX, y: alvoTileY };
  }

  const moveu = await andarAte(
    deps,
    estado,
    origem,
    tileOrigem,
    destinoContinuo,
    alvoTileX,
    alvoTileY,
    Boolean(portal || investigavel),
  );
  if (!moveu) {
    return { ok: false, acao: "nada", mensagem: "Não consigo chegar ali." };
  }

  if (portal && estaNoTile(lider, portal.x, portal.y)) {
    const est = estadoPortal(portal, progresso);
    if (est === "bloqueado") {
      return {
        ok: true,
        acao: "nada",
        portal,
        mensagem:
          portal.rotulo
            ? `${portal.rotulo} — ainda não é seguro.`
            : "Ainda não é seguro por aqui.",
      };
    }
    return { ok: true, acao: "portal", portal };
  }

  if (
    investigavel &&
    estaNoTile(lider, investigavel.x, investigavel.y)
  ) {
    if (
      investigavel.umaVez &&
      investigacoesFeitas?.includes(investigavel.id)
    ) {
      return {
        ok: true,
        acao: "nada",
        mensagem: "Já investiguei isso.",
      };
    }
    return { ok: true, acao: "investigar", investigavel };
  }

  return { ok: true, acao: "mover" };
}

/**
 * Monta diálogo curto a partir de um investigável.
 * @param {object} investigavel
 * @param {string[]} investigacoesFeitas
 */
export function montarDialogoInvestigacao(investigavel, investigacoesFeitas) {
  const inv = investigavel?.id
    ? investigavel
    : obterInvestigavel(investigavel);
  if (!inv) return null;
  const jaFez = investigacoesFeitas?.includes(inv.id);
  const bruto =
    jaFez && inv.umaVez
      ? [{ texto: "Não há nada de novo aqui.", modo: "narracao" }]
      : inv.linhas || [];
  const retratoPensa =
    "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-though-something.png";
  return {
    id: `investigacao-${inv.id}`,
    falante: "Chaves",
    retrato: retratoPensa,
    linhas: bruto.map((entrada) => {
      if (typeof entrada === "string") {
        return { texto: entrada, modo: "narracao" };
      }
      const modo = entrada.modo || "narracao";
      return {
        texto: entrada.texto || "",
        modo,
        retrato:
          modo === "pensamento"
            ? entrada.retrato || retratoPensa
            : entrada.retrato,
        falante: modo === "fala" ? entrada.falante || "Chaves" : undefined,
      };
    }),
  };
}

/**
 * Preview de caminho só até alvos clicáveis (falar / POI / portal).
 * @param {object} estado
 * @param {{ x: number, y: number, fx?: number, fy?: number }} cel
 * @param {{ temAlvo?: boolean }} [opcoes]
 */
export function previewCaminhoExploracao(estado, cel, opcoes = {}) {
  if (!opcoes.temAlvo) return null;
  const lider = liderExploracao(estado);
  if (!lider || !cel) return null;
  const origem = posContinuaUnidade(lider);
  const destino = destinoContinuoDoClique(cel);
  if (linhaAndavel(estado, origem.x, origem.y, destino.x, destino.y)) {
    return [
      { x: origem.x, y: origem.y },
      { x: destino.x, y: destino.y },
    ];
  }
  const tile = tileDeUnidade(lider);
  const tiles = caminhoLivreAte(estado, tile.x, tile.y, cel.x, cel.y);
  if (!tiles) return null;
  return caminhoTilesParaContinuo(estado, tiles, origem, destino);
}

export { resolverTravessiaPortal, estadoPortal };
