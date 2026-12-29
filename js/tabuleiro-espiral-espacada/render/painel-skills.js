/**
 * Botão Skills + painel com níveis e barras de EXP das skills.
 */

import { temLancaCaca } from "../dados/objetos.js";
import { custoExpCaca, custoExpCaptura } from "../dados/sobrevivencia.js";
import { montarBarraExp } from "./status-visuais.js";

/**
 * @param {ParentNode} raiz
 * @param {() => {
 *   cacaNivel?: number,
 *   cacaExp?: number,
 *   capturaNivel?: number,
 *   capturaExp?: number,
 *   objetos?: object[],
 * }} obterJogador
 */
export function criarPainelSkills(raiz, obterJogador) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "skills-botao";
  btn.textContent = "Skills";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "painel-skills");

  const painel = document.createElement("div");
  painel.id = "painel-skills";
  painel.className = "skills-painel";
  painel.hidden = true;
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", "Skills");
  painel.innerHTML = `
    <header class="skills-painel__cabeca">
      <h2 class="skills-painel__titulo">Skills</h2>
      <button type="button" class="skills-painel__fechar" data-skills-fechar aria-label="Fechar">×</button>
    </header>
    <ul class="skills-painel__lista">
      <li class="skills-painel__item" data-skill="caca">
        <div class="skills-painel__meta">
          <span class="skills-painel__nome">Hunt</span>
          <span class="skills-painel__nivel">Lv.<strong data-skill-caca-nivel>0</strong></span>
        </div>
        <div class="exp-barra exp-barra--skill" role="meter" aria-label="EXP Hunt" data-skill-caca-meter>
          <span class="exp-barra__rotulo">EXP</span>
          <div class="exp-barra__trilho exp-barra__trilho--discreto" data-skill-caca-trilho></div>
          <span class="exp-barra__nums">
            <strong data-skill-caca-exp>0</strong>/<span data-skill-caca-prox>4</span>
          </span>
        </div>
        <p class="skills-painel__formula" data-skill-caca-formula>arremesso de lança · zona +10%/nível</p>
      </li>
      <li class="skills-painel__item" data-skill="captura">
        <div class="skills-painel__meta">
          <span class="skills-painel__nome">Capture</span>
          <span class="skills-painel__nivel">Lv.<strong data-skill-captura-nivel>0</strong></span>
        </div>
        <div class="exp-barra exp-barra--skill" role="meter" aria-label="EXP Capture" data-skill-captura-meter>
          <span class="exp-barra__rotulo">EXP</span>
          <div class="exp-barra__trilho exp-barra__trilho--discreto" data-skill-captura-trilho></div>
          <span class="exp-barra__nums">
            <strong data-skill-captura-exp>0</strong>/<span data-skill-captura-prox>7</span>
          </span>
        </div>
        <p class="skills-painel__formula">skill + 1d3 vs 1d(STR×3)</p>
      </li>
    </ul>
  `;

  const elCacaNivel = painel.querySelector("[data-skill-caca-nivel]");
  const elCacaExp = painel.querySelector("[data-skill-caca-exp]");
  const elCacaProx = painel.querySelector("[data-skill-caca-prox]");
  const elCacaTrilho = painel.querySelector("[data-skill-caca-trilho]");
  const elCacaMeter = painel.querySelector("[data-skill-caca-meter]");
  const elCapturaNivel = painel.querySelector("[data-skill-captura-nivel]");
  const elCapturaExp = painel.querySelector("[data-skill-captura-exp]");
  const elCapturaProx = painel.querySelector("[data-skill-captura-prox]");
  const elCapturaTrilho = painel.querySelector("[data-skill-captura-trilho]");
  const elCapturaMeter = painel.querySelector("[data-skill-captura-meter]");
  const elFechar = painel.querySelector("[data-skills-fechar]");
  const elCacaFormula = painel.querySelector("[data-skill-caca-formula]");

  function atualizar() {
    const j = obterJogador();
    if (elCacaFormula) {
      elCacaFormula.textContent = temLancaCaca(j)
        ? "arremesso de lança · zona +10%/nível · 2 arremessos (lança)"
        : "precisa da lança de caça no inventário";
    }
    const cacaNivel = j.cacaNivel ?? 0;
    const cacaExp = j.cacaExp ?? 0;
    const cacaProx = custoExpCaca(cacaNivel);
    if (elCacaNivel) elCacaNivel.textContent = String(cacaNivel);
    if (elCacaExp) elCacaExp.textContent = String(cacaExp);
    if (elCacaProx) elCacaProx.textContent = String(cacaProx);
    montarBarraExp(elCacaTrilho, cacaExp, cacaProx);
    if (elCacaMeter) {
      elCacaMeter.setAttribute("aria-valuenow", String(cacaExp));
      elCacaMeter.setAttribute("aria-valuemax", String(cacaProx));
    }

    const capturaNivel = j.capturaNivel ?? 0;
    const capturaExp = j.capturaExp ?? 0;
    const capturaProx = custoExpCaptura(capturaNivel);
    if (elCapturaNivel) elCapturaNivel.textContent = String(capturaNivel);
    if (elCapturaExp) elCapturaExp.textContent = String(capturaExp);
    if (elCapturaProx) elCapturaProx.textContent = String(capturaProx);
    montarBarraExp(elCapturaTrilho, capturaExp, capturaProx);
    if (elCapturaMeter) {
      elCapturaMeter.setAttribute("aria-valuenow", String(capturaExp));
      elCapturaMeter.setAttribute("aria-valuemax", String(capturaProx));
    }
  }

  function abrir() {
    atualizar();
    painel.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    elFechar?.focus();
  }

  function fechar() {
    painel.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  function alternar() {
    if (painel.hidden) abrir();
    else fechar();
  }

  btn.addEventListener("click", alternar);
  elFechar?.addEventListener("click", fechar);
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !painel.hidden) fechar();
  });

  raiz.appendChild(btn);
  raiz.appendChild(painel);

  return Object.freeze({
    atualizar,
    abrir,
    fechar,
    botao: btn,
    painel,
  });
}
