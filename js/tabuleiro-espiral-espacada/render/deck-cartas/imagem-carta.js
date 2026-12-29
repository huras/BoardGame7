/** @type {Map<string, Promise<HTMLImageElement>>} */
const cacheImagens = new Map();

/**
 * @param {string} url
 * @returns {Promise<HTMLImageElement>}
 */
export function carregarImagem(url) {
  if (!cacheImagens.has(url)) {
    cacheImagens.set(
      url,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => resolve(img);
        img.onerror = () => {
          cacheImagens.delete(url);
          reject(new Error(`Falha ao carregar ${url}`));
        };
        img.src = url;
      }),
    );
  }
  return cacheImagens.get(url);
}

/**
 * Desenha a arte cobrindo a área (object-fit: cover).
 * @param {CanvasRenderingContext2D} ctx
 * @param {CanvasImageSource & { width: number, height: number }} img
 * @param {number} w
 * @param {number} h
 * @param {number} [zoom] >1 aproxima a partir do centro
 */
export function desenharCapa(ctx, img, w, h, zoom = 1) {
  const escala = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * escala;
  const dh = img.height * escala;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/**
 * @param {number} w
 * @param {number} h
 */
export function criarCanvas(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível");
  return { canvas, ctx };
}
