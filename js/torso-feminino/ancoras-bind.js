/**
 * Âncoras UV/px da textura bind (img referência 682×1024).
 * Valores calibrados no centro de massa do torso na pintura.
 */

export const CAMINHO_BIND = "assets/torso-feminino/bind-referencia.png";

export const BIND_LARGURA = 682;
export const BIND_ALTURA = 1024;

/** Params que deixam a malha em identidade (pose da pintura). */
export const PARAMS_BIND = Object.freeze({
  ombros: 1,
  caixa: 1,
  cintura: 1,
  quadril: 1,
  comprimento: 1,
  pescoco: 1,
  curvaLombar: 0.35,
  seiosTamanho: 0.55,
  seiosProjecao: 0.55,
  seiosSeparacao: 0.42,
  seiosAltura: 0.52,
  seiosQueda: 0.32,
  seiosAssimetria: 0,
});

/** Landmarks em pixels da textura. */
export const ANCORAS = Object.freeze({
  cx: 341,
  yPescoco: 168,
  yOmbro: 250,
  ySeio: 390,
  yInfra: 470,
  yCintura: 560,
  yQuadril: 700,
  yBase: 900,
  /** Meia-largura aproximada por faixa */
  meioOmbro: 150,
  meioCaixa: 135,
  meioCintura: 95,
  meioQuadril: 155,
  seioE: { x: 278, y: 385, r: 78 },
  seioD: { x: 400, y: 392, r: 80 },
});
