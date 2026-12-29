/** Cache simples de Image para peças do mapa. */
const cache = new Map();

/**
 * @param {string} src
 * @returns {HTMLImageElement | null}
 */
export function obterSprite(src) {
  if (!src) return null;
  const existente = cache.get(src);
  if (existente) return existente.pronta ? existente.img : null;

  const img = new Image();
  const entrada = { img, pronta: false };
  cache.set(src, entrada);
  img.decoding = "async";
  img.onload = () => {
    entrada.pronta = true;
  };
  img.onerror = () => {
    cache.delete(src);
  };
  img.src = src;
  return null;
}

/**
 * Pré-aquece uma lista de caminhos.
 * @param {string[]} caminhos
 */
export function aquecerSprites(caminhos) {
  for (const src of caminhos) {
    if (src) obterSprite(src);
  }
}
