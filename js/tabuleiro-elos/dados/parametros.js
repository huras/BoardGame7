import { PARAMETROS as BASE } from "../../vitrine-tabuleiro/dados/parametros.js";

/** Medidas em unidades de cena: cada casa mede 1 × 1. */
export const PARAMETROS = Object.freeze({
  ...BASE,

  /** Lado externo de cada anel oco (buraco 3×3 no centro). */
  tamanhoAnel: 5,
  /** Casas entre os meios das bordas de anéis vizinhos. */
  comprimentoPonte: 3,
  /** Grade 3×3 → 9 anéis. */
  gradeAneis: 3,

  folgaEnquadramento: 1.15,
  folgaSombra: 1.25,

  anguloPolarInicial: 0.001,
  anguloPolarMin: 0,
  anguloPolarMax: 0.02,
  faixaZoom: Object.freeze({ minimo: 0.125, maximo: 1.4 }),
  zoomDuranteMovimento: 6,
  /** Fração da distância da câmera por segundo (WASD). */
  velocidadePanWasd: 0.9,

  escurecerBloqueada: 0.36,
  cinzaBloqueada: 1,
  rigidezMolaBloqueio: 9,

  entradaTotalMs: 2200,
  entradaDuracaoMs: 780,
  entradaAtrasoMs: 18,
  entradaAlturaInicial: 3.8,

  /** Duração base por casa no trajeto do peão (ms). */
  movimentoMsPorCasa: 280,

  // Tampão decorativo do buraco (não andável): rebaixo + folga da borda do anel
  tampaoFolgaBorda: 0.14,
  tampaoAltura: 0.035,
  tampaoEscurecer: 0.62,
  tampaoRoughness: 0.92,
})
