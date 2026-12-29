import * as THREE from "three";
import {
  desenharFundoAmostrado,
  desenharVinhetaEFusao,
  montarCamadasRecorte,
} from "./composicao-recorte.js";
import {
  CARTA_ALTURA_PX,
  CARTA_LARGURA_PX,
  FUNDO_BARALHO_SAVANNAH,
} from "./constantes.js";
import { carregarImagem, criarCanvas, desenharCapa } from "./imagem-carta.js";
import { ICONE_COMIDA_URL } from "../../dados/sobrevivencia.js";

/** Fração da altura ocupada pela caixa de texto inferior. */
const FRACAO_CAIXA_TEXTO = 0.24;

const SELOS = Object.freeze({
  str: Object.freeze({
    rotulo: "STR",
    borda: "rgba(220, 60, 50, 0.95)",
    valor: "#ff6a5c",
  }),
  caca: Object.freeze({
    rotulo: "CAÇA",
    borda: "rgba(120, 190, 90, 0.95)",
    valor: "#9be07a",
  }),
});

/**
 * Selo circular no canto superior direito; `ordem` empilha para baixo.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ rotulo: string, borda: string, valor: string }} estilo
 * @param {number | string} valor
 * @param {number} w
 * @param {number} ordem
 */
function desenharSelo(ctx, estilo, valor, w, ordem) {
  const r = 52;
  const cx = w - 70;
  const cy = 70 + ordem * (r * 2 + 16);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(12, 10, 8, 0.78)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = estilo.borda;
  ctx.stroke();

  ctx.fillStyle = "#f2e8e0";
  ctx.font = "700 22px Cinzel, Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(estilo.rotulo, cx, cy - 22);

  ctx.fillStyle = estilo.valor;
  ctx.font = "700 44px Cinzel, Georgia, serif";
  ctx.fillText(String(valor), cx, cy + 14);
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ tipo?: string, str?: number | null, habilidades?: { caca?: number } }} carta
 * @param {number} w
 */
function desenharSelos(ctx, carta, w) {
  if (carta.tipo === "objeto") return;
  let ordem = 0;
  if (carta.str != null) desenharSelo(ctx, SELOS.str, carta.str, w, ordem++);
  const caca = carta.habilidades?.caca;
  if (caca != null) desenharSelo(ctx, SELOS.caca, caca, w, ordem++);
}

/**
 * Faixa inferior preta semitransparente (largura total).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ nome: string, nomeCientifico?: string, texto?: string }} dados
 * @param {number} w
 * @param {number} h
 */
function desenharCaixaTexto(ctx, dados, w, h) {
  const boxH = Math.round(h * FRACAO_CAIXA_TEXTO);
  const y0 = h - boxH;

  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
  ctx.fillRect(0, y0, w, boxH);

  const padX = 36;
  let y = y0 + 44;
  ctx.fillStyle = "#f4ead8";
  ctx.font = "700 42px Cinzel, Georgia, serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(dados.nome ?? "", padX, y);

  if (dados.nomeCientifico) {
    y += 36;
    ctx.fillStyle = "rgba(200, 210, 220, 0.85)";
    ctx.font = "italic 400 26px Georgia, serif";
    ctx.fillText(dados.nomeCientifico, padX, y);
  }

  if (dados.texto) {
    y += 40;
    ctx.fillStyle = "rgba(230, 228, 220, 0.92)";
    ctx.font = "400 24px 'Nunito Sans', system-ui, sans-serif";
    const maxW = w - padX * 2;
    const texto = dados.texto.replace(/\bcomida\b/gi, MARCA_COMIDA);
    const linhas = quebrarTexto(ctx, texto, maxW, iconeComida);
    for (const linha of linhas.slice(0, 3)) {
      desenharLinhaComIcones(ctx, linha, padX, y, iconeComida);
      y += 32;
    }
  }
  ctx.restore();
}

/** Caractere que marca, no texto da carta, onde entra o ícone de comida. */
const MARCA_COMIDA = "\u0001";
const TAMANHO_ICONE_COMIDA = 30;

/** @type {HTMLImageElement | null} */
let iconeComida = null;

async function garantirIconeComida() {
  if (iconeComida) return;
  try {
    iconeComida = await carregarImagem(ICONE_COMIDA_URL);
  } catch {
    iconeComida = null;
  }
}

/** @param {HTMLImageElement | null} icone */
function larguraIcone(icone) {
  if (!icone) return 0;
  return (TAMANHO_ICONE_COMIDA * icone.width) / icone.height;
}

/**
 * Largura do texto contando o ícone no lugar de cada marca.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} texto
 * @param {HTMLImageElement | null} icone
 */
function medirComIcones(ctx, texto, icone) {
  const partes = texto.split(MARCA_COMIDA);
  const larguraMarca = icone ? larguraIcone(icone) : ctx.measureText("comida").width;
  return ctx.measureText(partes.join("")).width + (partes.length - 1) * larguraMarca;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} linha
 * @param {number} x
 * @param {number} y linha de base
 * @param {HTMLImageElement | null} icone
 */
function desenharLinhaComIcones(ctx, linha, x, y, icone) {
  const partes = linha.split(MARCA_COMIDA);
  let cx = x;
  partes.forEach((parte, i) => {
    if (i > 0) {
      if (icone) {
        const iw = larguraIcone(icone);
        ctx.drawImage(icone, cx, y - TAMANHO_ICONE_COMIDA * 0.8, iw, TAMANHO_ICONE_COMIDA);
        cx += iw;
      } else {
        ctx.fillText("comida", cx, y);
        cx += ctx.measureText("comida").width;
      }
    }
    if (parte) {
      ctx.fillText(parte, cx, y);
      cx += ctx.measureText(parte).width;
    }
  });
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} texto
 * @param {number} maxW
 * @param {HTMLImageElement | null} icone
 */
function quebrarTexto(ctx, texto, maxW, icone) {
  const palavras = texto.split(/\s+/);
  /** @type {string[]} */
  const linhas = [];
  let atual = "";
  for (const p of palavras) {
    const tentativa = atual ? `${atual} ${p}` : p;
    if (medirComIcones(ctx, tentativa, icone) <= maxW) {
      atual = tentativa;
    } else {
      if (atual) linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {number} anisotropia
 */
function texturaDoCanvas(canvas, anisotropia) {
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = anisotropia;
  textura.needsUpdate = true;
  return textura;
}

/**
 * Vinheta (só recorte), selos e caixa de texto — o que fica preso à superfície.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} carta
 * @param {number} w
 * @param {number} h
 */
function desenharSuperficie(ctx, carta, w, h) {
  if (carta.composicao === "recorte") {
    desenharVinhetaEFusao(ctx, w, h, h - Math.round(h * FRACAO_CAIXA_TEXTO));
  }
  desenharSelos(ctx, carta, w);
  desenharCaixaTexto(ctx, carta, w, h);
}

/**
 * @typedef {{
 *   url: string,
 *   nome: string,
 *   nomeCientifico?: string,
 *   texto?: string,
 *   str: number,
 *   composicao?: "recorte",
 *   fundoUrl?: string | null,
 *   habilidades?: { caca?: number },
 * }} DadosFaceCarta
 */

/**
 * Face em textura única (arte + selos + caixa de texto).
 * Cartas-recorte saem achatadas como o parallax as mostra de frente.
 * @param {DadosFaceCarta} carta
 */
export async function criarTexturaFaceFullArt(carta) {
  const w = CARTA_LARGURA_PX;
  const h = CARTA_ALTURA_PX;
  const { canvas, ctx } = criarCanvas(w, h);
  await garantirIconeComida();

  if (carta.composicao === "recorte") {
    const { fundo, figura } = await montarCamadasRecorte(carta, w, h);
    desenharFundoAmostrado(ctx, fundo, w, h);
    ctx.drawImage(figura, 0, 0);
  } else {
    desenharCapa(ctx, await carregarImagem(carta.url), w, h);
  }
  desenharSuperficie(ctx, carta, w, h);
  return texturaDoCanvas(canvas, 8);
}

/**
 * @typedef {{
 *   superficie: THREE.Texture,
 *   fundo?: THREE.Texture,
 *   figura?: THREE.Texture,
 * }} FaceCarta
 */

/**
 * Face pronta para `criarPecaCarta`: cartas-recorte vêm em camadas (parallax),
 * as demais em textura única.
 * @param {DadosFaceCarta} carta
 * @returns {Promise<FaceCarta>}
 */
export async function criarFaceCarta(carta) {
  if (carta.composicao !== "recorte") {
    return { superficie: await criarTexturaFaceFullArt(carta) };
  }
  const w = CARTA_LARGURA_PX;
  const h = CARTA_ALTURA_PX;
  const { fundo, figura } = await montarCamadasRecorte(carta, w, h);
  await garantirIconeComida();
  const superficie = criarCanvas(w, h);
  desenharSuperficie(superficie.ctx, carta, w, h);
  return {
    superficie: texturaDoCanvas(superficie.canvas, 8),
    fundo: texturaDoCanvas(fundo, 4),
    figura: texturaDoCanvas(figura, 8),
  };
}

/**
 * Verso do baralho savannah.
 * @param {string} [url]
 */
export async function criarTexturaVerso(url = FUNDO_BARALHO_SAVANNAH) {
  const w = CARTA_LARGURA_PX;
  const h = CARTA_ALTURA_PX;
  const { canvas, ctx } = criarCanvas(w, h);

  try {
    const img = await carregarImagem(url);
    desenharCapa(ctx, img, w, h);
  } catch {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#3a2a18");
    g.addColorStop(1, "#1a140c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // moldura sutil
  ctx.strokeStyle = "rgba(212, 175, 90, 0.45)";
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  return texturaDoCanvas(canvas, 4);
}
