export const PARAMETROS = Object.freeze({
  tamanhos: Object.freeze([16, 24, 32]),
  tamanhoInicial: 32,

  // Enquadramento: proporção do maior meio-lado do mapa que a câmera abraça
  folgaEnquadramento: 0.95,
  // Quanto do mapa o alvo da câmera pode se afastar do centro no pan
  limitePanFracao: 0.85,
  faixaZoom: Object.freeze({ minimo: 0.1, maximo: 1.5 }),
  /** Fração da distância da câmera por segundo ao panear com as setas. */
  velocidadePanSetas: 0.85,
});
