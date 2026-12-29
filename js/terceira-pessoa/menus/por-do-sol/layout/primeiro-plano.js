import { ENQUADRAMENTO, pontoTela } from "./enquadramento.js";
import { chaoNaTela } from "./layout-vale.js";

/** Âncoras do primeiro plano, definidas na tela de referência. */

export const PENHASCO = Object.freeze({ distancia: 14 });
export const TRONCO = Object.freeze({ distancia: 8 });

/** Árvore solitária no meio-direita. */
export const ARVORE_SOLITARIA = (() => {
  const [x, y, z] = chaoNaTela(0.76, 0.84);
  const topo = pontoTela(0.76, 0.52, Math.hypot(x, y - ENQUADRAMENTO.altura, z));
  return { x, y, z, altura: topo[1] - y };
})();
