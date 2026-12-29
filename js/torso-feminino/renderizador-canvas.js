/**
 * Viewport: fundo neutro + malha texturizada (pintura AAA) + guias opcionais.
 */

import {
  ANCORAS,
  BIND_ALTURA,
  BIND_LARGURA,
  PARAMS_BIND,
} from "./ancoras-bind.js";
import { criarMotorMalha } from "./motor-malha.js";
import { criarCacheTons } from "./tingir-pele.js";

/** @param {import("./params.js").ParamsTorso} params */
function ehIdentidadeBind(params) {
  for (const chave of Object.keys(PARAMS_BIND)) {
    if (Math.abs(Number(params[chave]) - PARAMS_BIND[chave]) > 0.001) return false;
  }
  return true;
}

/**
 * @param {HTMLCanvasElement} canvas
 */
export function criarRenderizadorCanvas(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
  if (!ctx) throw new Error("Canvas 2D indisponível");

  const malha = criarMotorMalha();
  /** @type {ReturnType<typeof criarCacheTons> | null} */
  let tons = null;
  /** @type {HTMLImageElement | null} */
  let imgBind = null;

  const estado = {
    dpr: 1,
    cssW: 0,
    cssH: 0,
    ultimoModo: "—",
  };

  /**
   * @param {HTMLImageElement} img
   */
  function definirTexturaBind(img) {
    imgBind = img;
    tons = criarCacheTons(img);
    malha.reconstruir();
  }

  function redimensionar(cssW, cssH, dpr) {
    const w = Math.max(1, Math.floor(cssW * dpr));
    const h = Math.max(1, Math.floor(cssH * dpr));
    if (canvas.width === w && canvas.height === h && estado.cssW === cssW) return;
    canvas.width = w;
    canvas.height = h;
    estado.dpr = dpr;
    estado.cssW = cssW;
    estado.cssH = cssH;
  }

  /**
   * @param {import("./params.js").ParamsTorso} params
   */
  function desenhar(params) {
    const dpr = estado.dpr;
    const cssW = estado.cssW || canvas.clientWidth;
    const cssH = estado.cssH || canvas.clientHeight;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const fundo = ctx.createLinearGradient(0, 0, 0, cssH);
    fundo.addColorStop(0, "#c8c6c4");
    fundo.addColorStop(0.55, "#a9a7a5");
    fundo.addColorStop(1, "#8f8d8b");
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!imgBind || !tons) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "rgba(20,16,14,0.55)";
      ctx.font = "600 14px Nunito Sans, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Carregando pintura…", cssW * 0.5, cssH * 0.5);
      return;
    }

    const escala = Math.min(cssW / BIND_LARGURA, cssH / BIND_ALTURA) * 0.92;
    const destW = BIND_LARGURA * escala;
    const destH = BIND_ALTURA * escala;
    const destX = (cssW - destW) * 0.5;
    const destY = (cssH - destH) * 0.42;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sombra de contato
    ctx.save();
    ctx.filter = "blur(14px)";
    ctx.fillStyle = "rgba(28, 22, 20, 0.35)";
    ctx.beginPath();
    ctx.ellipse(
      destX + destW * 0.5,
      destY + destH * 0.88,
      destW * 0.28,
      destH * 0.03,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    const tex = params.sombreamento === false ? imgBind : tons.obter(params.tomPele);

    // Identidade = pintura original pixel-perfect (sem custo de 1008 tris)
    if (ehIdentidadeBind(params)) {
      ctx.drawImage(tex, destX, destY, destW, destH);
      estado.ultimoModo = "bind direto";
    } else {
      malha.atualizarVertices(params);
      malha.desenhar(ctx, tex, destX, destY, destW, destH);
      estado.ultimoModo = `malha ${ (malha.cols - 1) * (malha.rows - 1) * 2 } tris`;
    }

    if (params.guias) {
      const sx = destW / BIND_LARGURA;
      const sy = destH / BIND_ALTURA;
      const tx = (px) => destX + px * sx;
      const ty = (py) => destY + py * sy;
      ctx.save();
      ctx.strokeStyle = "rgba(80,140,180,0.55)";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      const linhas = [
        [ANCORAS.cx - ANCORAS.meioOmbro, ANCORAS.yOmbro, ANCORAS.cx + ANCORAS.meioOmbro, ANCORAS.yOmbro],
        [ANCORAS.seioE.x - ANCORAS.seioE.r, ANCORAS.ySeio, ANCORAS.seioD.x + ANCORAS.seioD.r, ANCORAS.ySeio],
        [ANCORAS.cx - ANCORAS.meioCintura, ANCORAS.yCintura, ANCORAS.cx + ANCORAS.meioCintura, ANCORAS.yCintura],
        [ANCORAS.cx - ANCORAS.meioQuadril, ANCORAS.yQuadril, ANCORAS.cx + ANCORAS.meioQuadril, ANCORAS.yQuadril],
      ];
      for (const [x1, y1, x2, y2] of linhas) {
        ctx.beginPath();
        ctx.moveTo(tx(x1), ty(y1));
        ctx.lineTo(tx(x2), ty(y2));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  return {
    redimensionar,
    definirTexturaBind,
    desenhar,
    get ultimoModo() {
      return estado.ultimoModo;
    },
    get triangulos() {
      return (malha.cols - 1) * (malha.rows - 1) * 2;
    },
  };
}
