import { CAMINHOS_TEX } from "./params.js";

/**
 * Textura com tamanho lógico (unidades Flash/viewBox) e bitmap bakeado em canvas.
 * SVG via &lt;img&gt; no drawImage re-rasteriza / fica minúsculo — bakeamos 1× no load.
 *
 * @typedef {Object} Textura
 * @property {HTMLCanvasElement} fonte
 * @property {number} largura
 * @property {number} altura
 * @property {number} bw
 * @property {number} bh
 */

/**
 * XML original + metadados pra re-bake (tingimento).
 * @typedef {Object} FonteSvg
 * @property {string} xml
 * @property {number} largura
 * @property {number} altura
 * @property {number} fator
 */

/**
 * @typedef {Object} BancoTexturas
 * @property {PacoteTexturas} pacote
 * @property {Record<string, FonteSvg>} fontesSvg
 */

/**
 * @typedef {Object} PacoteTexturas
 * @property {Textura} [torso]
 * @property {Textura} [torsoCentro]
 * @property {Textura} [torsoBaixo]
 * @property {Textura} [pussy]
 * @property {Textura} [pelvis]
 * @property {Textura} [pernaSupD]
 * @property {Textura} [pernaInfD]
 * @property {Textura} [peD]
 * @property {Textura} [pernaSupE]
 * @property {Textura} [pernaInfE]
 * @property {Textura} [peE]
 * @property {Textura} [bracoSupE]
 * @property {Textura} [bracoInfE]
 * @property {Textura} [maoE]
 * @property {Textura} [bracoSupD]
 * @property {Textura} [bracoInfD]
 * @property {Textura} [maoD]
 * @property {Textura} [pescoco]
 * @property {Textura} [cabeca]
 * @property {Textura} [boca]
 * @property {Textura} [nariz]
 * @property {Textura} [orelhaE]
 * @property {Textura} [orelhaD]
 * @property {Textura} [cabeloTras]
 * @property {Textura} [mechaTrasBang1]
 * @property {Textura} [mechaTrasBang2]
 * @property {Textura} [mechaTrasBang3]
 * @property {Textura} [mechaTrasCentral]
 * @property {Textura} [cabeloFrontal]
 * @property {Textura} [franjaD]
 * @property {Textura} [franjaE]
 * @property {Textura} [brancoOlhoE]
 * @property {Textura} [mascaraPupilaE]
 * @property {Textura} [irisOlhoE]
 * @property {Textura} [pupilaOlhoE]
 * @property {Textura} [reflexoOlhoE]
 * @property {Textura} [palpebraInfE]
 * @property {Textura} [palpebraSupE]
 * @property {Textura} [inicioPalpebraSupE]
 * @property {Textura} [sombrancelhaE]
 * @property {Textura} [seioE]
 * @property {Textura} [seioD]
 * @property {Textura} [mamilo]
 * @property {Textura} [umbigo]
 */

/** Peças pequenas (olho) — supersample moderado. */
const CHAVES_OLHO = new Set([
  "brancoOlhoE",
  "mascaraPupilaE",
  "irisOlhoE",
  "pupilaOlhoE",
  "reflexoOlhoE",
  "palpebraInfE",
  "palpebraSupE",
  "inicioPalpebraSupE",
  "sombrancelhaE",
]);

/**
 * @param {string} src
 * @returns {Promise<HTMLImageElement>}
 */
function carregarImagem(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar: ${src}`));
    img.src = src;
  });
}

/**
 * @param {number} w
 * @param {number} h
 * @param {boolean} ehOlho
 */
function fatorSuperamostra(w, h, ehOlho) {
  const maior = Math.max(w, h, 1);
  if (ehOlho) {
    return Math.min(8, Math.max(3, Math.ceil(256 / maior)));
  }
  const desejado = Math.ceil(512 / maior);
  return Math.min(2, Math.max(1, desejado));
}

/**
 * @param {string} xml
 * @param {number} fator
 */
function bumpTamanhoSvg(xml, fator) {
  if (fator <= 1) return xml;
  return xml.replace(/<svg\b([^>]*)>/i, (_tag, attrs) => {
    let a = attrs;
    const wM = /\bwidth="([\d.]+)(px)?"/i.exec(a);
    const hM = /\bheight="([\d.]+)(px)?"/i.exec(a);
    if (wM) {
      const nw = (parseFloat(wM[1]) * fator).toFixed(2);
      a = a.replace(wM[0], `width="${nw}"`);
    }
    if (hM) {
      const nh = (parseFloat(hM[1]) * fator).toFixed(2);
      a = a.replace(hM[0], `height="${nh}"`);
    }
    return `<svg${a}>`;
  });
}

/**
 * @param {HTMLImageElement} img
 * @returns {HTMLCanvasElement}
 */
function bakearEmCanvas(img) {
  const bw = Math.max(1, img.naturalWidth | 0);
  const bh = Math.max(1, img.naturalHeight | 0);
  const canvas = document.createElement("canvas");
  canvas.width = bw;
  canvas.height = bh;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("2D context indisponível pro bake de textura");
  ctx.drawImage(img, 0, 0);
  return canvas;
}

/**
 * Bake a partir de XML já mutado (tingimento).
 * @param {string} xml
 * @param {{ largura: number, altura: number, fator: number }} meta
 * @returns {Promise<Textura>}
 */
export async function bakearSvgXml(xml, meta) {
  const xmlHi = bumpTamanhoSvg(xml, meta.fator);
  const blob = new Blob([xmlHi], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const img = await carregarImagem(url);
    const fonte = bakearEmCanvas(img);
    return {
      fonte,
      largura: meta.largura,
      altura: meta.altura,
      bw: fonte.width,
      bh: fonte.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * @param {string} src
 * @param {string} [chave]
 * @returns {Promise<{ textura: Textura, fonteSvg: FonteSvg | null }>}
 */
async function carregarTexturaComFonte(src, chave) {
  const ehOlho = Boolean(chave && CHAVES_OLHO.has(chave));

  if (!src.toLowerCase().endsWith(".svg")) {
    const img = await carregarImagem(src);
    const fonte = bakearEmCanvas(img);
    return {
      textura: {
        fonte,
        largura: fonte.width,
        altura: fonte.height,
        bw: fonte.width,
        bh: fonte.height,
      },
      fonteSvg: null,
    };
  }

  const res = await fetch(src);
  if (!res.ok) throw new Error(`Falha ao carregar: ${src}`);
  const xml = await res.text();

  const vb =
    /viewBox="\s*([-\d.]+)\s+([-\d.]+)\s+([\d.]+)\s+([\d.]+)"/i.exec(xml);
  const wAttr = /\bwidth="([\d.]+)/i.exec(xml);
  const hAttr = /\bheight="([\d.]+)/i.exec(xml);
  const larguraLogica = vb
    ? parseFloat(vb[3])
    : wAttr
      ? parseFloat(wAttr[1])
      : 1;
  const alturaLogica = vb
    ? parseFloat(vb[4])
    : hAttr
      ? parseFloat(hAttr[1])
      : 1;

  const fator = fatorSuperamostra(larguraLogica, alturaLogica, ehOlho);
  const textura = await bakearSvgXml(xml, {
    largura: larguraLogica,
    altura: alturaLogica,
    fator,
  });
  return {
    textura,
    fonteSvg: {
      xml,
      largura: larguraLogica,
      altura: alturaLogica,
      fator,
    },
  };
}

/**
 * @param {Textura | HTMLImageElement | HTMLCanvasElement} tex
 * @returns {Textura}
 */
export function normalizarTextura(tex) {
  if (tex && typeof tex === "object" && "fonte" in tex && "largura" in tex) {
    return /** @type {Textura} */ (tex);
  }
  if (tex instanceof HTMLCanvasElement) {
    return {
      fonte: tex,
      largura: tex.width,
      altura: tex.height,
      bw: tex.width,
      bh: tex.height,
    };
  }
  const img = /** @type {HTMLImageElement} */ (tex);
  return {
    fonte: /** @type {HTMLCanvasElement} */ (/** @type {unknown} */ (img)),
    largura: img.naturalWidth,
    altura: img.naturalHeight,
    bw: img.naturalWidth,
    bh: img.naturalHeight,
  };
}

/**
 * @param {Textura} tex
 */
export function tamanhoTextura(tex) {
  return {
    w: tex.largura,
    h: tex.altura,
    bw: tex.bw,
    bh: tex.bh,
    fonte: tex.fonte,
  };
}

/**
 * @param {Readonly<Record<string, string>>} [caminhos]
 * @returns {Promise<BancoTexturas>}
 */
export async function carregarBancoTexturas(caminhos = CAMINHOS_TEX) {
  const chaves = Object.keys(caminhos);
  const carregadas = await Promise.all(
    chaves.map((chave) =>
      carregarTexturaComFonte(caminhos[chave], chave),
    ),
  );

  /** @type {PacoteTexturas} */
  const pacote = /** @type {PacoteTexturas} */ ({});
  /** @type {Record<string, FonteSvg>} */
  const fontesSvg = {};
  chaves.forEach((chave, i) => {
    pacote[chave] = carregadas[i].textura;
    if (carregadas[i].fonteSvg) {
      fontesSvg[chave] = carregadas[i].fonteSvg;
    }
  });
  return { pacote, fontesSvg };
}

/**
 * @param {Readonly<Record<string, string>>} [caminhos]
 * @returns {Promise<PacoteTexturas>}
 */
export async function carregarTexturas(caminhos = CAMINHOS_TEX) {
  const { pacote } = await carregarBancoTexturas(caminhos);
  return pacote;
}

/**
 * @param {Readonly<Record<string, string>>} [caminhos]
 * @returns {string[]}
 */
export function listarCaminhosTexturas(caminhos = CAMINHOS_TEX) {
  return Object.values(caminhos);
}
