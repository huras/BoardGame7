import { terrenoExteriorEm } from "../dados/mapa-exterior.js";
import { TERRENOS, celulaEm } from "../dados/terreno.js";

/** Hash determinístico 0..1 */
function hash01(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function misturarHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255;
  const ag = (pa >> 8) & 255;
  const ab = pa & 255;
  const br = (pb >> 16) & 255;
  const bg = (pb >> 8) & 255;
  const bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

function idEm(mapa, x, y) {
  return celulaEm(mapa, x, y)?.terrenoId || null;
}

/**
 * Assa o mapa estático num canvas offscreen (com margem visual procedural).
 * @param {object} mapa
 * @param {number} tc tamanho da célula
 * @param {{ margem?: number, seed?: number }} [opcoes]
 * @returns {HTMLCanvasElement | OffscreenCanvas}
 */
export function assarMapa(mapa, tc, opcoes = {}) {
  const pad = Math.max(0, Math.floor(opcoes.margem ?? 0));
  const seed = opcoes.seed ?? mapa.seed ?? 1;
  const colsTot = mapa.colunas + pad * 2;
  const linsTot = mapa.linhas + pad * 2;
  const w = colsTot * tc;
  const h = linsTot * tc;
  const canvas =
    typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(w, h)
      : Object.assign(document.createElement("canvas"), { width: w, height: h });
  if ("width" in canvas) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");

  // Fundo profundo
  ctx.fillStyle = "#0a1410";
  ctx.fillRect(0, 0, w, h);

  const idEmExt = (x, y) => {
    if (x >= 0 && y >= 0 && x < mapa.colunas && y < mapa.linhas) {
      return idEm(mapa, x, y);
    }
    return terrenoExteriorEm(mapa, x, y, seed);
  };

  // Anel exterior (fora do andável)
  if (pad > 0) {
    for (let y = -pad; y < mapa.linhas + pad; y++) {
      for (let x = -pad; x < mapa.colunas + pad; x++) {
        if (x >= 0 && y >= 0 && x < mapa.colunas && y < mapa.linhas) continue;
        pintarCelula(
          ctx,
          mapa,
          { x, y, terrenoId: terrenoExteriorEm(mapa, x, y, seed) },
          tc,
          pad,
          idEmExt,
        );
      }
    }
  }

  for (const cel of mapa.celulas) {
    pintarCelula(ctx, mapa, cel, tc, pad, idEmExt);
  }

  // Grade só na área jogável
  ctx.strokeStyle = "rgba(255,255,255,0.045)";
  ctx.lineWidth = 1;
  const ox = pad * tc;
  const oy = pad * tc;
  for (let x = 0; x <= mapa.colunas; x++) {
    ctx.beginPath();
    ctx.moveTo(ox + x * tc + 0.5, oy);
    ctx.lineTo(ox + x * tc + 0.5, oy + mapa.linhas * tc);
    ctx.stroke();
  }
  for (let y = 0; y <= mapa.linhas; y++) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + y * tc + 0.5);
    ctx.lineTo(ox + mapa.colunas * tc, oy + y * tc + 0.5);
    ctx.stroke();
  }

  // Vinheta leve
  const vg = ctx.createRadialGradient(
    w * 0.5,
    h * 0.45,
    Math.min(w, h) * 0.2,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.72,
  );
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(4,10,14,0.42)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  canvas.__margemVisual = pad;
  return canvas;
}

function pintarCelula(ctx, mapa, cel, tc, pad = 0, idEmFn = null) {
  const terreno = TERRENOS[cel.terrenoId] || TERRENOS.plano;
  const x = (cel.x + pad) * tc;
  const y = (cel.y + pad) * tc;
  const resolverId = idEmFn || ((ix, iy) => idEm(mapa, ix, iy));
  const paleta = terreno.paleta;
  const n = hash01(cel.x, cel.y, 1);
  const n2 = hash01(cel.x, cel.y, 2);

  const base = misturarHex(paleta[1], paleta[2], n * 0.7);
  const grad = ctx.createLinearGradient(x, y, x + tc, y + tc);
  grad.addColorStop(0, misturarHex(paleta[0], base, 0.35));
  grad.addColorStop(0.45, base);
  grad.addColorStop(1, misturarHex(base, paleta[3] || paleta[2], 0.4 + n2 * 0.3));
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, tc, tc);

  // Micro-variação (manchas)
  for (let i = 0; i < 5; i++) {
    const hx = hash01(cel.x, cel.y, 10 + i);
    const hy = hash01(cel.x, cel.y, 20 + i);
    const hr = 0.08 + hash01(cel.x, cel.y, 30 + i) * 0.18;
    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(255,255,255,${0.03 + hx * 0.04})`
        : `rgba(0,0,0,${0.05 + hy * 0.06})`;
    ctx.beginPath();
    ctx.ellipse(
      x + hx * tc,
      y + hy * tc,
      tc * hr,
      tc * hr * 0.7,
      hx * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Sombra de borda entre tipos diferentes
  const vizinhos = [
    [0, -1, "top"],
    [1, 0, "right"],
    [0, 1, "bottom"],
    [-1, 0, "left"],
  ];
  for (const [dx, dy, lado] of vizinhos) {
    const outro = resolverId(cel.x + dx, cel.y + dy);
    if (!outro || outro === cel.terrenoId) continue;
    const faixa = tc * 0.14;
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    if (lado === "top") ctx.fillRect(x, y, tc, faixa);
    if (lado === "bottom") ctx.fillRect(x, y + tc - faixa, tc, faixa);
    if (lado === "left") ctx.fillRect(x, y, faixa, tc);
    if (lado === "right") ctx.fillRect(x + tc - faixa, y, faixa, tc);
  }

  switch (cel.terrenoId) {
    case "plano":
      pintarGrama(ctx, x, y, tc, cel);
      break;
    case "floresta":
      pintarFloresta(ctx, x, y, tc, cel);
      break;
    case "colina":
      pintarColina(ctx, x, y, tc, cel);
      break;
    case "agua":
      pintarAguaBase(ctx, mapa, cel, x, y, tc);
      break;
    case "muro":
      pintarMuro(ctx, x, y, tc, cel);
      break;
    case "forte":
      pintarForte(ctx, x, y, tc, cel);
      break;
    case "fogueira":
      pintarFogueira(ctx, x, y, tc, cel);
      break;
    case "ruina":
      pintarRuina(ctx, x, y, tc, cel, false);
      break;
    case "ruinaBloqueia":
      pintarRuina(ctx, x, y, tc, cel, true);
      break;
    default:
      break;
  }
}

function pintarGrama(ctx, x, y, tc, cel) {
  const qtd = 4 + Math.floor(hash01(cel.x, cel.y, 40) * 4);
  for (let i = 0; i < qtd; i++) {
    const hx = hash01(cel.x, cel.y, 50 + i);
    const hy = hash01(cel.x, cel.y, 60 + i);
    const px = x + hx * tc;
    const py = y + 0.35 * tc + hy * 0.55 * tc;
    const alt = tc * (0.1 + hash01(cel.x, cel.y, 70 + i) * 0.12);
    ctx.strokeStyle = `rgba(${40 + hx * 40},${90 + hy * 60},${40},0.55)`;
    ctx.lineWidth = Math.max(1, tc * 0.03);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + (hx - 0.5) * tc * 0.08, py - alt * 0.6, px + (hx - 0.5) * tc * 0.05, py - alt);
    ctx.stroke();
  }
}

function pintarFloresta(ctx, x, y, tc, cel) {
  // Solo mais escuro
  ctx.fillStyle = "rgba(8, 24, 14, 0.35)";
  ctx.fillRect(x, y, tc, tc);

  const arvores = 2 + Math.floor(hash01(cel.x, cel.y, 80) * 2);
  for (let i = 0; i < arvores; i++) {
    const hx = 0.2 + hash01(cel.x, cel.y, 90 + i) * 0.6;
    const hy = 0.25 + hash01(cel.x, cel.y, 100 + i) * 0.45;
    const cx = x + hx * tc;
    const cy = y + hy * tc;
    const r = tc * (0.18 + hash01(cel.x, cel.y, 110 + i) * 0.14);

    // Tronco
    ctx.fillStyle = "#3a2a1a";
    ctx.fillRect(cx - tc * 0.03, cy, tc * 0.06, r * 0.7);

    // Copa em camadas
    const folhas = ["#163522", "#1f4a30", "#2a5e3c"];
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = folhas[c];
      ctx.beginPath();
      ctx.arc(
        cx + (c - 1) * r * 0.15,
        cy - r * 0.15 - c * r * 0.12,
        r * (1 - c * 0.18),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    // Highlight
    ctx.fillStyle = "rgba(120, 200, 130, 0.12)";
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.45, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function pintarColina(ctx, x, y, tc, cel) {
  const luz = ctx.createLinearGradient(x, y, x + tc * 0.7, y + tc);
  luz.addColorStop(0, "rgba(220, 210, 140, 0.22)");
  luz.addColorStop(0.5, "rgba(220, 210, 140, 0.05)");
  luz.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = luz;
  ctx.fillRect(x, y, tc, tc);

  // Pedras
  const pedras = 1 + Math.floor(hash01(cel.x, cel.y, 120) * 2);
  for (let i = 0; i < pedras; i++) {
    const hx = 0.2 + hash01(cel.x, cel.y, 130 + i) * 0.55;
    const hy = 0.35 + hash01(cel.x, cel.y, 140 + i) * 0.4;
    const rw = tc * (0.12 + hash01(cel.x, cel.y, 150 + i) * 0.12);
    const rh = rw * 0.65;
    ctx.fillStyle = misturarHex("#5a5a48", "#8a8a70", hash01(cel.x, cel.y, 160 + i));
    ctx.beginPath();
    ctx.ellipse(x + hx * tc, y + hy * tc, rw, rh, hx, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.ellipse(x + hx * tc - rw * 0.25, y + hy * tc - rh * 0.3, rw * 0.35, rh * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function pintarAguaBase(ctx, mapa, cel, x, y, tc) {
  const fundo = ctx.createLinearGradient(x, y, x, y + tc);
  fundo.addColorStop(0, "#1a5a78");
  fundo.addColorStop(0.55, "#124860");
  fundo.addColorStop(1, "#0c3048");
  ctx.fillStyle = fundo;
  ctx.fillRect(x, y, tc, tc);

  // Beira mais clara junto a terra
  const borda = tc * 0.18;
  const viz = [
    [0, -1, x, y, tc, borda],
    [0, 1, x, y + tc - borda, tc, borda],
    [-1, 0, x, y, borda, tc],
    [1, 0, x + tc - borda, y, borda, tc],
  ];
  for (const [dx, dy, bx, by, bw, bh] of viz) {
    const id = idEm(mapa, cel.x + dx, cel.y + dy);
    if (id && id !== "agua") {
      ctx.fillStyle = "rgba(120, 200, 220, 0.22)";
      ctx.fillRect(bx, by, bw, bh);
    }
  }

  // Reflexo estático
  ctx.strokeStyle = "rgba(180, 230, 255, 0.12)";
  ctx.lineWidth = Math.max(1, tc * 0.04);
  const n = hash01(cel.x, cel.y, 170);
  ctx.beginPath();
  ctx.moveTo(x + tc * 0.15, y + tc * (0.3 + n * 0.2));
  ctx.quadraticCurveTo(
    x + tc * 0.5,
    y + tc * (0.25 + n * 0.15),
    x + tc * 0.85,
    y + tc * (0.35 + n * 0.2),
  );
  ctx.stroke();
}

function pintarMuro(ctx, x, y, tc, cel) {
  ctx.fillStyle = "#3a3a42";
  ctx.fillRect(x, y, tc, tc);

  const linhas = 3;
  const cols = 2;
  const bh = tc / linhas;
  const bw = tc / cols;
  for (let ly = 0; ly < linhas; ly++) {
    const offset = (ly % 2) * (bw * 0.5);
    for (let lx = -1; lx <= cols; lx++) {
      const px = x + lx * bw + offset;
      const py = y + ly * bh;
      const shade = hash01(cel.x + lx, cel.y + ly, 180);
      ctx.fillStyle = misturarHex("#4a4a54", "#6a6a74", shade);
      ctx.fillRect(px + 1, py + 1, bw - 2, bh - 2);
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.strokeRect(px + 0.5, py + 0.5, bw - 1, bh - 1);
      // Specular
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(px + 2, py + 2, bw * 0.35, bh * 0.25);
    }
  }
}

function pintarRuina(ctx, x, y, tc, cel, _bloqueia) {
  pintarGrama(ctx, x, y, tc, cel);
  const n = hash01(cel.x, cel.y, 210);
  ctx.fillStyle = misturarHex("#4e4c46", "#6a6860", n);
  ctx.fillRect(x + tc * 0.12, y + tc * 0.55, tc * 0.76, tc * 0.28);
  ctx.fillStyle = misturarHex("#3a3834", "#5a5852", hash01(cel.x, cel.y, 211));
  const colX = x + tc * (0.2 + n * 0.45);
  ctx.fillRect(colX, y + tc * 0.18, tc * 0.14, tc * 0.48);
  ctx.fillStyle = "rgba(50, 80, 45, 0.35)";
  ctx.fillRect(x + tc * 0.55, y + tc * 0.62, tc * 0.22, tc * 0.12);
}

function pintarFogueira(ctx, x, y, tc, cel) {
  ctx.fillStyle = misturarHex("#3a2a1c", "#5a3a28", hash01(cel.x, cel.y, 180));
  ctx.beginPath();
  ctx.arc(x + tc * 0.5, y + tc * 0.55, tc * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = misturarHex("#e07020", "#ffc040", hash01(cel.x, cel.y, 181));
  ctx.beginPath();
  ctx.moveTo(x + tc * 0.5, y + tc * 0.22);
  ctx.lineTo(x + tc * 0.38, y + tc * 0.55);
  ctx.lineTo(x + tc * 0.62, y + tc * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 220, 120, 0.7)";
  ctx.beginPath();
  ctx.arc(x + tc * 0.5, y + tc * 0.48, tc * 0.08, 0, Math.PI * 2);
  ctx.fill();
}

function pintarForte(ctx, x, y, tc, cel) {
  // Plataforma de madeira/pedra
  const base = ctx.createLinearGradient(x, y, x, y + tc);
  base.addColorStop(0, "#8a5a3a");
  base.addColorStop(1, "#5a3a24");
  ctx.fillStyle = base;
  ctx.fillRect(x + tc * 0.06, y + tc * 0.06, tc * 0.88, tc * 0.88);

  ctx.strokeStyle = "rgba(30, 18, 10, 0.55)";
  ctx.lineWidth = Math.max(1, tc * 0.04);
  for (let i = 1; i < 4; i++) {
    const yy = y + tc * 0.06 + (tc * 0.88 * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x + tc * 0.08, yy);
    ctx.lineTo(x + tc * 0.92, yy);
    ctx.stroke();
  }

  // Cantos reforçados
  ctx.fillStyle = "#3a3a42";
  const c = tc * 0.12;
  ctx.fillRect(x + tc * 0.04, y + tc * 0.04, c, c);
  ctx.fillRect(x + tc * 0.84, y + tc * 0.04, c, c);
  ctx.fillRect(x + tc * 0.04, y + tc * 0.84, c, c);
  ctx.fillRect(x + tc * 0.84, y + tc * 0.84, c, c);

  // Banner
  const bx = x + tc * (0.35 + hash01(cel.x, cel.y, 190) * 0.15);
  ctx.fillStyle = "#2a1a12";
  ctx.fillRect(bx, y + tc * 0.12, tc * 0.05, tc * 0.45);
  ctx.fillStyle = misturarHex("#8a3030", "#c05040", hash01(cel.x, cel.y, 200));
  ctx.beginPath();
  ctx.moveTo(bx + tc * 0.05, y + tc * 0.14);
  ctx.lineTo(bx + tc * 0.28, y + tc * 0.22);
  ctx.lineTo(bx + tc * 0.05, y + tc * 0.3);
  ctx.fill();
}

/**
 * Shimmer de uma célula de água.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} tc
 * @param {number} offsetX
 * @param {number} offsetY
 * @param {number} t
 */
function pintarShimmerAgua(ctx, cx, cy, tc, offsetX, offsetY, t) {
  const x = offsetX + cx * tc;
  const y = offsetY + cy * tc;
  const fase = hash01(cx, cy, 210) * Math.PI * 2;

  ctx.strokeStyle = `rgba(170, 230, 255, ${0.1 + 0.1 * Math.sin(t * 1.6 + fase)})`;
  ctx.lineWidth = Math.max(1, tc * 0.035);
  ctx.beginPath();
  const y0 = y + tc * (0.4 + 0.08 * Math.sin(t + fase));
  ctx.moveTo(x + tc * 0.1, y0);
  ctx.quadraticCurveTo(
    x + tc * 0.5,
    y0 - tc * 0.08 * Math.sin(t * 1.3 + fase),
    x + tc * 0.9,
    y0 + tc * 0.04 * Math.cos(t * 1.1 + fase),
  );
  ctx.stroke();

  ctx.fillStyle = `rgba(220, 250, 255, ${0.04 + 0.05 * Math.sin(t * 2 + fase + 1)})`;
  ctx.beginPath();
  ctx.ellipse(
    x + tc * (0.3 + 0.4 * hash01(cx, cy, 220)),
    y + tc * (0.55 + 0.1 * Math.sin(t * 0.8 + fase)),
    tc * 0.12,
    tc * 0.05,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
}

/**
 * Camada animada só de água (leve) — inclui água estendida no hinterland.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} mapa
 * @param {number} tc
 * @param {number} offsetX
 * @param {number} offsetY
 * @param {number} tempoMs
 * @param {{ margem?: number, seed?: number }} [opcoes]
 */
export function desenharAguaAnimada(
  ctx,
  mapa,
  tc,
  offsetX,
  offsetY,
  tempoMs,
  opcoes = {},
) {
  const t = tempoMs * 0.001;
  const pad = Math.max(0, Math.floor(opcoes.margem ?? 0));
  const seed = opcoes.seed ?? mapa.seed ?? 1;

  for (const cel of mapa.celulas) {
    if (cel.terrenoId !== "agua") continue;
    pintarShimmerAgua(ctx, cel.x, cel.y, tc, offsetX, offsetY, t);
  }

  if (pad <= 0) return;
  for (let y = -pad; y < mapa.linhas + pad; y++) {
    for (let x = -pad; x < mapa.colunas + pad; x++) {
      if (x >= 0 && y >= 0 && x < mapa.colunas && y < mapa.linhas) continue;
      if (terrenoExteriorEm(mapa, x, y, seed) !== "agua") continue;
      pintarShimmerAgua(ctx, x, y, tc, offsetX, offsetY, t);
    }
  }
}

/**
 * Parseia "r,g,b,a" de um rgba(...) ou devolve null.
 * @param {string} cor
 * @returns {null | { r: number, g: number, b: number, a: number }}
 */
function parseRgba(cor) {
  const m = String(cor)
    .trim()
    .match(
      /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i,
    );
  if (!m) return null;
  return {
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
    a: m[4] == null ? 1 : Number(m[4]),
  };
}

function rgbaComAlpha(base, alpha) {
  const p = parseRgba(base);
  if (!p) return base;
  return `rgba(${p.r}, ${p.g}, ${p.b}, ${Math.max(0, Math.min(1, alpha))})`;
}

/**
 * Highlights de movimento/ataque com borda suave.
 * @param {string} cor fill rgba
 * @param {string} [corBorda] stroke rgba
 * @param {{ pesos?: Map<string, number>, hachura?: boolean, alphaBase?: number, alphaPorPeso?: number }} [opcoes]
 */
export function desenharHighlightTiles(
  ctx,
  tiles,
  cor,
  tc,
  offsetX,
  offsetY,
  corBorda,
  opcoes = {},
) {
  if (!tiles?.size) return;
  const {
    pesos = null,
    hachura = false,
    alphaBase = null,
    alphaPorPeso = 0.07,
  } = opcoes;
  const parseado = parseRgba(cor);
  const baseA = alphaBase != null ? alphaBase : parseado?.a ?? 0.25;

  for (const chave of tiles) {
    const [cx, cy] = chave.split(",").map(Number);
    const x = offsetX + cx * tc;
    const y = offsetY + cy * tc;
    const pad = Math.max(1, tc * 0.06);
    const peso = pesos?.get(chave) || 1;
    const alpha = Math.min(0.55, baseA + (peso - 1) * alphaPorPeso);
    ctx.fillStyle = parseado
      ? `rgba(${parseado.r}, ${parseado.g}, ${parseado.b}, ${alpha})`
      : cor;
    roundRect(ctx, x + pad, y + pad, tc - pad * 2, tc - pad * 2, tc * 0.12);
    ctx.fill();

    if (hachura) {
      ctx.save();
      roundRect(ctx, x + pad, y + pad, tc - pad * 2, tc - pad * 2, tc * 0.12);
      ctx.clip();
      ctx.strokeStyle = rgbaComAlpha(
        corBorda || cor,
        Math.min(0.55, 0.18 + peso * 0.08),
      );
      ctx.lineWidth = Math.max(1, tc * 0.03);
      const passo = Math.max(4, tc * 0.22);
      for (let d = -tc; d < tc * 2; d += passo) {
        ctx.beginPath();
        ctx.moveTo(x + d, y);
        ctx.lineTo(x + d + tc, y + tc);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.strokeStyle = corBorda || cor;
    ctx.lineWidth = Math.max(1.5, tc * 0.04);
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
