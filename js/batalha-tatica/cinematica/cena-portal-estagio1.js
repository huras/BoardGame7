import {
  MS_PORTAL_ABERTO,
  MS_PORTAL_CAMERA,
  MS_PORTAL_COLAPSAR,
  MS_PORTAL_CUSPIR,
  MS_PORTAL_ERGUER,
  MS_PORTAL_IMPACTO,
  MS_PORTAL_JOELHOS,
  MS_PORTAL_NASCER,
  PORTAL_ESPADA,
  PORTAL_GIROS_ESPADA,
  PORTAL_GIROS_HEROI,
  PORTAL_POUSO,
  PORTAL_TILE,
  ZOOM_CENA_PORTAL,
} from "../params.js";
import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import { aquecerSprites } from "../render/cache-sprites.js";
import {
  aguardarMs,
  lerp,
  suavizarEntradaSaida,
} from "../utilitarios.js";
import { tocarVioloncelloAtaque } from "../audio/sfx.js";

export const SPRITE_PROTAG_HURLED =
  "assets/fire-emblem/cat-womans/protagonist-young-man-piece-hurled-in-the-air.png";
export const SPRITE_PROTAG_FALLEN =
  "assets/fire-emblem/cat-womans/protagonist-young-man-piece-fallen-on-ground.png";
export const SPRITE_PROTAG_KNEES =
  "assets/fire-emblem/cat-womans/protagonist-young-man-piece-down-on-knees.png";
export const SPRITE_PROTAG_IDLE =
  "assets/fire-emblem/cat-womans/protagonist-young-man-piece.png";
export const SPRITE_ESPADA_CENA =
  "assets/fire-emblem/cat-womans/isekai-sword-rusted-broken.png";

const ID_HEROI = "j1";
const ID_ESPADA = "item-espada-isekai-1";
const ID_PROP_ESPADA = "prop-espada-spit";

/**
 * Abertura AAA do estágio 1: portal em (3,5) cospe Chaves até (1,5)
 * e revela a espada enferrujada em (4,5).
 *
 * @param {{
 *   renderizador: object,
 *   estado: object,
 *   aoAtualizarEstado?: (e: object) => void,
 *   acrescentarEventosCena?: (eventos: object[]) => void,
 * }} deps
 */
export async function apresentarCenaPortalEstagio1(deps) {
  const { renderizador, estado, aoAtualizarEstado, acrescentarEventosCena } =
    deps;
  if (!renderizador || !estado) return { cancelado: true };

  aquecerSprites([
    SPRITE_PROTAG_HURLED,
    SPRITE_PROTAG_FALLEN,
    SPRITE_PROTAG_KNEES,
    SPRITE_PROTAG_IDLE,
    SPRITE_ESPADA_CENA,
  ]);

  let pulado = false;
  let podePular = false;
  const aoTecla = (ev) => {
    if (!podePular) return;
    if (ev.key === "Escape" || ev.key === " " || ev.key === "Enter") {
      ev.preventDefault();
      pulado = true;
    }
  };
  const aoPonteiro = () => {
    if (!podePular) return;
    pulado = true;
  };
  window.addEventListener("keydown", aoTecla, true);
  window.addEventListener("pointerdown", aoPonteiro, true);
  window.setTimeout(() => {
    podePular = true;
  }, 420);

  const zoomAntes = renderizador.zoom;
  const spitVx = PORTAL_POUSO.x - PORTAL_TILE.x;
  const spitVy = PORTAL_POUSO.y - PORTAL_TILE.y;

  function limparListeners() {
    window.removeEventListener("keydown", aoTecla, true);
    window.removeEventListener("pointerdown", aoPonteiro, true);
  }

  function revelarEspada() {
    const item = (estado.itensChao || []).find((i) => i.id === ID_ESPADA);
    if (item && item.ocultoCena) {
      item.ocultoCena = false;
      acrescentarEventosCena?.([
        { tipo: TIPOS_EVENTO.ITEM_REVELADO_CENA, itemId: ID_ESPADA },
      ]);
      aoAtualizarEstado?.(estado);
    }
  }

  /** Persiste no histórico para snapVisual / refrescarEstado não esconderem de novo. */
  function revelarHeroiLogico() {
    const u = (estado.unidades || []).find((n) => n.id === ID_HEROI);
    if (!u || !u.ocultaAteCena) return;
    u.ocultaAteCena = false;
    acrescentarEventosCena?.([
      { tipo: TIPOS_EVENTO.UNIDADE_REVELADA_CENA, unidadeId: ID_HEROI },
    ]);
    aoAtualizarEstado?.(estado);
  }

  function aplicarEstadoFinal() {
    renderizador.definirPortal(null);
    renderizador.definirPropCena(ID_PROP_ESPADA, null);
    renderizador.definirSpriteVisual(ID_HEROI, null);
    renderizador.definirOffsetVisual(ID_HEROI, 0);
    renderizador.definirRotacaoUnidade(ID_HEROI, 0);
    renderizador.definirPosicaoVisual(ID_HEROI, PORTAL_POUSO.x, PORTAL_POUSO.y);
    renderizador.definirEscalaUnidade(ID_HEROI, 1);
    revelarHeroiLogico();
    renderizador.definirAlphaUnidade(ID_HEROI, 1);
    renderizador.destravarUnidade(ID_HEROI);
    revelarEspada();
  }

  /**
   * @param {number} ms
   * @param {(t: number) => void} [onFrame]
   * @returns {Promise<boolean>} true se pulou
   */
  async function beat(ms, onFrame) {
    if (pulado) return true;
    await aguardarMs(
      ms,
      (t) => {
        if (pulado) return;
        onFrame?.(t);
      },
      () => pulado,
    );
    return pulado;
  }

  try {
    renderizador.travarUnidade(ID_HEROI);
    renderizador.definirAlphaUnidade(ID_HEROI, 0);
    renderizador.definirPosicaoVisual(ID_HEROI, PORTAL_TILE.x, PORTAL_TILE.y);
    renderizador.definirEscalaUnidade(ID_HEROI, 0.85);
    renderizador.definirSpriteVisual(ID_HEROI, SPRITE_PROTAG_HURLED);
    renderizador.definirOffsetVisual(ID_HEROI, 0);

    await renderizador.enquadrarSuave(
      PORTAL_TILE.x + 0.5,
      PORTAL_TILE.y + 0.5,
      ZOOM_CENA_PORTAL,
      { duracaoMs: MS_PORTAL_CAMERA },
    );

    if (!pulado) {
      tocarVioloncelloAtaque();
      renderizador.tremer(3, MS_PORTAL_NASCER * 0.45);
      await beat(MS_PORTAL_NASCER, (t) => {
        renderizador.definirPortal({
          x: PORTAL_TILE.x,
          y: PORTAL_TILE.y,
          fase: "nascendo",
          progresso: t,
          spitVx,
          spitVy,
        });
      });
    }

    if (!pulado) {
      renderizador.definirPortal({
        x: PORTAL_TILE.x,
        y: PORTAL_TILE.y,
        fase: "aberto",
        progresso: 1,
        spitVx,
        spitVy,
      });
      await beat(MS_PORTAL_ABERTO);
    }

    if (!pulado) {
      renderizador.definirPortal({
        x: PORTAL_TILE.x,
        y: PORTAL_TILE.y,
        fase: "cuspir",
        progresso: 1,
        spitVx,
        spitVy,
      });
      revelarHeroiLogico();
      renderizador.definirAlphaUnidade(ID_HEROI, 1);
      renderizador.definirRotacaoUnidade(ID_HEROI, 0);
      renderizador.definirPropCena(ID_PROP_ESPADA, {
        sprite: SPRITE_ESPADA_CENA,
        x: PORTAL_TILE.x,
        y: PORTAL_TILE.y,
        escala: 0.85,
        alpha: 1,
        rotacao: 0,
        offsetY: -0.1,
      });
      renderizador.tremer(5, MS_PORTAL_CUSPIR * 0.35);
      renderizador.adicionarEfeito({
        tipo: "flash",
        x: PORTAL_TILE.x,
        y: PORTAL_TILE.y,
        cor: "rgba(200,170,255,0.95)",
        duracao: 320,
      });

      await beat(MS_PORTAL_CUSPIR, (t) => {
        const s = suavizarEntradaSaida(t);
        const arco = Math.sin(Math.PI * s) * 0.85;
        const x = lerp(PORTAL_TILE.x, PORTAL_POUSO.x, s);
        const y = lerp(PORTAL_TILE.y, PORTAL_POUSO.y, s) - arco;
        renderizador.definirPosicaoVisual(ID_HEROI, x, y);
        renderizador.definirEscalaUnidade(
          ID_HEROI,
          lerp(0.9, 1.12, Math.sin(Math.PI * s)),
        );
        renderizador.definirSpriteVisual(ID_HEROI, SPRITE_PROTAG_HURLED);
        renderizador.definirOffsetVisual(ID_HEROI, -arco * 0.15);
        renderizador.definirRotacaoUnidade(
          ID_HEROI,
          s * PORTAL_GIROS_HEROI * Math.PI * 2,
        );

        const arcoEspada = Math.sin(Math.PI * s) * 0.7;
        const ex = lerp(PORTAL_TILE.x, PORTAL_ESPADA.x, s);
        const ey = lerp(PORTAL_TILE.y, PORTAL_ESPADA.y, s) - arcoEspada;
        renderizador.definirPropCena(ID_PROP_ESPADA, {
          sprite: SPRITE_ESPADA_CENA,
          x: ex,
          y: ey,
          escala: lerp(0.85, 1.05, Math.sin(Math.PI * s)),
          alpha: 1,
          rotacao: -s * PORTAL_GIROS_ESPADA * Math.PI * 2,
          offsetY: -arcoEspada * 0.2,
        });
      });
    }

    if (!pulado) {
      renderizador.definirPosicaoVisual(
        ID_HEROI,
        PORTAL_POUSO.x,
        PORTAL_POUSO.y,
      );
      renderizador.definirSpriteVisual(ID_HEROI, SPRITE_PROTAG_FALLEN);
      renderizador.definirOffsetVisual(ID_HEROI, 0.08);
      renderizador.definirEscalaUnidade(ID_HEROI, 1);
      renderizador.definirRotacaoUnidade(ID_HEROI, 0);
      renderizador.definirPropCena(ID_PROP_ESPADA, null);
      renderizador.adicionarEfeito({
        tipo: "anel",
        x: PORTAL_POUSO.x,
        y: PORTAL_POUSO.y,
        cor: "rgba(255, 210, 140, 0.8)",
        duracao: 520,
      });
      renderizador.adicionarEfeito({
        tipo: "flash",
        x: PORTAL_POUSO.x,
        y: PORTAL_POUSO.y,
        cor: "rgba(255,255,255,0.7)",
        duracao: 220,
      });
      renderizador.adicionarEfeito({
        tipo: "anel",
        x: PORTAL_ESPADA.x,
        y: PORTAL_ESPADA.y,
        cor: "rgba(180, 210, 255, 0.75)",
        duracao: 480,
      });
      renderizador.tremer(7, 280);
      revelarEspada();
      await beat(MS_PORTAL_IMPACTO);
    }

    if (!pulado) {
      await beat(MS_PORTAL_COLAPSAR, (t) => {
        renderizador.definirPortal({
          x: PORTAL_TILE.x,
          y: PORTAL_TILE.y,
          fase: "colapsando",
          progresso: t,
          spitVx,
          spitVy,
        });
      });
      renderizador.definirPortal(null);
    }

    if (!pulado) {
      await renderizador.focarSuave(
        PORTAL_POUSO.x + 0.5,
        PORTAL_POUSO.y + 0.5,
        {
          fracaoX: 0.5,
          fracaoY: 0.48,
          duracaoMs: 420,
        },
      );
    }

    if (!pulado) {
      renderizador.definirSpriteVisual(ID_HEROI, SPRITE_PROTAG_KNEES);
      renderizador.definirOffsetVisual(ID_HEROI, 0.04);
      await beat(MS_PORTAL_JOELHOS);
    }

    if (!pulado) {
      await beat(MS_PORTAL_ERGUER, (t) => {
        const s = suavizarEntradaSaida(t);
        if (s > 0.55) {
          renderizador.definirSpriteVisual(ID_HEROI, null);
          renderizador.definirOffsetVisual(ID_HEROI, 0);
        } else {
          renderizador.definirSpriteVisual(ID_HEROI, SPRITE_PROTAG_KNEES);
          renderizador.definirOffsetVisual(ID_HEROI, lerp(0.04, 0, s));
        }
        renderizador.definirEscalaUnidade(ID_HEROI, lerp(0.97, 1, s));
      });
    }

    aplicarEstadoFinal();
    await renderizador.definirZoomSuave(zoomAntes, { duracaoMs: 520 });
    return { cancelado: false, pulado };
  } finally {
    limparListeners();
  }
}
