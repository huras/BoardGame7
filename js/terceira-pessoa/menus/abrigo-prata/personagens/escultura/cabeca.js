import { criarEscultura } from "../../../comum/escultura/sdf.js";
import { VARIANTES } from "./variantes.js";

/**
 * Cabeça num espaço próprio, com origem entre os olhos e o rosto para +Z.
 * `CENTRO_CABECA` é onde essa origem fica em relação à junta da cabeça.
 */
export const CENTRO_CABECA = [0, 0.094, 0.03];
export const ESCALA_CABECA = 1.07;

export const ROSTO = Object.freeze({
  olho: [0.031, 0, 0.05],
  raioOlho: 0.0125,
  abertura: [0.0134, 0.0043],
  boca: -0.066,
  nariz: -0.04,
  cabelo: [0, 0.02, -0.025],
});

/** Seções da cabeça [y, rx, frente, trás] com frente e trás em z absoluto. */
const SECOES = [
  [-0.074, 0.04, 0.071, -0.042],
  [-0.064, 0.051, 0.075, -0.06],
  [-0.048, 0.061, 0.075, -0.075],
  [-0.028, 0.066, 0.071, -0.09],
  [-0.008, 0.069, 0.068, -0.102],
  [0.015, 0.071, 0.074, -0.11],
  [0.04, 0.072, 0.073, -0.112],
  [0.065, 0.068, 0.066, -0.106],
  [0.088, 0.057, 0.05, -0.09],
  [0.104, 0.038, 0.028, -0.066],
  [0.112, 0.012, 0.0, -0.04],
];

function massa(e, R, folga = 0, tampa = 0.02) {
  const y0 = SECOES[0][0], y1 = SECOES[SECOES.length - 1][0];
  e.perfil([0, y0, 0], [0, y1, 0], SECOES.map(([y, rx, zf, zb]) => {
    const w = y < -0.04 ? R.largura * R.mandibula : R.largura;
    return [(y - y0) / (y1 - y0), rx * w + folga, (zf - zb) / 2 + folga, (zf - zb) / 2 + folga, 0, (zf + zb) / 2];
  }), { k: 0.01, tampa: tampa + folga });
}

export function criarCabeca(nome) {
  const R = VARIANTES[nome].rosto;
  const e = criarEscultura();
  const W = R.largura, N = R.nariz, B = R.labios, C = R.maca;
  const el = (c, r, k = 0.012, o = {}) => e.elipsoide(c, r, { k, ...o });
  const par = (c, r, k, o = {}) => {
    for (const l of [1, -1]) el([c[0] * l, c[1], c[2]], r, k, { ...o, giro: o.giro && [o.giro[0], o.giro[1] * l, o.giro[2] * l] });
  };

  massa(e, R, 0, 0.016);
  // Mandíbula e queixo, fora do perfil para manter o contorno liso.
  const J = W * R.mandibula;
  el([0, -0.068, 0.022], [0.045 * J, 0.031, 0.05], 0.02, { giro: [0.25, 0, 0] });
  el([0, -0.089, 0.052], [0.018 * J, 0.017, 0.018], 0.02);
  // Pescoço.
  e.cone([0, -0.05, -0.035], [0, -0.2, -0.04], 0.042, 0.047, { k: 0.02 });
  // Maçãs do rosto.
  par([0.036 * W, -0.026, 0.043], [0.018, 0.014, 0.012 * C], 0.03);
  el([0, -0.064, 0.058], [0.028, 0.022, 0.016], 0.02);

  // Órbitas suaves e volume das pálpebras.
  par([ROSTO.olho[0], 0.004, 0.072], [0.018, 0.01, 0.01], 0.014, { cortar: true });
  par(ROSTO.olho, [0.0148, 0.0142, 0.0145], 0.008);

  // Nariz.
  e.cone([0, 0.006, 0.066], [0, -0.033, 0.081], 0.0055, 0.0078, { k: 0.014 });
  el([0, -0.037, 0.082], [0.01 * N, 0.0085, 0.0088], 0.01);
  par([0.0105 * N, -0.0405, 0.0745], [0.0075 * N, 0.0062, 0.0072], 0.009);
  par([0.0065 * N, -0.0468, 0.079], [0.003, 0.002, 0.0035], 0.002, { cortar: true });

  // Lábios.
  const yb = ROSTO.boca;
  par([0.008, yb + 0.004, 0.0738], [0.016, 0.0055 * B, 0.007], 0.006, { giro: [0, 0.35, -0.1] });
  el([0, yb - 0.0055, 0.074], [0.017, 0.0062 * B, 0.0075], 0.006);
  el([0, yb - 0.0005, 0.081], [0.022, 0.001, 0.007], 0.002, { cortar: true });

  // Orelhas.
  par([0.068 * W, -0.015, -0.03], [0.007, 0.027, 0.015], 0.006, { giro: [-0.2, -0.3, 0] });
  par([0.076 * W, -0.015, -0.027], [0.004, 0.015, 0.007], 0.003, { cortar: true, giro: [-0.2, -0.3, 0] });

  // Abertura amendoada dos olhos.
  par([ROSTO.olho[0], -0.0005, ROSTO.olho[2] + 0.012], [ROSTO.abertura[0], ROSTO.abertura[1], 0.016], 0.0015, { cortar: true, giro: [0, 0.12, 0.07] });
  return e.pecas;
}

/** Cabelo preso para trás, com coque baixo na nuca. */
export function criarCabelo(nome) {
  const R = VARIANTES[nome].rosto;
  const e = criarEscultura();
  massa(e, R, 0.003);
  e.elipsoide([0, 0.05, -0.02], [0.07 * R.largura, 0.07, 0.09], { k: 0.02 });
  e.elipsoide([0, -0.03, -0.06], [0.06 * R.largura, 0.055, 0.05], { k: 0.02 });
  e.elipsoide([0, -0.04, -0.112], [0.03, 0.028, 0.026], { k: 0.012 });
  // Linha do cabelo.
  e.elipsoide([0, -0.062, 0.06], [0.12, 0.122, 0.1], { k: 0.008, cortar: true, giro: [-0.3, 0, 0] });
  e.elipsoide([0, -0.13, 0.0], [0.12, 0.06, 0.12], { k: 0.005, cortar: true });
  for (const l of [1, -1]) e.elipsoide([0.072 * l, -0.04, -0.02], [0.03, 0.052, 0.03], { k: 0.005, cortar: true });
  return e.pecas;
}
