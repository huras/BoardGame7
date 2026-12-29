/**
 * Planta da Vila da Selva, sem Three.js. A entrada fica em +Z e o vale se abre para −Z, até a
 * cachoeira ao fundo.
 */
import { criarRuido, limitar, misturar, suave } from "../../../menus/comum/ruido.js";
import { criarPlantaCabana, limitesDaCabana, paraLocal, paraMundo } from "../cabanas/planta-cabana.js";

const ruido = criarRuido(7301);
const ruidoB = criarRuido(2207);

export const NORTE = Math.PI;

/** Área caminhável, cercada por colisores invisíveis. */
export const AREA = { x: [-34, 34], z: [-60, 34] };

export function foraDaArea(x, z) {
  const fx = Math.max(AREA.x[0] - x, x - AREA.x[1], 0);
  const fz = Math.max(AREA.z[0] - z, z - AREA.z[1], 0);
  return Math.hypot(fx, fz);
}

export function distanciaSegmento(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = dx * dx + dz * dz || 1;
  const t = limitar(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

export function distanciaLinha(x, z, linha) {
  let d = Infinity;
  for (let i = 0; i < linha.length - 1; i += 1) d = Math.min(d, distanciaSegmento(x, z, linha[i], linha[i + 1]));
  return d;
}

/* ---------- água ---------- */

/** Cachoeira de duas quedas, no paredão do fundo. */
export const CACHOEIRA = {
  x: 22,
  z: -175,
  topo: 46,
  base: 6,
  quedas: [{ x: -5, largura: 7 }, { x: 5.5, largura: 4.5 }],
};

export const RIACHO = {
  largura: 2.2,
  /** Da bacia da cachoeira até a saída a leste. */
  pontos: [[22, -166], [18, -140], [22, -112], [15, -88], [10, -70], [3, -57], [-5, -51], [-9, -48.5], [-4, -46], [8, -46.5], [20, -49], [32, -50.5], [48, -53], [72, -50]],
};

/** Bacia no pé da cachoeira. */
export const BACIA = { x: CACHOEIRA.x, z: CACHOEIRA.z + 9, rx: 15, rz: 8 };

export function distanciaBacia(x, z) {
  return (Math.hypot((x - BACIA.x) / BACIA.rx, (z - BACIA.z) / BACIA.rz) - 1) * BACIA.rz;
}

export function distanciaRiacho(x, z) {
  return distanciaLinha(x, z, RIACHO.pontos);
}

/** Nível da água ao longo do riacho. */
export function nivelAgua(z) {
  return -0.95 + suave(-62, BACIA.z + 6, z) * (CACHOEIRA.base + 0.95);
}

/* ---------- cabanas ---------- */

/* [id, porte, x, z, giro, mobiliário] */
const LUGARES = [
  ["oeste-frente", "grande", -7.8, 4.5, 0.55, 0],
  ["leste-frente", "grande", 9, 3.5, -0.7, 1],
  ["oeste", "media", -18.5, -5, 0.5, 2],
  ["centro", "media", 4.5, -12.5, -0.1, 0],
  ["noroeste", "media", -8.5, -18, 0.25, 1],
  ["leste", "media", 21.5, -9, -0.55, 2],
  ["nordeste", "media", 19, -26, -0.35, 1],
  ["fundos-oeste", "pequena", -20, -28, 0.5, 0],
  ["fundos", "pequena", -4, -34, 0.15, 2],
  ["fundos-leste", "pequena", 8, -35.5, -0.25, 0],
];

/* ---------- trilhas ---------- */

const ESPINHA = [[0.5, 36], [0, 24], [0.2, 12], [0.5, 2], [-2, -4], [-2, -12], [-1.5, -22], [2, -26], [2, -41]];
const LESTE = [[-2, -4], [5, -4.5], [11.5, -6], [12.5, -11], [12, -20], [12.5, -28]];
const OESTE = [[-2, -4], [-9, -6], [-12, -9], [-15, -15], [-14, -21]];
const TRILHAS_PRINCIPAIS = [ESPINHA, LESTE, OESTE];

/* ---------- relevo ---------- */

function relevoBase(x, z) {
  let y = ruido(x * 0.045, z * 0.045) * 0.8 + ruidoB(x * 0.18, z * 0.18) * 0.16;
  /* O vale desce devagar da entrada para o riacho. */
  y += suave(-30, 30, z) * 1.1;
  /* Umas ondulações suaves nas bordas. */
  y += suave(24, 38, Math.abs(x)) * 0.9 * (1 - suave(-36, -48, z));
  return y;
}

export const CABANAS = LUGARES.map(([id, porte, x, z, giro, mobiliar], i) => {
  const planta = criarPlantaCabana({ id, porte, semente: 9100 + i * 97, mobiliar });
  const limites = limitesDaCabana(planta);
  const c = { id, planta, x, z, giro, y: relevoBase(x, z), limites };
  const e = planta.escada;
  c.pe = paraMundo(c, e.x, e.z1 + 0.9);
  c.porta = paraMundo(c, planta.porta.x, planta.casa.z);
  c.lampiao = paraMundo(c, planta.lampiao.x, planta.lampiao.z);
  return c;
});

export const TRILHAS = [
  ...TRILHAS_PRINCIPAIS,
  ...CABANAS.map((c) => {
    const [px, pz] = c.pe;
    let melhor = null;
    let dist = Infinity;
    for (const t of TRILHAS_PRINCIPAIS) {
      for (let i = 0; i < t.length - 1; i += 1) {
        const a = t[i];
        const b = t[i + 1];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const k = limitar(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
        const q = [a[0] + dx * k, a[1] + dz * k];
        const d = Math.hypot(q[0] - px, q[1] - pz);
        if (d < dist) {
          dist = d;
          melhor = q;
        }
      }
    }
    const frente = paraMundo(c, c.planta.escada.x, c.planta.escada.z1 + 2.2);
    return [paraMundo(c, c.planta.escada.x, c.planta.escada.z1), c.pe, frente, melhor];
  }),
];

export function distanciaDasTrilhas(x, z) {
  let d = Infinity;
  for (const t of TRILHAS) d = Math.min(d, distanciaLinha(x, z, t));
  return d;
}

export function pesoTrilha(x, z) {
  const d = distanciaDasTrilhas(x, z) + ruidoB(x * 0.3, z * 0.3) * 0.7;
  return 1 - suave(0.8, 2.2, d);
}

const local = [0, 0];

/** Distância ao retângulo de uma cabana (0 dentro dele). */
export function distanciaDaCabana(c, x, z) {
  paraLocal(c, x, z, local);
  const l = c.limites;
  const fx = Math.max(l.x0 - local[0], local[0] - l.x1, 0);
  const fz = Math.max(l.z0 - local[1], local[1] - l.z1, 0);
  return Math.hypot(fx, fz);
}

export function distanciaDasCabanas(x, z) {
  let d = Infinity;
  for (const c of CABANAS) {
    if (Math.abs(c.x - x) > 20 || Math.abs(c.z - z) > 20) continue;
    d = Math.min(d, distanciaDaCabana(c, x, z));
  }
  return d;
}

export function alturaTerreno(x, z) {
  let y = relevoBase(x, z);
  const fora = foraDaArea(x, z);
  if (fora > 0) {
    /* Corredor livre na direção da cachoeira. */
    const corredor = z < AREA.z[0] ? 1 - suave(12, 34, Math.abs(x - misturar(8, CACHOEIRA.x, suave(-60, -160, z)))) : 0;
    const subida = suave(0, 12, fora) * 3.5 + suave(10, 70, fora) * 14 * (0.65 + 0.35 * ruido(x * 0.02, z * 0.02));
    const piso = nivelAgua(z) + 0.7 + ruidoB(x * 0.1, z * 0.1) * 0.3;
    y = misturar(y + subida, misturar(y, piso, suave(-60, -75, z)), corredor);
  }
  const pe = y;
  /* Platôs sob as cabanas e no pé das escadas. */
  let soma = 0;
  let peso = 0;
  let maximo = 0;
  for (const c of CABANAS) {
    if (Math.abs(c.x - x) > 16 || Math.abs(c.z - z) > 16) continue;
    paraLocal(c, x, z, local);
    const p = c.planta.plataforma;
    const e = c.planta.escada;
    const fx = Math.max(Math.abs(local[0]) - p.x, 0);
    const fz = Math.max(p.z0 - local[1], local[1] - (e.z1 + 1.2), 0);
    const w = 1 - suave(0.3, 3.2, Math.hypot(fx, fz));
    if (w <= 0) continue;
    const q = w * w;
    soma += c.y * q;
    peso += q;
    maximo = Math.max(maximo, w);
  }
  if (peso > 0) y = misturar(pe, soma / peso, maximo);
  /* Leito do riacho. */
  const d = distanciaRiacho(x, z);
  if (d < RIACHO.largura + 5) {
    const nivel = nivelAgua(z);
    const margem = suave(RIACHO.largura * 0.55, RIACHO.largura + 4.5, d);
    const leito = nivel - 0.32 * (1 - suave(0, RIACHO.largura, d)) + 0.08 * suave(RIACHO.largura * 0.7, RIACHO.largura + 0.6, d);
    y = misturar(leito, y, margem);
  }
  if (z < BACIA.z + BACIA.rz + 6) {
    const db = distanciaBacia(x, z);
    if (db < 5) y = misturar(nivelAgua(BACIA.z) - 0.8, y, suave(-1, 5, db));
  }
  return y;
}

/** Umidade da margem do riacho. */
export function umidadeEm(x, z) {
  return 1 - suave(RIACHO.largura, RIACHO.largura + 1.8, distanciaRiacho(x, z) + ruido(x * 0.6, z * 0.6) * 0.4);
}

/** Pesos do chão: terra batida, capim e folhiço. */
export function soloEm(x, z, saida = [0, 0, 0]) {
  const trilha = pesoTrilha(x, z);
  const cabana = 1 - suave(0, 1.8, distanciaDasCabanas(x, z) + ruidoB(x * 0.4, z * 0.4) * 0.6);
  const mancha = ruido(x * 0.16 + 4, z * 0.16) * 0.5 + 0.5 + ruidoB(x * 0.5, z * 0.5) * 0.12;
  const clareira = 1 - suave(10, 26, Math.hypot(x, (z + 8) * 0.7));
  const terra = limitar(Math.max(trilha * 0.95, cabana * 0.85, suave(0.55, 0.72, mancha) * (0.3 + clareira * 0.5)), 0, 1);
  const folhico = limitar(suave(14, 30, Math.abs(x)) * 0.7 + suave(24, 34, z) * 0.5 + (ruidoB(x * 0.12, z * 0.12) + 1) * 0.12, 0, 1) * (1 - terra);
  saida[0] = terra;
  saida[2] = folhico;
  saida[1] = limitar(1 - terra - folhico, 0, 1);
  return saida;
}

/* ---------- marcos da paisagem ---------- */

export const ARVORE_MESTRA = { x: -10.5, z: 14.5, altura: 20 };
export const TRONCO_DIREITO = { x: 8.8, z: 15.5, altura: 17 };

/** Pedras grandes na entrada. */
export const PEDRAS = [
  { x: -5.6, z: 19, raio: 1.5, escala: [1.1, 1.25, 0.85], giro: 0.4, semente: 3 },
  { x: 7.5, z: 22.5, raio: 1.4, escala: [1.2, 0.9, 0.9], giro: 1.2, semente: 7 },
  { x: -5.5, z: 28.5, raio: 1.1, escala: [1.2, 0.7, 1], giro: 2, semente: 11 },
  { x: 6.5, z: 29, raio: 1.0, escala: [1, 0.8, 1.1], giro: 0.8, semente: 13 },
  { x: -25, z: 10, raio: 2.0, escala: [1.1, 1, 1], giro: 1, semente: 17 },
  { x: 26, z: 11, raio: 2.2, escala: [1, 1.1, 1], giro: 2.5, semente: 19 },
  { x: -9, z: -49, raio: 1.3, escala: [1.3, 0.7, 1], giro: 0.2, semente: 23 },
  { x: 11, z: -45, raio: 1.1, escala: [1.2, 0.6, 1], giro: 1.7, semente: 29 },
];

/** Afloramento rochoso à esquerda. */
export const AFLORAMENTO = { x: -30, z: -16, raio: 5, altura: 20 };

/* ---------- jogador ---------- */

export const noChao = (x, z, dy = 0) => [x, alturaTerreno(x, z) + dy, z];

export const PONTO_INICIAL = noChao(0, 24.5);
export const RUMO_INICIAL = NORTE;
export const ALTURA_QUEDA = -20;

/** Cabana cujo cômodo contém o ponto. */
export function cabanaEm(p, folga = 0) {
  for (const c of CABANAS) {
    if (Math.abs(c.x - p.x) > 8 || Math.abs(c.z - p.z) > 8) continue;
    paraLocal(c, p.x, p.z, local);
    const { casa, pisoY, topoParede } = c.planta;
    const y = p.y - c.y;
    if (Math.abs(local[0]) < casa.x - folga && Math.abs(local[1]) < casa.z - folga && y > pisoY - 0.3 && y < topoParede) return c;
  }
  return null;
}

/** Cabana sob cujos pés está o jogador, no deque ou na escada. */
export function dequeEm(p) {
  for (const c of CABANAS) {
    if (Math.abs(c.x - p.x) > 9 || Math.abs(c.z - p.z) > 9) continue;
    paraLocal(c, p.x, p.z, local);
    const { plataforma: pl, escada: e, pisoY } = c.planta;
    const y = p.y - c.y;
    if (y < 0.1 || y > pisoY + 0.25) continue;
    if (Math.abs(local[0]) <= pl.x && local[1] >= pl.z0 && local[1] <= pl.z1) return c;
    if (Math.abs(local[0] - e.x) <= e.largura / 2 && local[1] >= e.z0 && local[1] <= e.z1) return c;
  }
  return null;
}

/** Só deixa subir beiradas do deque; grades, beirais e móveis ficam de fora. */
export function permiteBordaNaVila(labio) {
  for (const c of CABANAS) {
    if (distanciaDaCabana(c, labio.x, labio.z) > 0.6) continue;
    const y = labio.y - c.y;
    const { pisoY, plataforma: pl, casa } = c.planta;
    paraLocal(c, labio.x, labio.z, local);
    if (Math.abs(local[0]) < casa.x && Math.abs(local[1]) < casa.z) return false;
    if (Math.abs(y - pisoY) < 0.12 && local[1] < pl.z0 + 0.5) return true;
    return false;
  }
  return true;
}

/* ---------- áreas ---------- */

export const AREAS = [
  { id: "entrada", nome: "Entrada da Vila", x: AREA.x, z: [12, AREA.z[1]] },
  { id: "centro", nome: "Centro da Vila", x: AREA.x, z: [-41, 12] },
  { id: "riacho", nome: "Riacho da Cachoeira", x: AREA.x, z: [AREA.z[0], -41] },
];

export function areaEm(x, z) {
  return AREAS.find((a) => x >= a.x[0] && x <= a.x[1] && z >= a.z[0] && z <= a.z[1]) ?? null;
}
