/**
 * Matemática pura do mergulho: câmera perpendicular à janela (tile),
 * distância em que a moldura sai da tela e o tamanho do fundo VN no plano
 * virtual que reproduz exatamente `background-size: cover` no viewport.
 *
 * Convenções (espaço local da janela): janela em z = 0, centrada na origem,
 * normal +z; fundo VN num plano virtual em z = −profundidade.
 */

/**
 * @param {number} fovGraus campo de visão vertical
 */
export function tangenteMeioFov(fovGraus) {
  return Math.tan((fovGraus * Math.PI) / 360);
}

/**
 * Distância em que a janela ocupa `fracao` do menor lado da tela.
 * @param {{ meiaJanela: number, fovGraus: number, aspecto: number, fracao: number }} p
 */
export function distanciaParaOcupar({ meiaJanela, fovGraus, aspecto, fracao }) {
  const t = tangenteMeioFov(fovGraus);
  return meiaJanela / (fracao * t * Math.min(1, aspecto));
}

/**
 * Distância em que a moldura já passou das bordas da tela.
 * `sobra` < 1 dá margem para a moldura sumir com folga (ex.: 0.86).
 * @param {{ meiaJanela: number, fovGraus: number, aspecto: number, sobra: number }} p
 */
export function distanciaParaPreencher({ meiaJanela, fovGraus, aspecto, sobra }) {
  const t = tangenteMeioFov(fovGraus);
  return (meiaJanela * sobra) / (t * Math.max(1, aspecto));
}

/**
 * Meia-largura e meia-altura do fundo no plano virtual tais que, com a câmera
 * centrada a `distancia` da janela, a imagem cubra a tela como CSS `cover`.
 * @param {{
 *   distancia: number,
 *   profundidade: number,
 *   fovGraus: number,
 *   aspectoTela: number,
 *   aspectoImagem: number,
 * }} p
 * @returns {{ x: number, y: number }}
 */
export function metadeFundoCover({
  distancia,
  profundidade,
  fovGraus,
  aspectoTela,
  aspectoImagem,
}) {
  const meiaAlturaVisivel = (distancia + profundidade) * tangenteMeioFov(fovGraus);
  const meiaLarguraVisivel = meiaAlturaVisivel * aspectoTela;
  if (aspectoTela > aspectoImagem) {
    return { x: meiaLarguraVisivel, y: meiaLarguraVisivel / aspectoImagem };
  }
  return { x: meiaAlturaVisivel * aspectoImagem, y: meiaAlturaVisivel };
}

/**
 * Meia-altura do fundo no plano virtual tal que, com a câmera centrada a
 * `distancia`, a janela quadrada mostre a altura inteira da imagem — ou seja,
 * o quadrado central dela, o mesmo recorte do tampo do tile.
 * @param {{ meiaJanela: number, distancia: number, profundidade: number }} p
 */
export function metadeFundoQuadradoCentral({ meiaJanela, distancia, profundidade }) {
  const d = Math.max(distancia, 1e-4);
  return (meiaJanela * (d + profundidade)) / d;
}

/**
 * Onde o raio câmera→ponto da janela cruza o plano do fundo (igual ao shader).
 * Útil para testar o casamento com o `cover` fora da GPU.
 * @param {{ x: number, y: number, z: number }} camLocal
 * @param {{ x: number, y: number }} pontoJanela
 * @param {number} profundidade
 */
export function projetarNoFundo(camLocal, pontoJanela, profundidade) {
  const cz = Math.max(camLocal.z, 1e-4);
  const k = (cz + profundidade) / cz;
  return {
    x: camLocal.x + (pontoJanela.x - camLocal.x) * k,
    y: camLocal.y + (pontoJanela.y - camLocal.y) * k,
  };
}

/** Rampa 0→1 entre `a` e `b` (suave nas pontas). */
export function rampa(t, a, b) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
