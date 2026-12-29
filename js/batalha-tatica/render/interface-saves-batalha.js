import {
  apagarSlotBatalha,
  formatarDataSlot,
  gravarSlotBatalha,
  listarSlotsBatalha,
  marcarSlotUsado,
  obterSlotBatalha,
  sugerirNomeSaveBatalha,
} from "../persistencia/persistencia-batalha.js";

/**
 * Overlay Salvar / Carregar — slots ilimitados, overwrite, badge Último.
 * @param {HTMLElement} raiz
 * @param {{
 *   coletarSnapshot: () => { snapshot: object, resumo: string, nomeSugerido: string },
 *   aoCarregarSnapshot: (snapshot: object) => Promise<void> | void,
 * }} callbacks
 */
export function criarInterfaceSavesBatalha(raiz, callbacks) {
  const overlay = document.createElement("div");
  overlay.className = "bt-saves";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "bt-saves-titulo");
  overlay.innerHTML = `
    <div class="bt-saves-fundo" data-saves-fundo></div>
    <div class="bt-saves-painel">
      <header class="bt-saves-cabecalho">
        <h2 class="bt-saves-titulo" id="bt-saves-titulo" data-saves-titulo>Saves</h2>
        <button type="button" class="bt-saves-fechar" data-saves-fechar aria-label="Fechar">×</button>
      </header>
      <p class="bt-saves-sub" data-saves-sub></p>
      <div class="bt-saves-campo" data-saves-campo-wrap>
        <label class="bt-saves-label" for="bt-saves-nome">Nome do save</label>
        <input id="bt-saves-nome" class="bt-saves-nome" data-saves-nome type="text" maxlength="80" autocomplete="off" />
      </div>
      <div class="bt-saves-lista" data-saves-lista role="listbox" aria-label="Slots de save"></div>
      <p class="bt-saves-vazio" data-saves-vazio hidden>Nenhum save ainda.</p>
      <p class="bt-saves-erro" data-saves-erro hidden></p>
      <div class="bt-saves-confirmacao" data-saves-confirmacao hidden>
        <p class="bt-saves-confirmacao-texto" data-saves-confirmacao-texto></p>
        <div class="bt-saves-confirmacao-acoes">
          <button type="button" class="bt-botao" data-saves-confirmacao-nao>Cancelar</button>
          <button type="button" class="bt-botao perigo" data-saves-confirmacao-sim>Confirmar</button>
        </div>
      </div>
      <footer class="bt-saves-acoes">
        <button type="button" class="bt-botao" data-saves-apagar disabled>Apagar</button>
        <button type="button" class="bt-botao" data-saves-cancelar>Cancelar</button>
        <button type="button" class="bt-botao primario" data-saves-principal disabled>Salvar</button>
      </footer>
    </div>
  `;
  raiz.appendChild(overlay);

  const el = {
    overlay,
    titulo: overlay.querySelector("[data-saves-titulo]"),
    sub: overlay.querySelector("[data-saves-sub]"),
    campoWrap: overlay.querySelector("[data-saves-campo-wrap]"),
    nome: overlay.querySelector("[data-saves-nome]"),
    lista: overlay.querySelector("[data-saves-lista]"),
    vazio: overlay.querySelector("[data-saves-vazio]"),
    erro: overlay.querySelector("[data-saves-erro]"),
    confirmacao: overlay.querySelector("[data-saves-confirmacao]"),
    confirmacaoTexto: overlay.querySelector("[data-saves-confirmacao-texto]"),
    btnFechar: overlay.querySelector("[data-saves-fechar]"),
    btnApagar: overlay.querySelector("[data-saves-apagar]"),
    btnCancelar: overlay.querySelector("[data-saves-cancelar]"),
    btnPrincipal: overlay.querySelector("[data-saves-principal]"),
    btnConfNao: overlay.querySelector("[data-saves-confirmacao-nao]"),
    btnConfSim: overlay.querySelector("[data-saves-confirmacao-sim]"),
    fundo: overlay.querySelector("[data-saves-fundo]"),
  };

  /** @type {"salvar" | "carregar" | null} */
  let modo = null;
  /** @type {string | null} */
  let selecionadoId = null;
  /** @type {"novo" | string | null} */
  let selecao = null;
  let ultimoSlotId = null;
  /** @type {object[]} */
  let slots = [];
  let ocupado = false;
  /** @type {null | { texto: string, aoSim: () => void }} */
  let pendenteConfirmacao = null;

  function mostrarErro(msg) {
    el.erro.hidden = !msg;
    el.erro.textContent = msg || "";
  }

  function definirOcupado(v) {
    ocupado = v;
    overlay.classList.toggle("esta-ocupado", v);
    el.btnPrincipal.disabled = v || !podeConfirmar();
    el.btnApagar.disabled = v || !selecionadoId || selecao === "novo";
  }

  function ocultarConfirmacao() {
    pendenteConfirmacao = null;
    el.confirmacao.hidden = true;
  }

  function pedirConfirmacao(texto, aoSim) {
    pendenteConfirmacao = { texto, aoSim };
    el.confirmacaoTexto.textContent = texto;
    el.confirmacao.hidden = false;
  }

  function podeConfirmar() {
    if (modo === "salvar") {
      if (selecao === "novo") return Boolean(el.nome.value.trim());
      return Boolean(selecionadoId);
    }
    if (modo === "carregar") return Boolean(selecionadoId);
    return false;
  }

  function atualizarPrincipal() {
    if (modo === "salvar") {
      el.btnPrincipal.textContent =
        selecao && selecao !== "novo" ? "Sobrescrever" : "Salvar novo";
    } else {
      el.btnPrincipal.textContent = "Carregar";
    }
    el.btnPrincipal.disabled = ocupado || !podeConfirmar();
    el.btnApagar.disabled = ocupado || !selecionadoId || selecao === "novo";
  }

  function renderLista() {
    el.lista.innerHTML = "";
    if (modo === "salvar") {
      const novo = document.createElement("button");
      novo.type = "button";
      novo.className = "bt-saves-item";
      novo.setAttribute("role", "option");
      novo.dataset.id = "novo";
      if (selecao === "novo") novo.classList.add("esta-selecionado");
      novo.innerHTML = `
        <span class="bt-saves-item-nome">+ Novo save</span>
        <span class="bt-saves-item-meta">Cria um slot novo</span>
      `;
      novo.addEventListener("click", () => selecionar("novo"));
      el.lista.appendChild(novo);
    }

    for (const slot of slots) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bt-saves-item";
      btn.setAttribute("role", "option");
      btn.dataset.id = slot.id;
      if (selecionadoId === slot.id) btn.classList.add("esta-selecionado");
      const badge =
        slot.id === ultimoSlotId
          ? `<span class="bt-saves-badge">Último</span>`
          : "";
      btn.innerHTML = `
        <span class="bt-saves-item-topo">
          <span class="bt-saves-item-nome">${escapar(slot.nome)}</span>
          ${badge}
        </span>
        <span class="bt-saves-item-meta">${escapar(slot.resumo || "")}</span>
        <span class="bt-saves-item-data">${escapar(formatarDataSlot(slot.atualizadoEm || slot.usadoEm))}</span>
      `;
      btn.addEventListener("click", () => selecionar(slot.id));
      el.lista.appendChild(btn);
    }

    const vazio = slots.length === 0 && modo === "carregar";
    el.vazio.hidden = !vazio;
  }

  function escapar(txt) {
    return String(txt)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function selecionar(id) {
    if (ocupado) return;
    ocultarConfirmacao();
    mostrarErro("");
    if (id === "novo") {
      selecao = "novo";
      selecionadoId = null;
      el.campoWrap.hidden = false;
      if (!el.nome.value.trim()) {
        const info = callbacks.coletarSnapshot?.();
        el.nome.value = info?.nomeSugerido || sugerirNomeSaveBatalha();
      }
    } else {
      selecao = id;
      selecionadoId = id;
      const slot = slots.find((s) => s.id === id);
      if (modo === "salvar") {
        el.campoWrap.hidden = false;
        el.nome.value = slot?.nome || "";
      } else {
        el.campoWrap.hidden = true;
      }
    }
    renderLista();
    atualizarPrincipal();
  }

  async function refrescarSlots() {
    const dados = await listarSlotsBatalha();
    slots = dados.slots;
    ultimoSlotId = dados.ultimoSlotId;
    renderLista();
    atualizarPrincipal();
  }

  async function abrir(novoModo) {
    modo = novoModo;
    selecao = null;
    selecionadoId = null;
    mostrarErro("");
    ocultarConfirmacao();
    el.titulo.textContent = novoModo === "salvar" ? "Salvar" : "Carregar";
    el.sub.textContent =
      novoModo === "salvar"
        ? "Escolha um slot para sobrescrever ou crie um novo."
        : "Escolha um save. O último usado aparece marcado.";
    el.campoWrap.hidden = novoModo !== "salvar";
    el.nome.value = "";
    overlay.hidden = false;
    overlay.classList.add("esta-visivel");
    definirOcupado(true);
    try {
      await refrescarSlots();
      if (novoModo === "salvar") {
        selecionar("novo");
        el.nome.focus();
        el.nome.select();
      } else if (ultimoSlotId && slots.some((s) => s.id === ultimoSlotId)) {
        selecionar(ultimoSlotId);
      } else if (slots[0]) {
        selecionar(slots[0].id);
      } else {
        atualizarPrincipal();
      }
    } catch (erro) {
      mostrarErro(erro?.message || "Não deu para listar os saves.");
    } finally {
      definirOcupado(false);
      atualizarPrincipal();
    }
  }

  /**
   * @param {{ forcar?: boolean }} [opcoes]
   */
  function fechar(opcoes = {}) {
    if (ocupado && !opcoes.forcar) return;
    ocultarConfirmacao();
    modo = null;
    overlay.hidden = true;
    overlay.classList.remove("esta-visivel");
    overlay.classList.remove("esta-ocupado");
    ocupado = false;
  }

  async function executarSalvar() {
    const info = callbacks.coletarSnapshot();
    const nome =
      selecao === "novo"
        ? el.nome.value.trim()
        : el.nome.value.trim() || slots.find((s) => s.id === selecionadoId)?.nome;
    const id = selecao === "novo" ? null : selecionadoId;
    definirOcupado(true);
    mostrarErro("");
    try {
      const gravado = await gravarSlotBatalha({
        id,
        nome,
        snapshot: info.snapshot,
        resumo: info.resumo,
      });
      await refrescarSlots();
      if (gravado?.id) selecionar(gravado.id);
      fechar({ forcar: true });
    } catch (erro) {
      mostrarErro(erro?.message || "Falha ao salvar.");
      definirOcupado(false);
      atualizarPrincipal();
    }
  }

  async function executarCarregar() {
    if (!selecionadoId) return;
    definirOcupado(true);
    mostrarErro("");
    try {
      const slot = await obterSlotBatalha(selecionadoId);
      if (!slot?.snapshot) throw new Error("Save não encontrado.");
      await callbacks.aoCarregarSnapshot(slot.snapshot);
      await marcarSlotUsado(selecionadoId);
      fechar({ forcar: true });
    } catch (erro) {
      mostrarErro(erro?.message || "Falha ao carregar.");
      definirOcupado(false);
      atualizarPrincipal();
    }
  }

  function aoPrincipal() {
    if (ocupado || !podeConfirmar()) return;
    if (modo === "salvar") {
      if (selecao && selecao !== "novo") {
        const slot = slots.find((s) => s.id === selecionadoId);
        pedirConfirmacao(
          `Sobrescrever “${slot?.nome || "save"}”?`,
          () => void executarSalvar(),
        );
        return;
      }
      void executarSalvar();
      return;
    }
    if (modo === "carregar") {
      const slot = slots.find((s) => s.id === selecionadoId);
      pedirConfirmacao(
        `Carregar “${slot?.nome || "save"}”? O progresso atual em memória será substituído.`,
        () => void executarCarregar(),
      );
    }
  }

  function aoApagar() {
    if (!selecionadoId || ocupado) return;
    const slot = slots.find((s) => s.id === selecionadoId);
    pedirConfirmacao(`Apagar “${slot?.nome || "save"}”?`, async () => {
      definirOcupado(true);
      try {
        await apagarSlotBatalha(selecionadoId);
        selecionadoId = null;
        selecao = modo === "salvar" ? "novo" : null;
        await refrescarSlots();
        if (modo === "salvar") selecionar("novo");
        else if (slots[0]) selecionar(slots[0].id);
      } catch (erro) {
        mostrarErro(erro?.message || "Falha ao apagar.");
      } finally {
        definirOcupado(false);
        atualizarPrincipal();
      }
    });
  }

  el.btnFechar.addEventListener("click", () => fechar());
  el.btnCancelar.addEventListener("click", () => fechar());
  el.fundo.addEventListener("click", () => fechar());
  el.btnPrincipal.addEventListener("click", () => aoPrincipal());
  el.btnApagar.addEventListener("click", () => aoApagar());
  el.btnConfNao.addEventListener("click", () => ocultarConfirmacao());
  el.btnConfSim.addEventListener("click", () => {
    const fn = pendenteConfirmacao?.aoSim;
    ocultarConfirmacao();
    fn?.();
  });
  el.nome.addEventListener("input", () => atualizarPrincipal());

  function aoTecla(ev) {
    if (overlay.hidden) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      if (!el.confirmacao.hidden) ocultarConfirmacao();
      else fechar();
    }
  }
  document.addEventListener("keydown", aoTecla);

  /**
   * Resolve quando o overlay fecha (útil no prompt entre capítulos).
   * @returns {Promise<void>}
   */
  function aguardarFechar() {
    if (overlay.hidden) return Promise.resolve();
    return new Promise((resolver) => {
      const obs = new MutationObserver(() => {
        if (overlay.hidden) {
          obs.disconnect();
          resolver();
        }
      });
      obs.observe(overlay, { attributes: true, attributeFilter: ["hidden"] });
    });
  }

  return {
    abrirSalvar: () => abrir("salvar"),
    abrirCarregar: () => abrir("carregar"),
    fechar,
    estaAberto: () => !overlay.hidden,
    aguardarFechar,
  };
}
