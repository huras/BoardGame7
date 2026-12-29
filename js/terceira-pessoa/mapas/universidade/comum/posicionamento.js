/**
 * Posicionamento de um prédio no mundo: origem e giro em torno de Y (mesma convenção do three.js).
 * Sem dependências, para servir também aos testes e às plantas.
 */

/** Rumo (convenção do jogo: 0 olha para +Z) de quem olha na direção (dx, dz). */
export const rumoDe = (dx, dz) => Math.atan2(dx, dz);

/**
 * @param {[number, number, number] | {x:number,y:number,z:number}} [origem]
 * @param {number} [giro] radianos
 */
export function criarPosicionamento(origem = [0, 0, 0], giro = 0) {
  const [ox, oy, oz] = Array.isArray(origem) ? origem : [origem.x, origem.y, origem.z];
  const c = Math.cos(giro);
  const s = Math.sin(giro);

  /** Ponto local -> mundo. Aceita [x,y,z] ou {x,y,z}; escreve em `saida` quando dado. */
  function paraMundo(p, saida = { x: 0, y: 0, z: 0 }) {
    const x = p.x ?? p[0];
    const y = p.y ?? p[1];
    const z = p.z ?? p[2];
    saida.x = ox + x * c + z * s;
    saida.y = oy + y;
    saida.z = oz - x * s + z * c;
    return saida;
  }

  function paraLocal(p, saida = { x: 0, y: 0, z: 0 }) {
    const dx = (p.x ?? p[0]) - ox;
    const y = p.y ?? p[1];
    const dz = (p.z ?? p[2]) - oz;
    saida.x = dx * c - dz * s;
    saida.y = y - oy;
    saida.z = dx * s + dz * c;
    return saida;
  }

  function direcaoParaMundo(d, saida = { x: 0, y: 0, z: 0 }) {
    const x = d.x ?? d[0];
    const y = d.y ?? d[1];
    const z = d.z ?? d[2];
    saida.x = x * c + z * s;
    saida.y = y;
    saida.z = -x * s + z * c;
    return saida;
  }

  function direcaoParaLocal(d, saida = { x: 0, y: 0, z: 0 }) {
    const x = d.x ?? d[0];
    const y = d.y ?? d[1];
    const z = d.z ?? d[2];
    saida.x = x * c - z * s;
    saida.y = y;
    saida.z = x * s + z * c;
    return saida;
  }

  /** Cantos [x, z] no mundo de um retângulo local. */
  function contorno(x, z) {
    return [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]].map(([a, b]) => {
      const p = paraMundo([a, 0, b]);
      return [p.x, p.z];
    });
  }

  /** Caixa alinhada aos eixos do mundo que envolve a caixa local { min, max }. */
  function envolver({ min, max }) {
    const pts = contorno([min[0], max[0]], [min[2], max[2]]);
    const xs = pts.map((p) => p[0]);
    const zs = pts.map((p) => p[1]);
    return { min: [Math.min(...xs), oy + min[1], Math.min(...zs)], max: [Math.max(...xs), oy + max[1], Math.max(...zs)] };
  }

  return {
    origem: [ox, oy, oz],
    giro,
    alinhado: Math.abs(Math.sin(giro * 2)) < 1e-6,
    paraMundo,
    paraLocal,
    direcaoParaMundo,
    direcaoParaLocal,
    rumoParaMundo: (r) => r + giro,
    rumoParaLocal: (r) => r - giro,
    contorno,
    envolver,
  };
}
