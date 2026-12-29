/**
 * Monta e liga o painel de controles ao estado de params.
 */

import {
  DEFINICOES_CONTROLE,
  TOMS_PELE,
  formatarValorControle,
} from "./params.js";
import { PARAMS_BIND } from "./ancoras-bind.js";

/**
 * @param {HTMLElement} painel
 * @param {import("./params.js").ParamsTorso} params
 * @param {(chave: string, valor: unknown) => void} aoMudar
 */
export function montarControles(painel, params, aoMudar) {
  const frag = document.createDocumentFragment();

  for (const grupo of DEFINICOES_CONTROLE) {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "torso-feminino__grupo";
    const legend = document.createElement("legend");
    legend.textContent = grupo.grupo;
    fieldset.appendChild(legend);

    for (const def of grupo.controles) {
      const label = document.createElement("label");
      label.className = "torso-feminino__campo";

      const span = document.createElement("span");
      span.textContent = def.rotulo;

      const input = document.createElement("input");
      input.type = "range";
      input.min = String(def.min);
      input.max = String(def.max);
      input.step = String(def.step);
      input.value = String(params[def.chave]);
      input.dataset.param = def.chave;
      input.setAttribute("aria-label", def.rotulo);

      const output = document.createElement("output");
      output.dataset.paramValor = def.chave;
      output.textContent = formatarValorControle(def, params[def.chave]);

      input.addEventListener("input", () => {
        const v = Number(input.value);
        output.textContent = formatarValorControle(def, v);
        aoMudar(def.chave, v);
      });

      label.append(span, input, output);
      fieldset.appendChild(label);
    }

    frag.appendChild(fieldset);
  }

  const aparencia = document.createElement("fieldset");
  aparencia.className = "torso-feminino__grupo";
  const legA = document.createElement("legend");
  legA.textContent = "Aparência";
  aparencia.appendChild(legA);

  const labelTom = document.createElement("label");
  labelTom.className = "torso-feminino__campo";
  const spanTom = document.createElement("span");
  spanTom.textContent = "Tom de pele";
  const select = document.createElement("select");
  select.dataset.param = "tomPele";
  select.setAttribute("aria-label", "Tom de pele");
  for (const chave of Object.keys(TOMS_PELE)) {
    const opt = document.createElement("option");
    opt.value = chave;
    opt.textContent = chave.charAt(0).toUpperCase() + chave.slice(1);
    if (chave === params.tomPele) opt.selected = true;
    select.appendChild(opt);
  }
  select.addEventListener("change", () => aoMudar("tomPele", select.value));
  labelTom.append(spanTom, select);
  aparencia.appendChild(labelTom);

  const checks = [
    { chave: "sombreamento", rotulo: "Tingir tom de pele" },
    { chave: "guias", rotulo: "Guias de medida" },
  ];
  for (const c of checks) {
    const label = document.createElement("label");
    label.className = "torso-feminino__check";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(params[c.chave]);
    input.dataset.param = c.chave;
    input.addEventListener("change", () => aoMudar(c.chave, input.checked));
    const span = document.createElement("span");
    span.textContent = c.rotulo;
    label.append(input, span);
    aparencia.appendChild(label);
  }

  frag.appendChild(aparencia);

  const acoes = document.createElement("fieldset");
  acoes.className = "torso-feminino__grupo";
  const legB = document.createElement("legend");
  legB.textContent = "Presets";
  acoes.appendChild(legB);

  const wrap = document.createElement("div");
  wrap.className = "torso-feminino__acoes";

  const presets = [
    { id: "padrao", rotulo: "Padrão" },
    { id: "atlética", rotulo: "Atlética" },
    { id: "ampulheta", rotulo: "Ampulheta" },
    { id: "voluptuosa", rotulo: "Voluptuosa" },
  ];
  for (const p of presets) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "torso-feminino__botao";
    btn.textContent = p.rotulo;
    btn.dataset.preset = p.id;
    btn.addEventListener("click", () => aoMudar("__preset", p.id));
    wrap.appendChild(btn);
  }
  acoes.appendChild(wrap);
  frag.appendChild(acoes);

  painel.appendChild(frag);
}

export function sincronizarControles(painel, params) {
  for (const grupo of DEFINICOES_CONTROLE) {
    for (const def of grupo.controles) {
      const input = painel.querySelector(`input[data-param="${def.chave}"]`);
      const output = painel.querySelector(`[data-param-valor="${def.chave}"]`);
      if (input) input.value = String(params[def.chave]);
      if (output) output.textContent = formatarValorControle(def, params[def.chave]);
    }
  }
  const select = painel.querySelector('select[data-param="tomPele"]');
  if (select) select.value = params.tomPele;
  for (const chave of ["sombreamento", "guias"]) {
    const input = painel.querySelector(`input[data-param="${chave}"]`);
    if (input) input.checked = Boolean(params[chave]);
  }
}

export function obterPreset(id) {
  switch (id) {
    case "atlética":
      return {
        ombros: 1.12,
        caixa: 1.06,
        cintura: 0.92,
        quadril: 0.98,
        comprimento: 1.04,
        pescoco: 1.05,
        curvaLombar: 0.22,
        seiosTamanho: 0.4,
        seiosProjecao: 0.4,
        seiosSeparacao: 0.5,
        seiosAltura: 0.55,
        seiosQueda: 0.18,
        seiosAssimetria: 0,
      };
    case "ampulheta":
      return {
        ombros: 1.02,
        caixa: 1.0,
        cintura: 0.78,
        quadril: 1.18,
        comprimento: 1,
        pescoco: 0.96,
        curvaLombar: 0.55,
        seiosTamanho: 0.62,
        seiosProjecao: 0.58,
        seiosSeparacao: 0.38,
        seiosAltura: 0.5,
        seiosQueda: 0.3,
        seiosAssimetria: 0.03,
      };
    case "voluptuosa":
      return {
        ombros: 1.08,
        caixa: 1.1,
        cintura: 0.9,
        quadril: 1.25,
        comprimento: 0.98,
        pescoco: 1,
        curvaLombar: 0.42,
        seiosTamanho: 0.88,
        seiosProjecao: 0.72,
        seiosSeparacao: 0.34,
        seiosAltura: 0.48,
        seiosQueda: 0.45,
        seiosAssimetria: -0.04,
      };
    case "padrao":
    default:
      return { ...PARAMS_BIND };
  }
}
