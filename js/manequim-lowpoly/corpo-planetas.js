/** Portes das personagens dos planetas: um corpo curvilíneo comum e o corpo cheio de Júpiter. */
import { moldarCorpoCheio } from "./corpo-chefe.js";
import { criarCorpoPrincesa } from "./corpo-princesa.js";
import { SECOES_CORPO } from "./malha-manequim.js";

const PIGMENTOS = {
  areola: [0.62, 0.5, 0.48],
  mamilo: [0.5, 0.38, 0.36],
  umbigo: [0.5, 0.42, 0.4],
  vulva: [0.7, 0.56, 0.54],
  mucosa: [0.85, 0.55, 0.55],
};

const CURVAS = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.3, 1.03, 1.02, 1.04],
    [0.48, 1.04, 1.03, 1.03],
    [0.64, 1.1, 1.07, 1.0],
    [0.78, 1.12, 1.07, 0.96],
    [0.87, 1.13, 1.04, 0.95],
    [0.95, 1.06, 1.01, 0.97],
    [1.03, 0.95, 0.95, 0.97],
    [1.08, 0.94, 0.95, 0.97],
    [1.16, 1.0, 1.0, 1.0],
    [1.3, 1.0, 1.0, 1.0],
  ],
  seio: { x: 0.064, y: 1.205, z: 0.088 },
  busto: { dentro: 0.064, fora: 0.058, cima: 0.082, baixo: 0.068, rz: 0.07, inclinacao: 0.35 },
  torax: 0.9,
  nadegas: 0.003,
  bracos: 0,
};

const CHEIO = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.2, 1.14, 1.12, 1.14],
    [0.36, 1.28, 1.2, 1.3],
    [0.48, 1.22, 1.18, 1.18],
    [0.62, 1.3, 1.26, 1.2],
    [0.76, 1.28, 1.24, 1.12],
    [0.86, 1.24, 1.2, 1.08],
    [0.94, 1.24, 1.26, 1.1],
    [1.02, 1.28, 1.36, 1.2],
    [1.1, 1.22, 1.24, 1.16],
    [1.2, 1.12, 1.06, 1.14],
    [1.3, 1.06, 1.03, 1.08],
    [1.38, 1.0, 1.0, 1.0],
  ],
  seio: { x: 0.076, y: 1.195, z: 0.1 },
  busto: { dentro: 0.076, fora: 0.068, cima: 0.098, baixo: 0.084, rz: 0.084, inclinacao: 0.35 },
  torax: 1.08,
  nadegas: 0.004,
  bracos: 0.01,
};

const PORTES = {
  curvas: { moldar: (p, i, w) => moldarCorpoCheio(p, i, w, CURVAS), seio: CURVAS.seio, escalaMamilo: 1.15 },
  cheio: { moldar: (p, i, w) => moldarCorpoCheio(p, i, w, CHEIO), seio: CHEIO.seio, escalaMamilo: 1.35 },
};

/**
 * Corpo liso de uma personagem dos planetas. Cada porte é montado uma vez e depois copiado.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {keyof typeof PORTES} porte
 */
export function criarCorpoPlaneta(base, porte) {
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: PIGMENTOS, porte: PORTES[porte], molde: `planeta-${porte}` });
  corpo.userData.porte = porte;
  return corpo;
}
