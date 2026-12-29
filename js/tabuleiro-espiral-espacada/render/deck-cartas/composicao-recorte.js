/**
 * Carta-recorte: personagem com fundo transparente sobre a arte do tile.
 *
 * Gera camadas separadas para o parallax da face (ver material-paralaxe.js):
 *   fundo  — tile desfocado + gradação + contraluz (meia resolução: já é borrado)
 *   figura — sombra projetada + rim light + recorte tingido pelo ambiente
 * A superfície (vinheta, selos, caixa de texto) é desenhada por quem chama.
 *
 * O desfoque usa redução/ampliação em etapas — funciona sem `ctx.filter`.
 */

import { carregarImagem, criarCanvas, desenharCapa } from "./imagem-carta.js";

/**
 * Fração do fundo amostrada pelo shader; o resto é folga para o deslocamento
 * do parallax não revelar a borda da arte.
 */
export const ESCALA_UV_FUNDO = 0.88;

const COMPOSICAO = Object.freeze({
  /** Altura do recorte relativa à carta; pés ficam sob a caixa de texto. */
  alturaFigura: 0.94,
  resolucaoFundo: 0.5,
  reducaoDesfoque: 6,
  rimCor: "rgba(255, 214, 150, 0.85)",
  rimDeslocamento: 2,
  rimOpacidade: 0.55,
  sombraCor: "rgba(10, 6, 2, 0.6)",
  sombraDeslocamento: Object.freeze({ x: 16, y: 10 }),
  sombraReducao: 10,
  tintaAmbiente: 0.1,
  contraluz: "rgba(255, 220, 160, 0.42)",
});

/**
 * Desfoque barato e portátil: reduz em etapas (a ampliação fica com quem desenha).
 * @param {HTMLCanvasElement} fonte
 * @param {number} fator
 */
function desfocar(fonte, fator) {
  let atual = fonte;
  let w = fonte.width;
  let h = fonte.height;
  const alvoW = Math.max(1, Math.round(fonte.width / fator));
  while (w / 2 >= alvoW) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    const passo = criarCanvas(w, h);
    passo.ctx.imageSmoothingQuality = "high";
    passo.ctx.drawImage(atual, 0, 0, w, h);
    atual = passo.canvas;
  }
  return atual;
}

/**
 * Cor média da arte (tinge o recorte para casar a luz com o ambiente).
 * @param {HTMLCanvasElement} fonte
 */
function corMedia(fonte) {
  const { ctx } = criarCanvas(1, 1);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(desfocar(fonte, 64), 0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b };
}

/**
 * Silhueta do recorte preenchida com uma cor (mantém o alfa).
 * @param {HTMLCanvasElement} figura
 * @param {string} cor
 */
function silhueta(figura, cor) {
  const { canvas, ctx } = criarCanvas(figura.width, figura.height);
  ctx.drawImage(figura, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = cor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * @param {string | null | undefined} urlFundo
 * @param {number} w
 * @param {number} h
 */
async function carregarArteFundo(urlFundo, w, h) {
  const base = criarCanvas(w, h);
  if (urlFundo) {
    try {
      desenharCapa(base.ctx, await carregarImagem(urlFundo), w, h);
      return base.canvas;
    } catch {
      // cai no gradiente
    }
  }
  const g = base.ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#e9b66a");
  g.addColorStop(0.55, "#b9783a");
  g.addColorStop(1, "#4a2c14");
  base.ctx.fillStyle = g;
  base.ctx.fillRect(0, 0, w, h);
  return base.canvas;
}

/**
 * Fundo final (meia resolução): desfoque, gradação quente e contraluz.
 * @param {HTMLCanvasElement} arte
 * @param {number} w largura da carta
 * @param {number} h altura da carta
 * @param {{ x: number, y: number, raio: number }} luz em px da carta
 */
function montarFundo(arte, w, h, luz) {
  const k = COMPOSICAO.resolucaoFundo;
  const { canvas, ctx } = criarCanvas(w * k, h * k);
  const fw = canvas.width;
  const fh = canvas.height;

  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(desfocar(arte, COMPOSICAO.reducaoDesfoque), 0, 0, fw, fh);

  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(255, 196, 140, 0.35)";
  ctx.fillRect(0, 0, fw, fh);

  ctx.globalCompositeOperation = "source-over";
  const ceu = ctx.createLinearGradient(0, 0, 0, fh * 0.45);
  ceu.addColorStop(0, "rgba(255, 236, 200, 0.18)");
  ceu.addColorStop(1, "rgba(255, 236, 200, 0)");
  ctx.fillStyle = ceu;
  ctx.fillRect(0, 0, fw, fh);

  // o fundo é amostrado com zoom (ESCALA_UV_FUNDO): a luz é posicionada no
  // espaço amostrado para ficar atrás do tronco com a carta de frente
  const s = ESCALA_UV_FUNDO;
  const cx = (0.5 + (luz.x / w - 0.5) * s) * fw;
  const cy = (0.5 + (luz.y / h - 0.5) * s) * fh;
  const raio = (luz.raio / w) * s * fw;
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, raio);
  g.addColorStop(0, COMPOSICAO.contraluz);
  g.addColorStop(1, "rgba(255, 220, 160, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(cx - raio, cy - raio, raio * 2, raio * 2);
  ctx.globalCompositeOperation = "source-over";
  return canvas;
}

/**
 * Camada da figura (tamanho da carta, transparente fora do recorte).
 * @param {HTMLImageElement} imgFigura
 * @param {{ r: number, g: number, b: number }} ambiente
 * @param {number} w
 * @param {number} h
 */
function montarFigura(imgFigura, ambiente, w, h) {
  const fh = h * COMPOSICAO.alturaFigura;
  const fw = fh * (imgFigura.width / imgFigura.height);
  const fx = (w - fw) / 2;
  const fy = h - fh;

  const recorte = criarCanvas(w, h);
  recorte.ctx.imageSmoothingQuality = "high";
  recorte.ctx.drawImage(imgFigura, fx, fy, fw, fh);
  recorte.ctx.globalCompositeOperation = "source-atop";
  recorte.ctx.fillStyle = `rgba(${ambiente.r}, ${ambiente.g}, ${ambiente.b}, ${COMPOSICAO.tintaAmbiente})`;
  recorte.ctx.fillRect(0, 0, w, h);

  const camada = criarCanvas(w, h);
  const ctx = camada.ctx;
  ctx.imageSmoothingQuality = "high";

  const sombra = desfocar(
    silhueta(recorte.canvas, COMPOSICAO.sombraCor),
    COMPOSICAO.sombraReducao,
  );
  const { x: sx, y: sy } = COMPOSICAO.sombraDeslocamento;
  ctx.drawImage(sombra, sx, sy, w, h);

  const rim = silhueta(recorte.canvas, COMPOSICAO.rimCor);
  const d = COMPOSICAO.rimDeslocamento;
  ctx.globalAlpha = COMPOSICAO.rimOpacidade;
  ctx.drawImage(rim, -d, -d * 0.6);
  ctx.drawImage(rim, d, -d * 0.6);
  ctx.globalAlpha = 1;

  ctx.drawImage(recorte.canvas, 0, 0);
  return {
    canvas: camada.canvas,
    luz: { x: w / 2, y: fy + fh * 0.28, raio: fw * 0.95 },
  };
}

/**
 * @param {{ url: string, fundoUrl?: string | null }} carta
 * @param {number} w
 * @param {number} h
 * @returns {Promise<{ fundo: HTMLCanvasElement, figura: HTMLCanvasElement }>}
 */
export async function montarCamadasRecorte(carta, w, h) {
  const [imgFigura, arte] = await Promise.all([
    carregarImagem(carta.url),
    carregarArteFundo(carta.fundoUrl, w, h),
  ]);
  const figura = montarFigura(imgFigura, corMedia(arte), w, h);
  const fundo = montarFundo(arte, w, h, figura.luz);
  return { fundo, figura: figura.canvas };
}

/**
 * Desenha o fundo como o shader o enxerga com a carta de frente.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLCanvasElement} fundo
 * @param {number} w
 * @param {number} h
 */
export function desenharFundoAmostrado(ctx, fundo, w, h) {
  const dw = w / ESCALA_UV_FUNDO;
  const dh = h / ESCALA_UV_FUNDO;
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fundo, (w - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.restore();
}

/**
 * Vinheta e fusão inferior com a caixa de texto (camada de superfície).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} yCaixa topo da caixa de texto
 */
export function desenharVinhetaEFusao(ctx, w, h, yCaixa) {
  ctx.save();
  const vinheta = ctx.createRadialGradient(
    w / 2,
    h * 0.42,
    Math.min(w, h) * 0.35,
    w / 2,
    h * 0.42,
    Math.hypot(w, h) * 0.62,
  );
  vinheta.addColorStop(0, "rgba(0, 0, 0, 0)");
  vinheta.addColorStop(1, "rgba(0, 0, 0, 0.55)");
  ctx.fillStyle = vinheta;
  ctx.fillRect(0, 0, w, h);

  const fusao = ctx.createLinearGradient(0, yCaixa - 180, 0, yCaixa);
  fusao.addColorStop(0, "rgba(0, 0, 0, 0)");
  fusao.addColorStop(1, "rgba(0, 0, 0, 0.5)");
  ctx.fillStyle = fusao;
  ctx.fillRect(0, yCaixa - 180, w, 180);
  ctx.restore();
}
