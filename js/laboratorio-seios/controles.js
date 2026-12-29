import {
  MAPA_DEFS_CONTROLE,
  SECOES_PAINEL,
  criarParamsPadrao,
  formatarValorControle,
  obterGrupoControle,
  obterValorParam,
} from "./params.js";

/**
 * @param {import("./params.js").DefControle} def
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {(chave: string, valor: unknown) => void} aoMudar
 */
function criarCampoRange(def, params, aoMudar) {
  const label = document.createElement("label");
  label.className = "laboratorio-seios__campo";

  const span = document.createElement("span");
  span.textContent = def.rotulo;

  const input = document.createElement("input");
  input.type = "range";
  input.min = String(def.min ?? 0);
  input.max = String(def.max ?? 1);
  input.step = String(def.step ?? 0.01);
  input.value = String(obterValorParam(params, def.chave) ?? def.min ?? 0);
  input.dataset.param = def.chave;
  input.setAttribute("aria-label", def.rotulo);

  const output = document.createElement("output");
  output.dataset.paramValor = def.chave;
  output.textContent = formatarValorControle(
    def,
    Number(obterValorParam(params, def.chave) ?? def.min ?? 0),
  );

  input.addEventListener("input", () => {
    const v = Number(input.value);
    output.textContent = formatarValorControle(def, v);
    aoMudar(def.chave, v);
  });

  label.append(span, input, output);
  return label;
}

/**
 * @param {import("./params.js").DefControle} def
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {(chave: string, valor: unknown) => void} aoMudar
 */
function criarCampoCor(def, params, aoMudar) {
  const label = document.createElement("label");
  label.className = "laboratorio-seios__campo laboratorio-seios__campo--cor";

  const span = document.createElement("span");
  span.textContent = def.rotulo;

  const wrap = document.createElement("div");
  wrap.className = "laboratorio-seios__cor-wrap";

  const input = document.createElement("input");
  input.type = "color";
  const atual = String(obterValorParam(params, def.chave) ?? "#000000");
  input.value = atual.startsWith("#") ? atual : `#${atual}`;
  input.dataset.param = def.chave;
  input.setAttribute("aria-label", def.rotulo);

  const output = document.createElement("output");
  output.dataset.paramValor = def.chave;
  output.textContent = input.value.toUpperCase();

  const emitir = () => {
    const v = input.value.toUpperCase();
    output.textContent = v;
    aoMudar(def.chave, v);
  };
  input.addEventListener("input", emitir);
  input.addEventListener("change", emitir);

  wrap.append(input, output);
  label.append(span, wrap);
  return label;
}

/**
 * @param {string} grupoId
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {(chave: string, valor: unknown) => void} aoMudar
 * @param {boolean} [aberto]
 */
function criarBlocoPeca(grupoId, params, aoMudar, aberto = false) {
  const defGrupo = obterGrupoControle(grupoId);
  if (!defGrupo) return null;

  const details = document.createElement("details");
  details.className = "laboratorio-seios__peca";
  details.dataset.grupoId = grupoId;
  if (aberto) details.open = true;

  const summary = document.createElement("summary");
  summary.className = "laboratorio-seios__peca-titulo";
  summary.textContent = defGrupo.grupo;
  details.appendChild(summary);

  const corpo = document.createElement("div");
  corpo.className = "laboratorio-seios__peca-corpo";
  for (const def of defGrupo.controles) {
    if (def.tipo === "cor") {
      corpo.appendChild(criarCampoCor(def, params, aoMudar));
    } else {
      corpo.appendChild(criarCampoRange(def, params, aoMudar));
    }
  }
  details.appendChild(corpo);
  return details;
}

/**
 * @param {typeof SECOES_PAINEL[number]} secao
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {(chave: string, valor: unknown) => void} aoMudar
 */
function montarConteudoSecao(secao, params, aoMudar) {
  const frag = document.createDocumentFragment();
  let primeiro = true;
  for (const grupoId of secao.grupos) {
    const bloco = criarBlocoPeca(grupoId, params, aoMudar, primeiro);
    if (bloco) {
      frag.appendChild(bloco);
      primeiro = false;
    }
  }
  return frag;
}

/**
 * @param {HTMLElement} painel
 * @param {() => import("./params.js").ParamsLaboratorioSeios} obterParams
 * @param {(chave: string, valor: unknown) => void} aoMudar
 */
export function montarControles(painel, obterParams, aoMudar) {
  const params = obterParams();
  const frag = document.createDocumentFragment();

  // —— Cabeçalho sticky: busca + atalhos ——
  const topo = document.createElement("div");
  topo.className = "laboratorio-seios__painel-topo";

  const busca = document.createElement("input");
  busca.type = "search";
  busca.className = "laboratorio-seios__busca";
  busca.placeholder = "Filtrar peça…";
  busca.setAttribute("aria-label", "Filtrar controles por peça");
  busca.autocomplete = "off";
  topo.appendChild(busca);

  const nav = document.createElement("nav");
  nav.className = "laboratorio-seios__nav";
  nav.setAttribute("aria-label", "Seções do personagem");

  for (const secao of SECOES_PAINEL) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "laboratorio-seios__chip";
    btn.textContent = secao.titulo;
    btn.dataset.irSecao = secao.id;
    btn.title = secao.dica;
    nav.appendChild(btn);
  }
  topo.appendChild(nav);
  frag.appendChild(topo);

  // —— Acordeão de seções (lazy mount) ——
  const lista = document.createElement("div");
  lista.className = "laboratorio-seios__secoes";

  /** @type {HTMLDetailsElement[]} */
  const detailsSecoes = [];

  for (const secao of SECOES_PAINEL) {
    const details = document.createElement("details");
    details.className = "laboratorio-seios__secao";
    details.dataset.secao = secao.id;
    details.dataset.filtro =
      `${secao.titulo} ${secao.dica} ${secao.grupos.join(" ")}`.toLowerCase();
    if (secao.aberta) details.open = true;

    const summary = document.createElement("summary");
    summary.className = "laboratorio-seios__secao-titulo";
    const nome = document.createElement("span");
    nome.textContent = secao.titulo;
    const dica = document.createElement("small");
    dica.textContent = secao.dica;
    summary.append(nome, dica);
    details.appendChild(summary);

    const corpo = document.createElement("div");
    corpo.className = "laboratorio-seios__secao-corpo";
    corpo.dataset.lazy = "1";

    if (secao.aberta) {
      corpo.appendChild(montarConteudoSecao(secao, params, aoMudar));
      corpo.dataset.lazy = "0";
    }

    details.appendChild(corpo);
    detailsSecoes.push(details);
    lista.appendChild(details);
  }

  frag.appendChild(lista);

  // —— Rodapé sticky: visualização + ações ——
  const rodape = document.createElement("div");
  rodape.className = "laboratorio-seios__painel-rodape";

  const toggles = document.createElement("fieldset");
  toggles.className = "laboratorio-seios__grupo laboratorio-seios__grupo--compacto";
  const legT = document.createElement("legend");
  legT.textContent = "Visualização";
  toggles.appendChild(legT);

  const opcoesBool = [
    { chave: "fisicaAtiva", rotulo: "Física" },
    { chave: "cabeloFisicaAtiva", rotulo: "Cabelo" },
    { chave: "ventoAtivo", rotulo: "Vento" },
    { chave: "respiracaoAtiva", rotulo: "Respiração" },
    { chave: "olhoOlharAtivo", rotulo: "Olhar mouse" },
    { chave: "olhoPiscadaAtiva", rotulo: "Piscada" },
    { chave: "guias", rotulo: "Ossos" },
    { chave: "vetores", rotulo: "Vetores" },
    { chave: "grade", rotulo: "Grade" },
    { chave: "mostrarChao", rotulo: "Chão" },
    { chave: "ikPernasAtivo", rotulo: "IK pernas" },
    { chave: "ikBracosAtivo", rotulo: "IK braços" },
  ];

  const gridChecks = document.createElement("div");
  gridChecks.className = "laboratorio-seios__checks";
  for (const op of opcoesBool) {
    const label = document.createElement("label");
    label.className = "laboratorio-seios__check";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(params[op.chave]);
    input.dataset.param = op.chave;
    input.addEventListener("change", () => aoMudar(op.chave, input.checked));
    const span = document.createElement("span");
    span.textContent = op.rotulo;
    label.append(input, span);
    gridChecks.appendChild(label);
  }
  toggles.appendChild(gridChecks);
  rodape.appendChild(toggles);

  const acoes = document.createElement("fieldset");
  acoes.className = "laboratorio-seios__grupo laboratorio-seios__grupo--compacto";
  const legA = document.createElement("legend");
  legA.textContent = "Ações";
  acoes.appendChild(legA);

  const grid = document.createElement("div");
  grid.className = "laboratorio-seios__acoes";
  const botoes = [
    { rotulo: "Boing ↑↓", acao: "boing" },
    { rotulo: "Impulso", acao: "impulso" },
    { rotulo: "Rajada", acao: "rajada" },
    { rotulo: "Piscar", acao: "piscar" },
    { rotulo: "Reset física", acao: "reset-fisica" },
    { rotulo: "Espelhar D", acao: "espelhar-d" },
    { rotulo: "Exportar", acao: "exportar" },
    { rotulo: "Layout FLA", acao: "layout-fla" },
    { rotulo: "Defaults", acao: "defaults" },
  ];
  for (const b of botoes) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "laboratorio-seios__botao";
    btn.textContent = b.rotulo;
    btn.dataset.acao = b.acao;
    grid.appendChild(btn);
  }
  acoes.appendChild(grid);
  rodape.appendChild(acoes);
  frag.appendChild(rodape);

  painel.replaceChildren(frag);
  painel.classList.add("laboratorio-seios__painel--organizado");

  /** @param {HTMLDetailsElement} alvo */
  function garantirLazy(alvo) {
    const corpo = alvo.querySelector(".laboratorio-seios__secao-corpo");
    if (!(corpo instanceof HTMLElement) || corpo.dataset.lazy !== "1") return;
    const id = alvo.dataset.secao;
    const secao = SECOES_PAINEL.find((s) => s.id === id);
    if (!secao) return;
    const atuais = obterParams();
    corpo.replaceChildren(montarConteudoSecao(secao, atuais, aoMudar));
    corpo.dataset.lazy = "0";
  }

  // Uma seção aberta por vez + lazy mount
  for (const d of detailsSecoes) {
    d.addEventListener("toggle", () => {
      if (!d.open) return;
      garantirLazy(d);
      for (const outro of detailsSecoes) {
        if (outro !== d && outro.open) outro.open = false;
      }
      const chip = nav.querySelector(`[data-ir-secao="${d.dataset.secao}"]`);
      for (const c of nav.querySelectorAll(".laboratorio-seios__chip")) {
        c.classList.toggle(
          "laboratorio-seios__chip--ativo",
          c === chip,
        );
      }
      d.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  // Chip ativo inicial
  const aberta = detailsSecoes.find((d) => d.open) || detailsSecoes[0];
  if (aberta) {
    garantirLazy(aberta);
    const chip = nav.querySelector(`[data-ir-secao="${aberta.dataset.secao}"]`);
    chip?.classList.add("laboratorio-seios__chip--ativo");
  }

  nav.addEventListener("click", (ev) => {
    const btn = ev.target instanceof Element
      ? ev.target.closest("[data-ir-secao]")
      : null;
    if (!(btn instanceof HTMLElement)) return;
    const id = btn.dataset.irSecao;
    const alvo = lista.querySelector(`details[data-secao="${id}"]`);
    if (!(alvo instanceof HTMLDetailsElement)) return;
    alvo.open = true;
    garantirLazy(alvo);
  });

  busca.addEventListener("input", () => {
    const q = busca.value.trim().toLowerCase();
    for (const d of detailsSecoes) {
      const hit = !q || (d.dataset.filtro || "").includes(q);
      d.hidden = !hit;
      if (hit && q) {
        // Abre e monta seções que batem no filtro
        if (!d.open) d.open = true;
        garantirLazy(d);
        for (const peca of d.querySelectorAll(".laboratorio-seios__peca")) {
          if (!(peca instanceof HTMLElement)) continue;
          const gid = (peca.dataset.grupoId || "").toLowerCase();
          const titulo =
            peca.querySelector("summary")?.textContent?.toLowerCase() || "";
          peca.hidden = Boolean(q) && !gid.includes(q) && !titulo.includes(q);
        }
      } else if (!q) {
        for (const peca of d.querySelectorAll(".laboratorio-seios__peca")) {
          if (peca instanceof HTMLElement) peca.hidden = false;
        }
      }
    }
  });

  painel.addEventListener("click", (ev) => {
    const alvo = ev.target;
    if (!(alvo instanceof HTMLElement)) return;
    const acao = alvo.closest("[data-acao]");
    if (!acao) return;
    aoMudar("__acao", acao.getAttribute("data-acao"));
  });
}

/**
 * @param {HTMLElement} painel
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 */
export function sincronizarControles(painel, params) {
  for (const input of painel.querySelectorAll("input[data-param]")) {
    if (!(input instanceof HTMLInputElement)) continue;
    const chave = input.dataset.param;
    if (!chave) continue;
    const valor = obterValorParam(params, chave);
    if (input.type === "checkbox") {
      input.checked = Boolean(valor);
      continue;
    }
    if (valor == null) continue;
    if (input.type === "color") {
      const hex = String(valor).toUpperCase();
      if (input.value.toUpperCase() === hex) continue;
      input.value = hex;
      const outCor = painel.querySelector(`output[data-param-valor="${chave}"]`);
      if (outCor instanceof HTMLOutputElement) outCor.textContent = hex;
      continue;
    }
    if (input.value === String(valor)) continue;
    input.value = String(valor);
    const out = painel.querySelector(`output[data-param-valor="${chave}"]`);
    if (out instanceof HTMLOutputElement) {
      const def = MAPA_DEFS_CONTROLE.get(chave);
      if (def) out.textContent = formatarValorControle(def, Number(valor));
    }
  }
}

/** @returns {import("./params.js").ParamsLaboratorioSeios} */
export function obterDefaults() {
  return criarParamsPadrao();
}
