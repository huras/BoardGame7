import { celulaEm } from "../dados/terreno.js";
import { chaveCelula } from "../utilitarios.js";

/** 8 vizinhos: ortogonais + diagonais. */
const VIZINHOS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * @param {object} mapa
 * @param {number} x
 * @param {number} y
 */
export function pontoAndavelNoMapa(mapa, x, y) {
  const cel = celulaEm(mapa, Math.round(x), Math.round(y));
  return Boolean(cel && !cel.bloqueia);
}

/**
 * @param {object} estado
 */
function setOcupadasInimigas(estado) {
  const ocupadas = new Set();
  for (const u of estado.unidades || []) {
    if (!u.viva || u.ocultaAteCena || u.estrutura) continue;
    if (u.id === "j1") continue;
    if (u.equipe === "inimigo") {
      ocupadas.add(chaveCelula(u.x, u.y));
    }
  }
  return ocupadas;
}

/**
 * @param {object} estado
 * @param {number} nx
 * @param {number} ny
 * @param {number} dx
 * @param {number} dy
 * @param {Set<string>} ocupadas
 */
function tilePassavel(estado, nx, ny, dx, dy, ocupadas) {
  const cel = celulaEm(estado.mapa, nx, ny);
  if (!cel || cel.bloqueia) return false;
  if (ocupadas.has(chaveCelula(nx, ny)) && !(nx === dx && ny === dy)) {
    return false;
  }
  return true;
}

/**
 * Linha contínua andável (amostragem densa; não corta canto de muro).
 * @param {object} estado
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {Set<string>} [ocupadas]
 */
export function linhaAndavel(estado, x0, y0, x1, y1, ocupadas = null) {
  if (!estado?.mapa) return false;
  const occ = ocupadas || setOcupadasInimigas(estado);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 1e-6) return pontoAndavelNoMapa(estado.mapa, x0, y0);
  const passos = Math.max(2, Math.ceil(dist / 0.12));
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const tx = Math.round(x);
    const ty = Math.round(y);
    if (!tilePassavel(estado, tx, ty, Math.round(x1), Math.round(y1), occ)) {
      return false;
    }
  }
  return true;
}

/**
 * Pathfind ilimitado (sem AP) em 8 direções.
 * @param {object} estado
 * @param {number} ox
 * @param {number} oy
 * @param {number} dx
 * @param {number} dy
 * @returns {null | {x:number,y:number}[]}
 */
export function caminhoLivreAte(estado, ox, oy, dx, dy) {
  if (!estado?.mapa) return null;
  if (ox === dx && oy === dy) return [{ x: ox, y: oy }];

  const destinoCel = celulaEm(estado.mapa, dx, dy);
  if (!destinoCel || destinoCel.bloqueia) return null;

  const ocupadas = setOcupadasInimigas(estado);
  if (ocupadas.has(chaveCelula(dx, dy))) return null;

  /** @type {Map<string, {x:number,y:number}|null>} */
  const veioDe = new Map();
  const fila = [{ x: ox, y: oy }];
  veioDe.set(chaveCelula(ox, oy), null);
  let i = 0;
  while (i < fila.length) {
    const atual = fila[i++];
    for (const [vx, vy] of VIZINHOS) {
      const nx = atual.x + vx;
      const ny = atual.y + vy;
      const chave = chaveCelula(nx, ny);
      if (veioDe.has(chave)) continue;
      if (!tilePassavel(estado, nx, ny, dx, dy, ocupadas)) continue;
      // Diagonal: não atravessar canto de muro.
      if (vx !== 0 && vy !== 0) {
        if (!tilePassavel(estado, atual.x + vx, atual.y, dx, dy, ocupadas)) {
          continue;
        }
        if (!tilePassavel(estado, atual.x, atual.y + vy, dx, dy, ocupadas)) {
          continue;
        }
      }
      veioDe.set(chave, { x: atual.x, y: atual.y });
      if (nx === dx && ny === dy) {
        return reconstruir(veioDe, dx, dy, ox, oy);
      }
      fila.push({ x: nx, y: ny });
    }
  }
  return null;
}

/**
 * @param {Map<string, {x:number,y:number}|null>} veioDe
 * @param {number} fx
 * @param {number} fy
 * @param {number} ox
 * @param {number} oy
 */
function reconstruir(veioDe, fx, fy, ox, oy) {
  /** @type {{x:number,y:number}[]} */
  const caminho = [];
  let x = fx;
  let y = fy;
  while (!(x === ox && y === oy)) {
    caminho.push({ x, y });
    const ant = veioDe.get(chaveCelula(x, y));
    if (!ant) break;
    x = ant.x;
    y = ant.y;
  }
  caminho.push({ x: ox, y: oy });
  caminho.reverse();
  return caminho;
}

/**
 * Remove ziguezagues: puxa a corda entre waypoints se a linha for andável.
 * @param {object} estado
 * @param {{ x: number, y: number }[]} pts
 */
export function puxarCordaCaminho(estado, pts) {
  if (!pts?.length) return [];
  if (pts.length <= 2) return pts.map((p) => ({ x: p.x, y: p.y }));
  const ocupadas = setOcupadasInimigas(estado);
  /** @type {{ x: number, y: number }[]} */
  const out = [{ x: pts[0].x, y: pts[0].y }];
  let i = 0;
  while (i < pts.length - 1) {
    let longe = i + 1;
    for (let j = pts.length - 1; j > i + 1; j--) {
      if (
        linhaAndavel(estado, pts[i].x, pts[i].y, pts[j].x, pts[j].y, ocupadas)
      ) {
        longe = j;
        break;
      }
    }
    out.push({ x: pts[longe].x, y: pts[longe].y });
    i = longe;
  }
  return out;
}

/**
 * Tile andável adjacente a (tx,ty) mais próximo de (ox,oy).
 * @param {object} estado
 * @param {number} ox
 * @param {number} oy
 * @param {number} tx
 * @param {number} ty
 */
export function tileAdjacenteMaisProximo(estado, ox, oy, tx, ty) {
  let melhor = null;
  let melhorDist = Infinity;
  for (const [vx, vy] of VIZINHOS) {
    const nx = tx + vx;
    const ny = ty + vy;
    const cel = celulaEm(estado.mapa, nx, ny);
    if (!cel || cel.bloqueia) continue;
    const caminho = caminhoLivreAte(estado, ox, oy, nx, ny);
    if (!caminho) continue;
    const d = caminho.length;
    if (d < melhorDist) {
      melhorDist = d;
      melhor = { x: nx, y: ny, caminho };
    }
  }
  const noAlvo = celulaEm(estado.mapa, tx, ty);
  if (noAlvo && !noAlvo.bloqueia) {
    const caminho = caminhoLivreAte(estado, ox, oy, tx, ty);
    if (caminho && caminho.length <= melhorDist) {
      return { x: tx, y: ty, caminho };
    }
  }
  return melhor;
}
