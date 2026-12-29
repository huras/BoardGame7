/**
 * Hut layout + colliders for tribal villages inside explorable areas.
 * Shared between rendering and physics so doors/walls match visuals.
 */

/** Village/hut scale — doubled from original 1.4. */
export const ESCALA_VILA = 2.8;

/** Relative hut placements around the village entity foot point. */
export const LAYOUT_CASAS_VILA = Object.freeze([
  { x: -0.95, y: -0.2, s: 0.75 },
  { x: 0, y: -0.5, s: 0.9 },
  { x: 0.95, y: -0.22, s: 0.72 },
].map((casa) => ({
  x: casa.x * ESCALA_VILA,
  y: casa.y * ESCALA_VILA,
  s: casa.s * ESCALA_VILA,
})));

const ESPESSURA_PAREDE = 0.13;

/**
 * @param {number} colX
 * @param {number} colY
 * @param {number} colLarg
 * @param {number} colAlt
 */
function parede(colX, colY, colLarg, colAlt) {
  return {
    tipo: "parede-cabana",
    x: colX + colLarg / 2,
    y: colY + colAlt,
    colX,
    colY,
    colLarg,
    colAlt,
    largura: colLarg,
    altura: colAlt,
  };
}

/**
 * Overworld gate — walk into this zone to enter the interior map.
 * @param {number} vx
 * @param {number} vy
 */
export function gerarPortalVila(vx, vy) {
  return {
    cx: vx,
    cy: vy + ESCALA_VILA * 0.55,
    metadeX: ESCALA_VILA * 0.72,
    metadeY: ESCALA_VILA * 0.38,
  };
}

/**
 * Build one hut's geometry in cell-space.
 * Front faces south (+Y); door sits on the lower front wall.
 * @param {number} vx village anchor x
 * @param {number} vy village anchor y (foot)
 * @param {{ x: number, y: number, s: number }} layout
 */
export function geometriaCabana(vx, vy, layout) {
  const hx = vx + layout.x;
  const hy = vy + layout.y;
  const bw = 0.62 * layout.s;
  const bh = 0.42 * layout.s;
  const portaLarg = Math.max(bw * 0.52, 0.72);
  const portaMetade = portaLarg / 2;
  const portaTopo = hy - bh * 0.58;

  const interior = {
    cx: hx,
    cy: hy - bh * 0.38,
    r: Math.min(bw, bh) * 0.36,
  };

  const paredes = [
    parede(hx - bw / 2, hy - bh, bw, ESPESSURA_PAREDE),
    parede(hx - bw / 2, hy - bh, ESPESSURA_PAREDE, bh),
    parede(hx + bw / 2 - ESPESSURA_PAREDE, hy - bh, ESPESSURA_PAREDE, bh),
    parede(hx - bw / 2, portaTopo, bw / 2 - portaMetade, hy - portaTopo),
    parede(hx + portaMetade, portaTopo, bw / 2 - portaMetade, hy - portaTopo),
  ];

  return {
    hx,
    hy,
    bw,
    bh,
    portaLarg,
    portaMetade,
    portaTopo,
    interior,
    paredes,
  };
}

/**
 * @param {number} vx
 * @param {number} vy
 */
export function gerarCabanasVila(vx, vy) {
  return LAYOUT_CASAS_VILA.map((layout, idx) => ({
    id: `cabana-${idx}`,
    ...geometriaCabana(vx, vy, layout),
  }));
}

/**
 * Flatten wall colliders for the spatial hash.
 * @param {ReturnType<typeof gerarCabanasVila>} cabanas
 */
export function colisoresDasCabanas(cabanas) {
  const obs = [];
  for (const cabana of cabanas) {
    for (const paredeCol of cabana.paredes) {
      obs.push(paredeCol);
    }
  }
  return obs;
}

/**
 * @param {number} px
 * @param {number} py
 * @param {{ cx: number, cy: number, r: number }} interior
 */
export function pontoDentroInterior(px, py, interior) {
  const dx = px - interior.cx;
  const dy = py - interior.cy;
  return dx * dx + dy * dy < interior.r * interior.r;
}

/**
 * Door approach zone on the south/front face.
 * @param {number} px
 * @param {number} py
 * @param {ReturnType<typeof geometriaCabana>} cabana
 */
export function jogadorNaPortaCabana(px, py, cabana) {
  return (
    py >= cabana.portaTopo - 0.08 &&
    py <= cabana.hy + 0.35 &&
    Math.abs(px - cabana.hx) <= cabana.portaMetade + 0.12
  );
}
