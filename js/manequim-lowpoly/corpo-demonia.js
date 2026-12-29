/** Porte das demônias: busto e quadril cheios, com a cintura fina. */
import { moldarCorpoCheio } from "./corpo-chefe.js";

/** Centro aproximado de cada seio das demônias (lado esquerdo). */
export const SEIO_DEMONIA = { x: 0.066, y: 1.205, z: 0.09 };

const FORMA = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.3, 1.04, 1.03, 1.05],
    [0.48, 1.05, 1.04, 1.04],
    [0.64, 1.1, 1.08, 1.08],
    [0.78, 1.12, 1.08, 1.12],
    [0.87, 1.12, 1.05, 1.18],
    [0.95, 1.07, 1.02, 1.1],
    [1.03, 0.95, 0.95, 0.97],
    [1.08, 0.94, 0.95, 0.97],
    [1.16, 1.0, 1.0, 1.0],
    [1.3, 1.0, 1.0, 1.0],
  ],
  seio: SEIO_DEMONIA,
  busto: { dentro: 0.066, fora: 0.06, cima: 0.085, baixo: 0.07, rz: 0.072, inclinacao: 0.35 },
  torax: 0.9,
  nadegas: 0.01,
  bracos: 0,
};

function moldarCorpoDemonia(pontos, indices, pesos) {
  moldarCorpoCheio(pontos, indices, pesos, FORMA);
}

export const PORTE_DEMONIA = { moldar: moldarCorpoDemonia, seio: SEIO_DEMONIA, escalaMamilo: 1.2 };
