/**
 * Cores canônicas da arte + math de recolor (SVG keyed / íris radial).
 * Hot path de render NÃO usa isto — só no bake on-change.
 */

/** Pele flat nos SVGs do corpo (girl-1). */
export const COR_PELE_BASE = "#FFCCCD";
/** Pele flat da girl-2 (ainda em authoring). */
export const COR_PELE_BASE_GIRL2 = "#FCCFB2";
/** Todas as bases de pele conhecidas no SVG. */
export const CORES_PELE_BASE = Object.freeze([
  COR_PELE_BASE,
  COR_PELE_BASE_GIRL2,
]);
/** Chroma do cabelo no FLA (placeholder). */
export const COR_CABELO_BASE = "#00FF00";
/** Mamilo (mais escuro que a pele base). */
export const COR_MAMILO_BASE = "#C28787";
/** Centro do gradiente radial da íris (referência de authoring). */
export const COR_IRIS_BASE = "#4A64F5";

/** Defaults de UI (cabelo real, não chroma). */
export const COR_PELE_PADRAO = COR_PELE_BASE;
export const COR_CABELO_PADRAO = "#2A1A12";
export const COR_OLHO_PADRAO = COR_IRIS_BASE;
export const COR_MAMILO_PADRAO = COR_MAMILO_BASE;

/** @type {readonly string[]} */
export const CHAVES_PELE = Object.freeze([
  "torso",
  "torsoCentro",
  "torsoBaixo",
  "pussy",
  "pelvis",
  "pescoco",
  "cabeca",
  "orelhaE",
  "orelhaD",
  "bracoSupE",
  "bracoInfE",
  "maoE",
  "bracoSupD",
  "bracoInfD",
  "maoD",
  "pernaSupD",
  "pernaInfD",
  "peD",
  "pernaSupE",
  "pernaInfE",
  "peE",
  "seioE",
  "seioD",
  "umbigo",
]);

/** @type {readonly string[]} */
export const CHAVES_CABELO = Object.freeze([
  "cabeloTras",
  "mechaTrasBang1",
  "mechaTrasBang2",
  "mechaTrasBang3",
  "mechaTrasCentral",
  "cabeloFrontal",
  "franjaD",
  "franjaE",
]);

/** @type {readonly string[]} */
export const CHAVES_IRIS = Object.freeze(["irisOlhoE"]);

/** @type {readonly string[]} */
export const CHAVES_MAMILO = Object.freeze(["mamilo"]);

/**
 * @param {string} hex
 * @param {string} fallback
 * @returns {string} #RRGGBB maiúsculo
 */
export function normalizarHex(hex, fallback) {
  if (typeof hex !== "string") return fallback;
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return fallback;
  return `#${m[1].toUpperCase()}`;
}

/**
 * @param {string} hex
 * @returns {{ r: number, g: number, b: number }}
 */
export function hexParaRgb(hex) {
  const n = normalizarHex(hex, "#000000").slice(1);
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

/**
 * @param {number} r
 * @param {number} g
 * @param {number} b
 */
export function rgbParaHex(r, g, b) {
  const c = (v) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${c(r)}${c(g)}${c(b)}`;
}

/**
 * @param {string} hex
 * @returns {{ h: number, s: number, l: number }} h em [0,360)
 */
export function hexParaHsl(hex) {
  let { r, g, b } = hexParaRgb(hex);
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return { h: h * 360, s, l };
}

/**
 * @param {number} h
 * @param {number} s
 * @param {number} l
 */
export function hslParaHex(h, s, l) {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(1, s));
  const ll = Math.max(0, Math.min(1, l));
  if (ss < 1e-6) {
    const v = ll * 255;
    return rgbParaHex(v, v, v);
  }
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;
  const hk = hh / 360;
  /** @param {number} t */
  const canal = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return rgbParaHex(
    canal(hk + 1 / 3) * 255,
    canal(hk) * 255,
    canal(hk - 1 / 3) * 255,
  );
}

/**
 * Mamilo: aplica a mesma razão relativa pele→mamilo da arte base.
 * @param {string} peleHex
 */
export function derivarCorMamilo(peleHex) {
  const base = hexParaRgb(COR_PELE_BASE);
  const mam = hexParaRgb(COR_MAMILO_BASE);
  const pele = hexParaRgb(peleHex);
  /** @param {number} c @param {number} b @param {number} m */
  const canal = (c, b, m) => {
    const razao = b > 1e-3 ? m / b : 1;
    return Math.max(0, Math.min(255, c * razao));
  };
  return rgbParaHex(
    canal(pele.r, base.r, mam.r),
    canal(pele.g, base.g, mam.g),
    canal(pele.b, base.b, mam.b),
  );
}

/**
 * 4 stops do radial da íris (último sempre preto — borda).
 * @param {string} hexBase
 * @returns {{ offset: string, cor: string }[]}
 */
export function gerarParadasIris(hexBase) {
  const base = normalizarHex(hexBase, COR_IRIS_BASE);
  const { h, s, l } = hexParaHsl(base);
  // Centro um pouco mais escuro/saturado (look do FLA), sem virar quase-preto
  const centro = hslParaHex(
    h,
    Math.min(1, s * 1.06),
    Math.max(0.18, Math.min(0.55, l * 0.72)),
  );
  // Azuis: puxa pro ciano na borda (como #00A6FF do FLA), não pro violeta
  const hOuter = h > 190 && h < 280 ? Math.max(185, h - 38) : h;
  const externa = hslParaHex(
    hOuter,
    Math.min(1, Math.max(0.55, s * 0.95)),
    Math.min(0.68, Math.max(l + 0.06, l * 1.1 + 0.05)),
  );
  return [
    { offset: "0", cor: centro },
    { offset: "0.556862745098039", cor: base },
    { offset: "0.784313725490196", cor: externa },
    { offset: "1", cor: "#000000" },
  ];
}

/**
 * @param {string} xml
 * @param {string} deHex
 * @param {string} paraHex
 */
export function substituirHexNoSvg(xml, deHex, paraHex) {
  const de = normalizarHex(deHex, deHex).slice(1);
  const para = normalizarHex(paraHex, paraHex);
  if (!de || de.length !== 6) return xml;
  const re = new RegExp(`#${de}`, "gi");
  return xml.replace(re, para);
}

/**
 * Reescreve stop-color do radial da íris (não multiplica bitmap).
 * @param {string} xml
 * @param {string} hexBase
 */
export function reescreverIrisSvg(xml, hexBase) {
  const paradas = gerarParadasIris(hexBase);
  let i = 0;
  return xml.replace(/stop-color="#[0-9A-Fa-f]{3,8}"/gi, (m) => {
    if (i >= paradas.length) return m;
    const cor = paradas[i++].cor;
    return `stop-color="${cor}"`;
  });
}

/**
 * @param {string} xml
 * @param {string} peleHex
 */
export function tingirSvgPele(xml, peleHex) {
  const pele = normalizarHex(peleHex, COR_PELE_PADRAO);
  let out = xml;
  for (const base of CORES_PELE_BASE) {
    out = substituirHexNoSvg(out, base, pele);
  }
  return out;
}

/**
 * @param {string} xml
 * @param {string} mamiloHex
 */
export function tingirSvgMamilo(xml, mamiloHex) {
  return substituirHexNoSvg(
    xml,
    COR_MAMILO_BASE,
    normalizarHex(mamiloHex, COR_MAMILO_PADRAO),
  );
}

/**
 * @param {string} xml
 * @param {string} cabeloHex
 */
export function tingirSvgCabelo(xml, cabeloHex) {
  const cabelo = normalizarHex(cabeloHex, COR_CABELO_PADRAO);
  return substituirHexNoSvg(xml, COR_CABELO_BASE, cabelo);
}
