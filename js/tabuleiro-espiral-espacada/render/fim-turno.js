/**
 * Fim de turno: Camp (cura com comida) ou End turn. Ambos passam o turno.
 */

import { formatarComida } from "../dados/sobrevivencia.js";
import { preencherComIconeComida } from "./icone-comida.js";

/**
 * Texto curto do efeito do acampamento.
 * @param {{ cura: number, comidaGasta: number, falta: number }} previa
 */
function descreverAcampamento(previa) {
  if (previa.falta === 0) return "HP cheio";
  if (previa.cura === 0) return "sem comida";
  return `+${previa.cura} HP · −${formatarComida(previa.comidaGasta)} comida`;
}

/**
 * @param {ParentNode} raiz
 * @param {{ previa: { cura: number, comidaGasta: number, falta: number } }} opcoes
 * @returns {Promise<"acampar"|"encerrar">}
 */
export function aguardarFimDeTurno(raiz, { previa }) {
  return new Promise((resolve) => {
    const painel = document.createElement("div");
    painel.className = "pre-encontro fim-turno";
    painel.setAttribute("role", "group");
    painel.setAttribute("aria-label", "Fim de turno");

    const efeito = descreverAcampamento(previa);

    const btnAcampar = document.createElement("button");
    btnAcampar.type = "button";
    btnAcampar.className = "pre-encontro__botao pre-encontro__botao--acampar";
    btnAcampar.setAttribute("aria-keyshortcuts", "C");
    btnAcampar.setAttribute("aria-label", `Acampar e passar o turno: ${efeito}`);
    const rotulo = document.createElement("span");
    rotulo.textContent = "Camp";
    const detalhe = document.createElement("small");
    detalhe.className = "pre-encontro__detalhe";
    preencherComIconeComida(detalhe, efeito);
    btnAcampar.append(rotulo, detalhe);
    btnAcampar.addEventListener("click", () => concluir("acampar"));

    const btnEncerrar = document.createElement("button");
    btnEncerrar.type = "button";
    btnEncerrar.className = "pre-encontro__botao";
    btnEncerrar.setAttribute("aria-keyshortcuts", "E");
    btnEncerrar.setAttribute("aria-label", "Encerrar o turno");
    btnEncerrar.textContent = "End turn";
    btnEncerrar.addEventListener("click", () => concluir("encerrar"));

    painel.append(btnAcampar, btnEncerrar);

    const limpar = () => {
      document.removeEventListener("keydown", aoTecla);
      painel.remove();
    };

    /** @param {"acampar"|"encerrar"} escolha */
    const concluir = (escolha) => {
      limpar();
      resolve(escolha);
    };

    /** @param {KeyboardEvent} ev */
    const aoTecla = (ev) => {
      if (ev.repeat) return;
      if (ev.key === "c" || ev.key === "C") {
        ev.preventDefault();
        concluir("acampar");
      } else if (ev.key === "e" || ev.key === "E") {
        ev.preventDefault();
        concluir("encerrar");
      }
    };

    document.addEventListener("keydown", aoTecla);
    raiz.appendChild(painel);
    (previa.cura > 0 ? btnAcampar : btnEncerrar).focus();
  });
}
