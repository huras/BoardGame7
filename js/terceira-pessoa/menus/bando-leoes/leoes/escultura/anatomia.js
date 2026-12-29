import { criarEscultura, rotacao } from "../../../comum/escultura/sdf.js";

/**
 * Anatomia do leão em metros. O animal olha para +Z, com as patas em y = 0.
 * A cabeça é descrita num espaço próprio, com origem entre os olhos.
 */

export const REGIAO = Object.freeze({ tronco: 0, perna: 1, pescoco: 2, cabeca: 3, mandibula: 4, orelha: 5, cauda: 6, pata: 7 });

export const OSSOS = [
  ["raiz", null],
  ["quadril", "raiz"],
  ["coluna", "quadril"],
  ["peito", "coluna"],
  ["pescoco", "peito"],
  ["cabeca", "pescoco"],
  ["mandibula", "cabeca"],
  ["orelhaE", "cabeca"],
  ["orelhaD", "cabeca"],
  ["palpebraE", "cabeca"],
  ["palpebraD", "cabeca"],
  ["bracoE", "peito"],
  ["antebracoE", "bracoE"],
  ["bracoD", "peito"],
  ["antebracoD", "bracoD"],
  ["coxaE", "quadril"],
  ["canelaE", "coxaE"],
  ["coxaD", "quadril"],
  ["canelaD", "coxaD"],
  ["cauda0", "quadril"],
  ["cauda1", "cauda0"],
  ["cauda2", "cauda1"],
  ["cauda3", "cauda2"],
];
export const O = Object.fromEntries(OSSOS.map(([nome], i) => [nome, i]));

export const VARIANTES = {
  femea: { macho: false, escalaCabeca: 1.36, largura: 0.96, altura: 0.97, cabeca: [0, 0.95, 0.3], corpo: 0.96 },
  macho: { macho: true, escalaCabeca: 1.38, largura: 1.02, altura: 1.0, cabeca: [0, 1.0, 0.3], corpo: 1.1 },
};

/** Marcos do rosto no espaço da cabeça, compartilhados com o shader e os detalhes. */
export const ROSTO = Object.freeze({
  olho: [0.052, 0, -0.004],
  raioOlho: 0.019,
  giroOlho: 0.18,
  inclinacaoOlho: 0.22,
  aberturaOlho: [0.016, 0.0105],
  nariz: [0, -0.096, 0.095],
  boca: -0.142,
  dobradica: [0, -0.11, -0.07],
  orelha: [0.1, 0.072, -0.09],
  giroOrelha: [0.1, 0.3, -0.7],
});

export function criarAnatomia(nome) {
  const V = VARIANTES[nome];
  const e = criarEscultura();
  const s = V.escalaCabeca;
  const L = V.largura;
  const H = V.cabeca;
  const C = V.corpo;

  /** Espaço da cabeça -> espaço do modelo. */
  const cab = (x, y, z) => [H[0] + x * s * L, H[1] + y * s, H[2] + z * s];
  const rc = (r) => [r[0] * s * L, r[1] * s, r[2] * s];
  const juntas = {};

  // ---------- Tronco ----------
  const y0 = 0.7 * V.altura;
  const tronco = (c, r, osso, k = 0.08, giro) => e.elipsoide(c, r, { k, osso, regiao: REGIAO.tronco, giro, mistura: 0.1 });
  juntas.raiz = [0, 0, -0.4];
  juntas.quadril = [0, y0 + 0.06, -0.92];
  juntas.coluna = [0, y0 + 0.08, -0.58];
  juntas.peito = [0, y0 + 0.08, -0.25];

  tronco([0, y0 - 0.01, -0.2], [0.175 * C, 0.28, 0.34], O.peito);
  tronco([0, y0 - 0.04, 0.0], [0.13 * C, 0.23, 0.15], O.peito, 0.08);
  tronco([0, y0 + 0.17, -0.14], [0.12 * C, 0.11, 0.24], O.peito);
  tronco([0, y0 + 0.02, -0.56], [0.17 * C, 0.23, 0.32], O.coluna, 0.12);
  tronco([0, y0 - 0.1, -0.5], [0.12 * C, 0.1, 0.32], O.coluna, 0.1);
  tronco([0, y0 + 0.07, -0.92], [0.16 * C, 0.19, 0.24], O.quadril, 0.12);
  tronco([0, y0 + 0.19, -0.58], [0.1, 0.07, 0.45], O.coluna, 0.1);

  // ---------- Pernas ----------
  for (const lado of [1, -1]) {
    const S = lado > 0 ? "E" : "D";
    const passo = lado > 0 ? 0.05 : -0.04;
    const x = lado * 0.125 * C;
    const ombro = [x, y0 + 0.0, -0.02];
    const cotovelo = [x * 1.1, 0.42, -0.12 + passo * 0.5];
    const punho = [x * 0.95, 0.13, -0.04 + passo];
    juntas[`braco${S}`] = ombro;
    juntas[`antebraco${S}`] = cotovelo;
    const pb = { osso: O[`braco${S}`], regiao: REGIAO.perna, k: 0.06, mistura: 0.05 };
    const pa = { osso: O[`antebraco${S}`], regiao: REGIAO.perna, k: 0.04, mistura: 0.04 };
    // Escápula, ombro e tríceps
    e.elipsoide([x * 0.95, y0 + 0.12, -0.1], [0.08 * C, 0.17, 0.12], { ...pb, osso: O.peito, regiao: REGIAO.tronco, k: 0.07, giro: [-0.5, 0, 0] });
    e.cone(ombro, cotovelo, 0.1 * C, 0.08 * C, pb);
    e.elipsoide([x * 1.08, 0.56, -0.12 + passo * 0.3], [0.07 * C, 0.14, 0.1], { ...pb, k: 0.05 });
    e.cone(cotovelo, punho, 0.078 * C, 0.052 * C, pa);
    e.elipsoide([x * 1.05, 0.32, -0.07 + passo * 0.7], [0.07 * C, 0.13, 0.072 * C], { ...pa, k: 0.05 });
    const pe = [x * 0.95, 0.05, 0.0 + passo];
    e.cone(punho, pe, 0.052 * C, 0.055 * C, { ...pa, regiao: REGIAO.pata });
    e.elipsoide(pe, [0.072 * C, 0.05, 0.08], { ...pa, regiao: REGIAO.pata, k: 0.03 });
    for (let d = 0; d < 4; d += 1) {
      const dx = (d - 1.5) * 0.034 * C;
      e.elipsoide([pe[0] + dx, 0.034, pe[2] + 0.068 - Math.abs(d - 1.5) * 0.014], [0.023, 0.034, 0.036], { ...pa, regiao: REGIAO.pata, k: 0.01 });
    }

    const xt = lado * 0.125 * C;
    const recuo = lado > 0 ? -0.06 : 0.06;
    const anca = [xt, y0 + 0.06, -0.95];
    const joelho = [xt * 1.1, 0.43, -0.82 + recuo * 0.5];
    const jarrete = [xt * 0.95, 0.25, -1.08 + recuo];
    const pt = [xt * 0.92, 0.05, -1.03 + recuo];
    juntas[`coxa${S}`] = anca;
    juntas[`canela${S}`] = joelho;
    const pc = { osso: O[`coxa${S}`], regiao: REGIAO.perna, k: 0.06, mistura: 0.05 };
    const pn = { osso: O[`canela${S}`], regiao: REGIAO.perna, k: 0.04, mistura: 0.04 };
    e.elipsoide([xt, 0.6, -0.93 + recuo * 0.3], [0.095 * C, 0.23, 0.16], { ...pc, k: 0.07, giro: [-0.4, 0, 0] });
    e.cone(anca, joelho, 0.11 * C, 0.075 * C, pc);
    e.cone(joelho, jarrete, 0.075 * C, 0.048 * C, pn);
    e.cone([xt, 0.56, -1.05], jarrete, 0.06, 0.036, { ...pn, k: 0.05 });
    e.cone(jarrete, pt, 0.048 * C, 0.048 * C, pn);
    e.elipsoide([pt[0], pt[1], pt[2] + 0.04], [0.066 * C, 0.05, 0.09], { ...pn, regiao: REGIAO.pata, k: 0.03 });
  }

  // ---------- Cauda ----------
  const cauda = [[0, y0 + 0.14, -1.1], [0.02, y0 - 0.08, -1.24], [0.05, 0.42, -1.3], [0.09, 0.24, -1.38], [0.13, 0.16, -1.54]];
  for (let i = 0; i < 4; i += 1) {
    juntas[`cauda${i}`] = cauda[i];
    e.cone(cauda[i], cauda[i + 1], 0.036 - i * 0.004, 0.032 - i * 0.004, { osso: O[`cauda${i}`], regiao: REGIAO.cauda, k: i ? 0.01 : 0.05, mistura: 0.04 });
  }
  e.elipsoide([0.135, 0.155, -1.58], [0.034, 0.034, 0.06], { osso: O.cauda3, regiao: REGIAO.cauda, k: 0.015, giro: [-0.4, -0.2, 0] });

  // ---------- Pescoço ----------
  juntas.pescoco = [0, y0 + 0.14, 0.02];
  juntas.cabeca = cab(0, -0.03, -0.12);
  const pp = { osso: O.pescoco, regiao: REGIAO.pescoco, k: 0.07, mistura: 0.06 };
  e.cone([0, y0 + 0.06, -0.04], cab(0, -0.035, -0.11), 0.165 * C, 0.1 * s, pp);
  e.elipsoide([0, y0 + 0.04, 0.08], [0.1 * C, 0.17, 0.1], { ...pp, k: 0.07 });

  // ---------- Cabeça ----------
  const hc = { osso: O.cabeca, regiao: REGIAO.cabeca, mistura: 0.03 };
  const el = (c, r, k, extra = {}) => e.elipsoide(cab(...c), rc(r), { ...hc, k: k * s, ...extra, canto: (extra.canto ?? 0) * s });
  const cn = (a, b, r0, r1, k, extra = {}) => e.cone(cab(...a), cab(...b), r0 * s, r1 * s, { ...hc, k: k * s, ...extra });

  el([0, 0.015, -0.095], [0.092, 0.095, 0.105], 0.05); // crânio
  el([0, 0.048, -0.055], [0.066, 0.052, 0.062], 0.03); // testa
  el([0, -0.045, -0.07], [0.098, 0.098, 0.085], 0.04); // massa da face
  el([0, -0.038, 0.03], [0.031, 0.03, 0.075], 0.025, { canto: 0.024, giro: [0.78, 0, 0] }); // cana do nariz
  el([0, -0.095, 0.03], [0.05, 0.044, 0.058], 0.03, { canto: 0.036 }); // focinho
  el([0, -0.09, 0.084], [0.031, 0.017, 0.018], 0.014, { canto: 0.013 }); // nariz

  for (const lado of [1, -1]) {
    const m = (p) => [p[0] * lado, p[1], p[2]];
    el(m([0.082, -0.035, -0.065]), [0.04, 0.048, 0.07], 0.04, { giro: [0, -0.25 * lado, 0] }); // maçã
    el(m([0.064, -0.1, -0.075]), [0.042, 0.062, 0.065], 0.045); // masseter
    el(m([0.05, 0.0, -0.03]), [0.036, 0.034, 0.036], 0.025); // entorno do olho
    el(m([0.05, 0.021, -0.002]), [0.03, 0.012, 0.02], 0.018, { giro: [0, 0.25 * lado, 0.3 * lado] }); // sobrancelha
    el(m([0.028, -0.05, 0.018]), [0.02, 0.028, 0.058], 0.025, { giro: [0.8, 0, 0] }); // lateral da cana
    el(m([0.05, -0.085, -0.02]), [0.03, 0.04, 0.05], 0.03); // bochecha
    el(m([0.025, -0.12, 0.062]), [0.032, 0.026, 0.034], 0.018, { giro: [0, 0, -0.2 * lado] }); // almofada dos bigodes
    cn(m([0.04, -0.132, 0.058]), m([0.052, -0.13, -0.01]), 0.016, 0.026, 0.02); // lábio
  }

  // Mandíbula
  juntas.mandibula = cab(...ROSTO.dobradica);
  const hj = { osso: O.mandibula, regiao: REGIAO.mandibula, mistura: 0.008 };
  el([0, -0.162, -0.005], [0.047, 0.034, 0.085], 0.018, hj);
  el([0, -0.166, 0.048], [0.033, 0.027, 0.03], 0.018, hj);
  el([0, -0.15, -0.075], [0.06, 0.045, 0.065], 0.035, { ...hj, mistura: 0.02 });
  // Abertura da boca: mais alta no centro, afinando para os cantos
  el([0, ROSTO.boca - 0.005, 0.075], [0.04, 0.009, 0.055], 0.004, { cortar: true, giro: [0.04, 0, 0] });
  el([0, ROSTO.boca - 0.004, 0.025], [0.03, 0.014, 0.05], 0.006, { cortar: true });

  // Orelhas
  for (const lado of [1, -1]) {
    const S = lado > 0 ? "E" : "D";
    const g = ROSTO.giroOrelha;
    const R = rotacao([g[0], g[1] * lado, g[2] * lado]);
    const base = [ROSTO.orelha[0] * lado, ROSTO.orelha[1], ROSTO.orelha[2]];
    const em = (x, y, z) => [base[0] + R[0] * x + R[1] * y + R[2] * z, base[1] + R[3] * x + R[4] * y + R[5] * z, base[2] + R[6] * x + R[7] * y + R[8] * z];
    juntas[`orelha${S}`] = cab(...em(0, -0.03, 0));
    const ho = { osso: O[`orelha${S}`], regiao: REGIAO.orelha, mistura: 0.012, matriz: R };
    const ko = V.macho ? 0.8 : 1;
    el(em(0, 0.01 * ko - (V.macho ? 0.012 : 0), 0), [0.042 * ko, 0.05 * ko, 0.016], 0.022, ho);
    el(em(0, -0.012, -0.004), [0.044, 0.035, 0.02], 0.02, ho);
    el(em(0, 0.016 * ko - (V.macho ? 0.012 : 0), 0.016), [0.033 * ko, 0.038 * ko, 0.014], 0.008, { cortar: true, matriz: R });
  }

  // Órbitas
  for (const lado of [1, -1]) {
    const S = lado > 0 ? "E" : "D";
    const o = [ROSTO.olho[0] * lado, ROSTO.olho[1], ROSTO.olho[2]];
    juntas[`palpebra${S}`] = cab(...o);
    const r = ROSTO.raioOlho * 1.12;
    el(o, [r, r, r], 0.005, { cortar: true });
    el([o[0] + 0.002 * lado, o[1], o[2] + 0.026], [0.0195, 0.0128, 0.03], 0.008, {
      cortar: true,
      giro: [0, ROSTO.giroOlho * lado, ROSTO.inclinacaoOlho * lado],
    });
  }

  return {
    nome,
    variante: V,
    pecas: e.pecas,
    juntas: OSSOS.map(([n]) => juntas[n]),
    caixaCabeca: { min: cab(-0.16, -0.21, -0.14), max: cab(0.16, 0.14, 0.13) },
  };
}
