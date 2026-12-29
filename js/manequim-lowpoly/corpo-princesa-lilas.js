/** Porte da princesa lilás: busto cheio, cintura fina e quadril arredondado. */
import { moldarCorpoCheio } from "./corpo-chefe.js";

/** Centro aproximado de cada seio da princesa lilás (lado esquerdo). */
export const SEIO_PRINCESA_LILAS = { x: 0.064, y: 1.205, z: 0.088 };

const FORMA = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.3, 1.02, 1.02, 1.03],
    [0.48, 1.03, 1.02, 1.02],
    [0.64, 1.07, 1.05, 1.05],
    [0.78, 1.09, 1.06, 1.09],
    [0.87, 1.1, 1.04, 1.14],
    [0.95, 1.05, 1.01, 1.08],
    [1.03, 0.95, 0.95, 0.97],
    [1.08, 0.94, 0.95, 0.97],
    [1.16, 1.0, 1.0, 1.0],
    [1.3, 1.0, 1.0, 1.0],
  ],
  seio: SEIO_PRINCESA_LILAS,
  busto: { dentro: 0.064, fora: 0.058, cima: 0.082, baixo: 0.068, rz: 0.07, inclinacao: 0.35 },
  torax: 0.9,
  nadegas: 0.008,
  bracos: 0,
};

function moldarCorpoPrincesaLilas(pontos, indices, pesos) {
  moldarCorpoCheio(pontos, indices, pesos, FORMA);
}

export const PORTE_PRINCESA_LILAS = { moldar: moldarCorpoPrincesaLilas, seio: SEIO_PRINCESA_LILAS, escalaMamilo: 1.15 };
