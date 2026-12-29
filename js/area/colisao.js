/**
 * Collision utilities — AABB sweep + spatial hash.
 *
 * All units are cell-space (floating-point).
 */

/**
 * Test whether a circle overlaps an AABB.
 * @param {number} cx  circle center x
 * @param {number} cy  circle center y
 * @param {number} r   circle radius
 * @param {number} ax  AABB min x
 * @param {number} ay  AABB min y
 * @param {number} aw  AABB width
 * @param {number} ah  AABB height
 * @returns {boolean}
 */
export function circuloVsAabb(cx, cy, r, ax, ay, aw, ah) {
  const px = Math.max(ax, Math.min(cx, ax + aw));
  const py = Math.max(ay, Math.min(cy, ay + ah));
  const dx = cx - px;
  const dy = cy - py;
  return dx * dx + dy * dy < r * r;
}

/**
 * Resolve a circle-AABB collision and return the corrected {x, y}.
 * Call after detecting an overlap with `circuloVsAabb`.
 * @returns {{x: number, y: number}}
 */
/**
 * Keep a circle body inside a circular room boundary.
 * @returns {{ x: number, y: number }}
 */
export function manterDentroCirculo(jx, jy, jr, icx, icy, ir) {
  const dx = jx - icx;
  const dy = jy - icy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const limite = Math.max(0.05, ir - jr);
  if (dist > limite && dist > 0) {
    const s = limite / dist;
    return { x: icx + dx * s, y: icy + dy * s };
  }
  return { x: jx, y: jy };
}

export function resolverCirculoAabb(cx, cy, r, ax, ay, aw, ah) {
  const px = Math.max(ax, Math.min(cx, ax + aw));
  const py = Math.max(ay, Math.min(cy, ay + ah));
  const dx = cx - px;
  const dy = cy - py;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist === 0) {
    const centroAabbX = ax + aw / 2;
    const centroAabbY = ay + ah / 2;
    const ex = cx - centroAabbX;
    const ey = cy - centroAabbY;
    const en = Math.sqrt(ex * ex + ey * ey) || 1;
    return { x: cx + (ex / en) * (r + 0.01), y: cy + (ey / en) * (r + 0.01) };
  }

  const sobreposicao = r - dist;
  return {
    x: cx + (dx / dist) * sobreposicao,
    y: cy + (dy / dist) * sobreposicao,
  };
}

/**
 * Uniform spatial hash grid for fast obstacle neighbourhood queries.
 * Cell size should be at least obstacle max-radius so each object fits in ≤4 buckets.
 */
export class GradeEspacial {
  /**
   * @param {number} tamanhoCelula - hash bucket size in cell units
   */
  constructor(tamanhoCelula = 3) {
    this.tamanhoCelula = tamanhoCelula;
    /** @type {Map<string, any[]>} */
    this._baldes = new Map();
  }

  _chave(gx, gy) {
    return `${gx},${gy}`;
  }

  _balde(gx, gy) {
    const chave = this._chave(gx, gy);
    let b = this._baldes.get(chave);
    if (!b) {
      b = [];
      this._baldes.set(chave, b);
    }
    return b;
  }

  limpar() {
    this._baldes.clear();
  }

  /**
   * Insert an obstacle into the buckets it overlaps.
   * @param {{ x: number, y: number, largura: number, altura: number, [key: string]: any }} obstaculo
   */
  inserir(obstaculo) {
    const ts = this.tamanhoCelula;
    const ox = obstaculo.colX ?? obstaculo.x;
    const oy = obstaculo.colY ?? obstaculo.y;
    const ow = obstaculo.colLarg ?? obstaculo.largura ?? 0;
    const oh = obstaculo.colAlt ?? obstaculo.altura ?? 0;
    const minGx = Math.floor(ox / ts);
    const minGy = Math.floor(oy / ts);
    const maxGx = Math.floor((ox + ow) / ts);
    const maxGy = Math.floor((oy + oh) / ts);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gy = minGy; gy <= maxGy; gy++) {
        this._balde(gx, gy).push(obstaculo);
      }
    }
  }

  /**
   * Query all obstacles near a circle.
   * @param {number} cx  center x
   * @param {number} cy  center y
   * @param {number} r   radius
   * @returns {any[]}
   */
  consultar(cx, cy, r) {
    const ts = this.tamanhoCelula;
    const minGx = Math.floor((cx - r) / ts);
    const minGy = Math.floor((cy - r) / ts);
    const maxGx = Math.floor((cx + r) / ts);
    const maxGy = Math.floor((cy + r) / ts);
    const resultado = [];
    const vistos = new Set();
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gy = minGy; gy <= maxGy; gy++) {
        const b = this._baldes.get(this._chave(gx, gy));
        if (!b) continue;
        for (const item of b) {
          if (!vistos.has(item)) {
            vistos.add(item);
            resultado.push(item);
          }
        }
      }
    }
    return resultado;
  }
}
