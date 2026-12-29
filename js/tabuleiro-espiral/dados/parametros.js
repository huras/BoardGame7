import { PARAMETROS as BASE } from "../../vitrine-tabuleiro/dados/parametros.js";

/** Medidas em unidades de cena: cada casa mede 1 × 1. */
export const PARAMETROS = Object.freeze({
  ...BASE,

  casasMinimo: 1,
  casasMaximo: 121,
  casasInicial: 25,

  folgaEnquadramento: 1.2,
  folgaSombra: 1.3,

  anguloPolarInicial: 0.001,
  anguloPolarMin: 0,
  anguloPolarMax: 0.02,
  faixaZoom: Object.freeze({ minimo: 0.125, maximo: 1.4 }),
  zoomDuranteMovimento: 6,
  velocidadePanWasd: 0.9,

  escurecerBloqueada: 0.36,
  cinzaBloqueada: 1,
  rigidezMolaBloqueio: 9,

  entradaAlturaInicial: 2.8,
  entradaDuracaoMs: 520,
  saidaDuracaoMs: 380,
  movimentoMsPorCasa: 260,
});
