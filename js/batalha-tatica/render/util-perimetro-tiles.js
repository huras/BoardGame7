/**
 * Arestas externas de um conjunto de tiles ("x,y").
 * Compartilhado entre overlay 3D e 2D.
 */

const VIZINHOS = [
  { dx: 0, dy: -1, lado: "n" },
  { dx: 1, dy: 0, lado: "l" },
  { dx: 0, dy: 1, lado: "s" },
  { dx: -1, dy: 0, lado: "o" },
];

/**
 * @param {Set<string> | Iterable<string> | null | undefined} tiles
 * @returns {{ x: number, y: number, lado: string }[]}
 */
export function listarArestasExternas(tiles) {
  if (!tiles) return [];
  const set = tiles instanceof Set ? tiles : new Set(tiles);
  if (!set.size) return [];
  /** @type {{ x: number, y: number, lado: string }[]} */
  const arestas = [];
  for (const chave of set) {
    const [xs, ys] = String(chave).split(",");
    const x = xs | 0;
    const y = ys | 0;
    for (const v of VIZINHOS) {
      if (set.has(`${x + v.dx},${y + v.dy}`)) continue;
      arestas.push({ x, y, lado: v.lado });
    }
  }
  return arestas;
}

/**
 * Assinatura estável o bastante para cache (ordem de inserção + tamanho).
 * @param {Set<string> | null | undefined} tiles
 * @param {string} [prefixo]
 */
export function assinaturaTiles(tiles, prefixo = "") {
  if (!tiles?.size) return `${prefixo}:0`;
  let h = (tiles.size * 2654435761) >>> 0;
  for (const chave of tiles) {
    const s = String(chave);
    for (let i = 0; i < s.length; i++) {
      h = (Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0);
    }
    h = (h + 0x9e3779b9) >>> 0;
  }
  return `${prefixo}:${tiles.size}:${h.toString(16)}`;
}

/**
 * União de dois sets de chaves.
 * @param {Set<string> | null | undefined} a
 * @param {Set<string> | null | undefined} b
 * @returns {Set<string>}
 */
export function unirTiles(a, b) {
  const out = new Set(a || []);
  if (b) for (const k of b) out.add(k);
  return out;
}

/**
 * tilesA sem tilesB.
 * @param {Set<string> | null | undefined} a
 * @param {Set<string> | null | undefined} b
 * @returns {Set<string>}
 */
export function subtrairTiles(a, b) {
  if (!a?.size) return new Set();
  if (!b?.size) return new Set(a);
  const out = new Set();
  for (const k of a) {
    if (!b.has(k)) out.add(k);
  }
  return out;
}

/**
 * Desenha o contorno externo no canvas 2D (stroke contínuo por aresta).
 * @param {CanvasRenderingContext2D} ctx
 * @param {Set<string> | null | undefined} tiles
 * @param {number} tc tamanho da célula
 * @param {number} offsetX
 * @param {number} offsetY
 * @param {string} cor stroke
 * @param {number} [espessura]
 */
export function desenharPerimetroTiles(
  ctx,
  tiles,
  tc,
  offsetX,
  offsetY,
  cor,
  espessura = 2.5,
) {
  const arestas = listarArestasExternas(tiles);
  if (!arestas.length) return;
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineWidth = espessura;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  ctx.beginPath();
  for (const a of arestas) {
    const x0 = offsetX + a.x * tc;
    const y0 = offsetY + a.y * tc;
    const x1 = x0 + tc;
    const y1 = y0 + tc;
    if (a.lado === "n") {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y0);
    } else if (a.lado === "s") {
      ctx.moveTo(x0, y1);
      ctx.lineTo(x1, y1);
    } else if (a.lado === "o") {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0, y1);
    } else {
      ctx.moveTo(x1, y0);
      ctx.lineTo(x1, y1);
    }
  }
  ctx.stroke();
  ctx.restore();
}
