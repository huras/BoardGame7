/**
 * Troca a palavra "comida" pelo ícone em textos de UI.
 */

import { ICONE_COMIDA_URL } from "../dados/sobrevivencia.js";

function criarIconeComida() {
  const img = document.createElement("img");
  img.className = "icone-comida";
  img.src = ICONE_COMIDA_URL;
  img.alt = "comida";
  return img;
}

/**
 * @param {HTMLElement} el
 * @param {string} texto
 */
export function preencherComIconeComida(el, texto) {
  const partes = texto.split(/\bcomida\b/i);
  /** @type {(Node | string)[]} */
  const nos = [];
  partes.forEach((parte, i) => {
    if (i > 0) nos.push(criarIconeComida());
    if (parte) nos.push(parte);
  });
  el.replaceChildren(...nos);
}
