import {
  DEFINICOES_CONTROLE,
  ESTILOS_CABELO_IDS,
  ROTULOS_ESTILO_CABELO,
  TEMAS_IRIS,
  TOMS_PELE,
  formatarValorControle,
} from "./params.js";
import { NOMES_PRESETS } from "./presets.js";

/**
 * @param {HTMLElement} painel
 * @param {import("./params.js").ParamsRosto3d} params
 * @param {(chave: string, valor: unknown) => void} aoMudar
 * @param {{ aoSalvar: () => void, aoCarregar: () => void, aoReset: () => void }} acoes
 */
export function montarControles(painel, params, aoMudar, acoes) {
  painel.replaceChildren();
  const frag = document.createDocumentFragment();

  // Presets
  frag.appendChild(montarPresets(params, aoMudar, acoes));

  for (const grupo of DEFINICOES_CONTROLE) {
    if (grupo.grupo === "Olhos") {
      frag.appendChild(montarGrupoRanges(grupo, params, aoMudar));
      frag.appendChild(montarExtrasOlhos(params, aoMudar));
      continue;
    }
    if (grupo.grupo === "Cabelo") {
      frag.appendChild(montarGrupoCabelo(grupo, params, aoMudar));
      continue;
    }
    if (grupo.grupo === "Cena") {
      frag.appendChild(montarGrupoRanges(grupo, params, aoMudar));
      frag.appendChild(montarExtrasCena(params, aoMudar));
      continue;
    }
    frag.appendChild(montarGrupoRanges(grupo, params, aoMudar));
  }

  frag.appendChild(montarCores(params, aoMudar));
  painel.appendChild(frag);
}

/**
 * @param {import("./params.js").ParamsRosto3d} params
 */
function montarPresets(params, aoMudar, acoes) {
  const fs = fieldset("Presets");
  const label = document.createElement("label");
  label.className = "gerador-rosto-3d__campo";
  const span = document.createElement("span");
  span.textContent = "Preset";
  const select = document.createElement("select");
  select.dataset.param = "__preset";
  select.setAttribute("aria-label", "Preset");
  const opt0 = document.createElement("option");
  opt0.value = "";
  opt0.textContent = "— escolher —";
  select.appendChild(opt0);
  for (const nome of NOMES_PRESETS) {
    const opt = document.createElement("option");
    opt.value = nome;
    opt.textContent = nome.charAt(0).toUpperCase() + nome.slice(1);
    select.appendChild(opt);
  }
  select.addEventListener("change", () => {
    if (select.value) aoMudar("__preset", select.value);
  });
  label.append(span, select);
  fs.appendChild(label);

  const acoesEl = document.createElement("div");
  acoesEl.className = "gerador-rosto-3d__acoes";
  acoesEl.append(
    botao("Salvar", acoes.aoSalvar),
    botao("Carregar", acoes.aoCarregar),
    botao("Reset", acoes.aoReset)
  );
  fs.appendChild(acoesEl);
  return fs;
}

function montarGrupoRanges(grupo, params, aoMudar) {
  const fs = fieldset(grupo.grupo);
  for (const def of grupo.controles) {
    fs.appendChild(campoRange(def, params, aoMudar));
  }
  return fs;
}

function montarGrupoCabelo(grupo, params, aoMudar) {
  const fs = fieldset(grupo.grupo);
  const label = document.createElement("label");
  label.className = "gerador-rosto-3d__campo";
  const span = document.createElement("span");
  span.textContent = "Estilo";
  const select = document.createElement("select");
  select.dataset.param = "estiloCabelo";
  for (const id of ESTILOS_CABELO_IDS) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = ROTULOS_ESTILO_CABELO[id];
    if (id === params.estiloCabelo) opt.selected = true;
    select.appendChild(opt);
  }
  select.addEventListener("change", () => aoMudar("estiloCabelo", select.value));
  label.append(span, select);
  fs.appendChild(label);

  for (const def of grupo.controles) {
    fs.appendChild(campoRange(def, params, aoMudar));
  }
  return fs;
}

function montarExtrasOlhos(params, aoMudar) {
  const fs = fieldset("Olhos · extras");
  const labelTema = document.createElement("label");
  labelTema.className = "gerador-rosto-3d__campo";
  const spanTema = document.createElement("span");
  spanTema.textContent = "Tema íris";
  const select = document.createElement("select");
  select.dataset.param = "temaIris";
  for (const chave of Object.keys(TEMAS_IRIS)) {
    const opt = document.createElement("option");
    opt.value = chave;
    opt.textContent = chave.charAt(0).toUpperCase() + chave.slice(1);
    if (chave === params.temaIris) opt.selected = true;
    select.appendChild(opt);
  }
  const optCustom = document.createElement("option");
  optCustom.value = "custom";
  optCustom.textContent = "Custom";
  if (params.temaIris === "custom") optCustom.selected = true;
  select.appendChild(optCustom);
  select.addEventListener("change", () => {
    aoMudar("temaIris", select.value);
    if (select.value !== "custom" && TEMAS_IRIS[select.value]) {
      aoMudar("corIris", TEMAS_IRIS[select.value]);
    }
  });
  labelTema.append(spanTema, select);
  fs.appendChild(labelTema);

  fs.appendChild(campoCor("corIris", "Íris custom", params.corIris, aoMudar));
  fs.appendChild(
    campoCheck("piscar", "Piscar idle", params.piscar, aoMudar)
  );
  return fs;
}

function montarExtrasCena(params, aoMudar) {
  const fs = fieldset("Cena · extras");
  fs.appendChild(
    campoCheck("contorno", "Contorno anime", params.contorno, aoMudar)
  );
  return fs;
}

function montarCores(params, aoMudar) {
  const fs = fieldset("Cores");

  const labelTom = document.createElement("label");
  labelTom.className = "gerador-rosto-3d__campo";
  const spanTom = document.createElement("span");
  spanTom.textContent = "Tom de pele";
  const select = document.createElement("select");
  select.dataset.param = "tomPele";
  for (const chave of Object.keys(TOMS_PELE)) {
    const opt = document.createElement("option");
    opt.value = chave;
    opt.textContent = chave.charAt(0).toUpperCase() + chave.slice(1);
    if (chave === params.tomPele) opt.selected = true;
    select.appendChild(opt);
  }
  const optC = document.createElement("option");
  optC.value = "custom";
  optC.textContent = "Custom";
  if (params.tomPele === "custom") optC.selected = true;
  select.appendChild(optC);
  select.addEventListener("change", () => {
    aoMudar("tomPele", select.value);
    if (select.value !== "custom" && TOMS_PELE[select.value]) {
      aoMudar("corPele", TOMS_PELE[select.value]);
    }
  });
  labelTom.append(spanTom, select);
  fs.appendChild(labelTom);

  fs.appendChild(campoCor("corPele", "Pele custom", params.corPele, aoMudar));
  fs.appendChild(campoCor("corLabio", "Lábios", params.corLabio, aoMudar));
  fs.appendChild(campoCor("corCabelo", "Cabelo", params.corCabelo, aoMudar));
  fs.appendChild(
    campoCor("corCabeloSecundaria", "Cabelo 2ª", params.corCabeloSecundaria, aoMudar)
  );
  fs.appendChild(campoCor("corEsclera", "Esclera", params.corEsclera, aoMudar));
  return fs;
}

function campoRange(def, params, aoMudar) {
  const label = document.createElement("label");
  label.className = "gerador-rosto-3d__campo";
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
  label.append(span, output, input);
  return label;
}

function campoCor(chave, rotulo, valor, aoMudar) {
  const label = document.createElement("label");
  label.className = "gerador-rosto-3d__campo";
  const span = document.createElement("span");
  span.textContent = rotulo;
  const input = document.createElement("input");
  input.type = "color";
  input.value = valor;
  input.dataset.param = chave;
  input.addEventListener("input", () => aoMudar(chave, input.value));
  label.append(span, input);
  return label;
}

function campoCheck(chave, rotulo, valor, aoMudar) {
  const label = document.createElement("label");
  label.className = "gerador-rosto-3d__campo gerador-rosto-3d__campo--check";
  const span = document.createElement("span");
  span.textContent = rotulo;
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = Boolean(valor);
  input.dataset.param = chave;
  input.addEventListener("change", () => aoMudar(chave, input.checked));
  label.append(span, input);
  return label;
}

function fieldset(titulo) {
  const fs = document.createElement("fieldset");
  fs.className = "gerador-rosto-3d__grupo";
  const legend = document.createElement("legend");
  legend.textContent = titulo;
  fs.appendChild(legend);
  return fs;
}

function botao(texto, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "gerador-rosto-3d__botao";
  b.textContent = texto;
  b.addEventListener("click", fn);
  return b;
}

/**
 * @param {HTMLElement} painel
 * @param {import("./params.js").ParamsRosto3d} params
 */
export function sincronizarControles(painel, params) {
  for (const el of painel.querySelectorAll("[data-param]")) {
    const chave = el.dataset.param;
    if (!chave || chave.startsWith("__")) continue;
    const valor = params[chave];
    if (valor === undefined) continue;
    if (el.type === "checkbox") {
      el.checked = Boolean(valor);
    } else if (el.type === "range") {
      el.value = String(valor);
      const out = painel.querySelector(`[data-param-valor="${chave}"]`);
      if (out) {
        const def = DEFINICOES_CONTROLE.flatMap((g) => [...g.controles]).find(
          (d) => d.chave === chave
        );
        out.textContent = def ? formatarValorControle(def, valor) : String(valor);
      }
    } else if (el.type === "color" || el.tagName === "SELECT") {
      el.value = String(valor);
    }
  }
}
