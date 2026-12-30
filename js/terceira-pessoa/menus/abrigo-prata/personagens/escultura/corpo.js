import { criarEscultura } from "../../../comum/escultura/sdf.js";
import { O, REGIAO, VARIANTES, criarJuntas } from "./variantes.js";
import { mix, norma, soma, sub } from "./vetores.js";

/** Seções do tronco [y, rx, rf, rb, oz]. */
const TRONCO = [
  [0.815, 0.05, 0.055, 0.06, 0],
  [0.86, 0.13, 0.085, 0.1, 0],
  [0.91, 0.158, 0.095, 0.11, 0],
  [0.98, 0.145, 0.092, 0.095, 0],
  [1.07, 0.118, 0.084, 0.078, 0.005],
  [1.14, 0.122, 0.088, 0.083, 0.005],
  [1.22, 0.138, 0.1, 0.095, 0],
  [1.29, 0.138, 0.092, 0.095, -0.01],
  [1.345, 0.132, 0.068, 0.078, -0.018],
  [1.385, 0.1, 0.055, 0.06, -0.02],
  [1.41, 0.055, 0.05, 0.05, -0.018],
];

export const ALTURA_BOTA = 0.27;
/** Fração do antebraço onde começa o cano da luva. */
export const INICIO_LUVA = 0.42;

export function criarCorpo(nome) {
  const V = VARIANTES[nome];
  const J = criarJuntas(nome);
  const e = criarEscultura();
  const L = V.largura;

  const y0 = TRONCO[0][0], y1 = TRONCO[TRONCO.length - 1][0];
  const xEm = (y) => V.quadril[0] + V.inclina * Math.min(1, Math.max(0, (y - 0.9) / 0.5));
  const tronco = { osso: O.coluna, regiao: REGIAO.tronco };
  e.perfil([xEm(y0), y0, 0], [xEm(y1), y1, 0], TRONCO.map(([y, rx, rf, rb, oz]) => [(y - y0) / (y1 - y0), rx * L, rf, rb, 0, oz]), { ...tronco, k: 0.03, tampa: 0.015 });

  for (const l of [1, -1]) {
    // Volume do busto suavizado pelo tecido do traje.
    const b = V.busto;
    e.elipsoide([xEm(1.22) + l * 0.068, 1.225, 0.068], [0.064 * b, 0.066 * b, 0.058 * b], { ...tronco, k: 0.045, giro: [0.2, l * 0.2, 0] });
    e.elipsoide([xEm(0.88) + l * 0.07, 0.885, -0.06], [0.08, 0.085, 0.065], { ...tronco, k: 0.04 });
    e.elipsoide([xEm(1.28) + l * 0.075, 1.28, -0.065], [0.06, 0.07, 0.04], { ...tronco, k: 0.04 });
    // Trapézio.
    e.cone([xEm(1.4) + l * 0.03, 1.405, -0.025], [xEm(1.36) + l * 0.14 * L, 1.365, -0.022], 0.035, 0.035, { ...tronco, k: 0.04 });
  }
  // Ponte de tecido entre os lados do busto.
  e.elipsoide([xEm(1.22), 1.22, 0.075], [0.08, 0.06, 0.045], { ...tronco, k: 0.04 });
  e.cone([xEm(1.4), 1.39, -0.018], [xEm(1.4), 1.41, -0.016], 0.048, 0.046, { ...tronco, k: 0.02 });

  const marcos = { punhos: {}, botas: {} };
  for (const [S, l] of [["E", 1], ["D", -1]]) {
    // Perna.
    const q = J[`coxa${S}`], jo = J[`canela${S}`], to = J[`pe${S}`];
    const perna = { osso: O[`coxa${S}`], regiao: REGIAO.perna };
    e.perfil(soma(q, [0, 0.03, 0]), jo, [
      [0, 0.07, 0.085, 0.085],
      [0.2, 0.078, 0.088, 0.086],
      [0.5, 0.066, 0.074, 0.068],
      [0.8, 0.054, 0.058, 0.053],
      [1, 0.048, 0.051, 0.047],
    ], { ...perna, k: 0.05, tampa: 0.04 });
    e.perfil(jo, to, [
      [0, 0.047, 0.05, 0.047],
      [0.28, 0.051, 0.045, 0.062],
      [0.6, 0.042, 0.038, 0.046],
      [1, 0.032, 0.034, 0.034],
    ], { ...perna, k: 0.02, tampa: 0.035 });

    // Bota.
    const giro = V.pernas[S][2];
    const bota = { osso: O[`pe${S}`], regiao: REGIAO.bota };
    const topoBota = mix(to, jo, (ALTURA_BOTA - to[1]) / (jo[1] - to[1]));
    e.perfil(topoBota, soma(to, [0, -0.03, 0]), [[0, 0.052, 0.05, 0.056], [0.5, 0.044, 0.045, 0.048], [1, 0.04, 0.046, 0.046]], { ...bota, k: 0.004, tampa: 0.004 });
    marcos.botas[S] = { centro: topoBota, eixo: norma(sub(jo, to)) };
    const frente = [Math.sin(giro), 0, Math.cos(giro)];
    const calcanhar = soma([to[0], 0.035, to[2]], frente, -0.05), bico = soma([to[0], 0.03, to[2]], frente, 0.14);
    e.perfil(calcanhar, bico, [[0, 0.034, 0.045, 0.04], [0.3, 0.041, 0.065, 0.04], [0.65, 0.045, 0.04, 0.035], [1, 0.036, 0.028, 0.03]], { ...bota, k: 0.03, frente: [0, 1, 0], tampa: 0.03 });

    // Braço.
    const om = J[`braco${S}`], co = J[`antebraco${S}`], pu = J[`punho${S}`];
    const braco = { osso: O[`braco${S}`], regiao: REGIAO.braco };
    e.elipsoide(soma(om, [l * 0.0, -0.015, 0]), [0.042, 0.052, 0.048], { ...braco, k: 0.04 });
    e.perfil(om, co, [[0, 0.042, 0.046], [0.3, 0.04, 0.043], [0.7, 0.035, 0.038], [1, 0.032, 0.034]], { ...braco, k: 0.02, tampa: 0.03 });
    e.perfil(co, pu, [[0, 0.032, 0.034], [0.25, 0.034, 0.037], [1, 0.024, 0.03]], { ...braco, k: 0.015, tampa: 0.02 });
    if (V.mangaCurta) {
      e.perfil(soma(om, [0, 0.01, 0]), mix(om, co, 0.42), [[0, 0.04, 0.044], [0.4, 0.048, 0.051], [1, 0.05, 0.053]], { osso: braco.osso, regiao: REGIAO.manga, k: 0.012, tampa: 0.004 });
    }
    // Cano da luva.
    const ini = mix(co, pu, INICIO_LUVA);
    e.perfil(ini, pu, [[0, 0.046, 0.049], [0.5, 0.04, 0.044], [1, 0.031, 0.037]], { osso: braco.osso, regiao: REGIAO.luva, k: 0.004, tampa: 0.004 });
    marcos.punhos[S] = { centro: ini, eixo: norma(sub(co, pu)) };
  }
  return { pecas: e.pecas, juntas: J, marcos, xEm };
}
