import { PARAMETROS as BASE } from "../../vitrine-tabuleiro/dados/parametros.js";

/** Medidas em unidades de cena: cada casa do tabuleiro mede 1 x 1. */
export const PARAMETROS = Object.freeze({
  ...BASE,

  tamanhoMinimo: 3,
  tamanhoMaximo: 9,
  tamanhoInicial: 5,

  // Enquadramento: proporção do meio-lado do tabuleiro que a câmera precisa abraçar
  folgaEnquadramento: 1.3,
  folgaSombra: 1.4,

  // Câmera top-down (phi ≈ 0). Zoom 800% = distância mínima = base / 8.
  anguloPolarInicial: 0.001,
  anguloPolarMin: 0,
  anguloPolarMax: 0.02,
  faixaZoom: Object.freeze({ minimo: 0.125, maximo: 1.35 }),
  /** Zoom ao acompanhar o peão durante o movimento. */
  zoomDuranteMovimento: 6,

  // Escolha de destino: casas inválidas perdem saturação e luminância (mola em tabuleiro3d)
  escurecerBloqueada: 0.36,
  cinzaBloqueada: 1,
  /** Mola um pouco mais lenta que o hover — fade de bloqueio mais sedoso */
  rigidezMolaBloqueio: 9,

  // Tempo total máximo das animações, para tabuleiros grandes não ficarem lentos
  entradaTotalMs: 1800,
  embaralharTotalMs: 800,
});
