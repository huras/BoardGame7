import {
  apagarSave,
  encontrarSavePorNome,
  formatarDataSave,
  listarSaves,
} from "./persistencia.js";
import { listarSagas, obterSaga } from "./sagas/index.js";

/**
 * Age of Empires-style start / pause / save / load.
 */
export class InterfaceSaves {
  #overlay;
  #tituloEl;
  #campoNome;
  #listaEl;
  #vazioEl;
  #botaoPrincipal;
  #botaoApagar;
  #botaoCancelar;
  #confirmacaoEl;
  #confirmacaoTextoEl;
  #subtituloEl;
  #vistas = {};
  #modo = "inicio";
  #origem = "inicio";
  #selecionadoId = null;
  #podeSalvar = true;
  #resolvendo = null;
  #aguardandoConfirmacao = null;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#tituloEl = overlayEl.querySelector("[data-saves-titulo]");
    this.#campoNome = overlayEl.querySelector("[data-saves-nome]");
    this.#listaEl = overlayEl.querySelector("[data-saves-lista]");
    this.#vazioEl = overlayEl.querySelector("[data-saves-vazio]");
    this.#botaoPrincipal = overlayEl.querySelector("[data-saves-principal]");
    this.#botaoApagar = overlayEl.querySelector("[data-saves-apagar]");
    this.#botaoCancelar = overlayEl.querySelector("[data-saves-cancelar]");
    this.#confirmacaoEl = overlayEl.querySelector("[data-saves-confirmacao]");
    this.#confirmacaoTextoEl = overlayEl.querySelector(
      "[data-saves-confirmacao-texto]"
    );
    this.#subtituloEl = overlayEl.querySelector("[data-saves-subtitulo]");

    this.#vistas = {
      inicio: overlayEl.querySelector('[data-saves-vista="inicio"]'),
      saga: overlayEl.querySelector('[data-saves-vista="saga"]'),
      menu: overlayEl.querySelector('[data-saves-vista="menu"]'),
      arquivos: overlayEl.querySelector('[data-saves-vista="arquivos"]'),
    };

    overlayEl
      .querySelector("[data-saves-novo]")
      ?.addEventListener("click", () => this.#abrirSagas());
    overlayEl
      .querySelector("[data-saves-saga-voltar]")
      ?.addEventListener("click", () => {
        this.#mostrarVista("inicio");
        this.#atualizarBotaoLoadInicio();
        this.#focarVista("inicio");
      });
    overlayEl
      .querySelector("[data-saves-carregar-inicio]")
      ?.addEventListener("click", () => this.#abrirArquivos("carregar"));
    overlayEl
      .querySelector("[data-saves-continuar]")
      ?.addEventListener("click", () => this.#resolver({ acao: "continuar" }));
    overlayEl
      .querySelector("[data-saves-abrir-salvar]")
      ?.addEventListener("click", () => this.#abrirArquivos("salvar"));
    overlayEl
      .querySelector("[data-saves-abrir-carregar]")
      ?.addEventListener("click", () => this.#abrirArquivos("carregar"));

    this.#botaoPrincipal?.addEventListener("click", () => this.#confirmarArquivo());
    this.#botaoApagar?.addEventListener("click", () => this.#pedirApagar());
    this.#botaoCancelar?.addEventListener("click", () => this.#cancelarArquivos());
    this.#campoNome?.addEventListener("input", () => this.#aoDigitarNome());
    this.#campoNome?.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter") {
        evento.preventDefault();
        this.#confirmarArquivo();
      }
    });

    overlayEl
      .querySelector("[data-saves-confirmar-sim]")
      ?.addEventListener("click", () => this.#resolverConfirmacao(true));
    overlayEl
      .querySelector("[data-saves-confirmar-nao]")
      ?.addEventListener("click", () => this.#resolverConfirmacao(false));

    overlayEl.addEventListener("keydown", (evento) => {
      if (evento.key !== "Escape") return;
      evento.preventDefault();
      if (this.#aguardandoConfirmacao) {
        this.#resolverConfirmacao(false);
        return;
      }
      if (this.#modo === "saga") {
        this.#mostrarVista("inicio");
        this.#atualizarBotaoLoadInicio();
        this.#focarVista("inicio");
        return;
      }
      if (this.#modo === "menu") {
        this.#resolver({ acao: "continuar" });
        return;
      }
      if (this.#modo === "salvar" || this.#modo === "carregar") {
        this.#cancelarArquivos();
      }
    });
  }

  /** @returns {Promise<{ acao: "novo", sagaId: string } | { acao: "carregar", id: string }>} */
  async mostrarInicio() {
    this.#origem = "inicio";
    this.#podeSalvar = false;
    this.#atualizarBotaoLoadInicio();
    return this.#abrir("inicio");
  }

  /**
   * @param {{ podeSalvar?: boolean, nomeSugerido?: string }} [opcoes]
   * @returns {Promise<
   *   | { acao: "continuar" }
   *   | { acao: "salvar", nome: string }
   *   | { acao: "carregar", id: string }
   * >}
   */
  async mostrarMenu({ podeSalvar = true, nomeSugerido = "" } = {}) {
    this.#origem = "menu";
    this.#podeSalvar = podeSalvar;
    this.#nomeSugerido = nomeSugerido;
    const botaoSalvar = this.#overlay.querySelector("[data-saves-abrir-salvar]");
    if (botaoSalvar) {
      botaoSalvar.disabled = !podeSalvar;
      botaoSalvar.hidden = false;
    }
    return this.#abrir("menu");
  }

  #nomeSugerido = "";

  #abrir(vista) {
    if (this.#resolvendo) {
      this.#resolver({ acao: "continuar" });
    }

    this.#selecionadoId = null;
    this.#mostrarVista(vista);
    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
      this.#focarVista(vista);
    });

    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  #mostrarVista(vista) {
    this.#modo = vista;
    const arquivos = vista === "salvar" || vista === "carregar";
    if (this.#vistas.inicio) this.#vistas.inicio.hidden = vista !== "inicio";
    if (this.#vistas.saga) this.#vistas.saga.hidden = vista !== "saga";
    if (this.#vistas.menu) this.#vistas.menu.hidden = vista !== "menu";
    if (this.#vistas.arquivos) this.#vistas.arquivos.hidden = !arquivos;

    this.#overlay
      .querySelector(".saves__painel")
      ?.classList.toggle("saves__painel--sagas", vista === "saga");

    if (this.#subtituloEl) {
      this.#subtituloEl.hidden = vista !== "inicio" && vista !== "saga";
    }

    if (vista === "saga") {
      if (this.#tituloEl) this.#tituloEl.textContent = "Escolha a saga";
      if (this.#subtituloEl) {
        this.#subtituloEl.hidden = false;
        this.#subtituloEl.textContent = "Cada saga é um mundo, um elenco e um rito.";
      }
      this.#renderizarSagas();
    } else if (arquivos) {
      this.#prepararArquivos(vista);
    } else if (this.#tituloEl) {
      this.#tituloEl.textContent =
        vista === "menu" ? "Menu do jogo" : "BoardGame7";
      if (this.#subtituloEl && vista === "inicio") {
        this.#subtituloEl.textContent = "Escolha como começar";
      }
    }

    this.#ocultarConfirmacao();
  }

  #focarVista(vista) {
    if (vista === "inicio") {
      this.#overlay.querySelector("[data-saves-novo]")?.focus();
      return;
    }
    if (vista === "saga") {
      this.#overlay.querySelector("[data-saves-saga]")?.focus();
      return;
    }
    if (vista === "menu") {
      this.#overlay.querySelector("[data-saves-continuar]")?.focus();
      return;
    }
    if (vista === "salvar") {
      this.#campoNome?.focus();
      this.#campoNome?.select();
      return;
    }
    this.#botaoPrincipal?.focus();
  }

  #abrirSagas() {
    this.#mostrarVista("saga");
    this.#focarVista("saga");
  }

  #renderizarSagas() {
    const lista = this.#overlay.querySelector("[data-saves-sagas]");
    if (!lista) return;
    lista.replaceChildren();

    for (const saga of listarSagas()) {
      const cartao = document.createElement("button");
      cartao.type = "button";
      cartao.className = "saves__saga";
      cartao.dataset.savesSaga = saga.id;

      const capa = document.createElement("span");
      capa.className = "saves__saga-capa";
      capa.style.backgroundImage = `url("${saga.capa}")`;
      capa.setAttribute("aria-hidden", "true");

      const corpo = document.createElement("span");
      corpo.className = "saves__saga-corpo";

      if (saga.selo) {
        const selo = document.createElement("span");
        selo.className = "saves__saga-selo";
        selo.textContent = saga.selo;
        corpo.appendChild(selo);
      }

      const nome = document.createElement("span");
      nome.className = "saves__saga-nome";
      nome.textContent = saga.nome;

      const sub = document.createElement("span");
      sub.className = "saves__saga-sub";
      sub.textContent = saga.subtitulo;

      const sinopse = document.createElement("span");
      sinopse.className = "saves__saga-sinopse";
      sinopse.textContent = saga.sinopse;

      corpo.append(nome, sub, sinopse);
      cartao.append(capa, corpo);
      cartao.addEventListener("click", () => {
        this.#resolver({ acao: "novo", sagaId: saga.id });
      });
      lista.appendChild(cartao);
    }
  }

  #abrirArquivos(modo) {
    if (modo === "salvar" && !this.#podeSalvar) return;
    this.#mostrarVista(modo);
    this.#focarVista(modo);
  }

  #prepararArquivos(modo) {
    const salvando = modo === "salvar";
    if (this.#tituloEl) {
      this.#tituloEl.textContent = salvando ? "Salvar jogo" : "Carregar jogo";
    }
    if (this.#campoNome) {
      this.#campoNome.hidden = !salvando;
      this.#campoNome.closest(".saves__campo")?.toggleAttribute(
        "hidden",
        !salvando
      );
      if (salvando) {
        this.#campoNome.value = this.#nomeSugerido || this.#campoNome.value || "";
      }
    }
    if (this.#botaoPrincipal) {
      this.#botaoPrincipal.textContent = salvando ? "Salvar" : "Carregar";
      this.#botaoPrincipal.disabled = salvando
        ? !nomeLimpoLocal(this.#campoNome?.value)
        : true;
    }
    this.#renderizarLista();
    this.#atualizarBotoesArquivo();
  }

  #renderizarLista() {
    const saves = listarSaves();
    this.#listaEl?.replaceChildren();

    if (this.#vazioEl) this.#vazioEl.hidden = saves.length > 0;
    if (!this.#listaEl) return;

    for (const save of saves) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "saves__item";
      item.dataset.saveId = save.id;
      if (save.id === this.#selecionadoId) {
        item.classList.add("esta-selecionado");
      }

      const nome = document.createElement("span");
      nome.className = "saves__item-nome";
      nome.textContent = save.nome || "Sem nome";

      const resumo = document.createElement("span");
      resumo.className = "saves__item-resumo";
      const saga = obterSaga(save.sagaId || save.snapshot?.sagaId);
      const trecho = save.resumo || "";
      resumo.textContent = saga?.nome
        ? `${saga.nome} · ${trecho}`
        : trecho;

      const data = document.createElement("span");
      data.className = "saves__item-data";
      data.textContent = formatarDataSave(save.atualizadoEm);

      item.append(nome, resumo, data);
      item.addEventListener("click", () => this.#selecionarSave(save));
      item.addEventListener("dblclick", () => {
        this.#selecionarSave(save);
        this.#confirmarArquivo();
      });
      this.#listaEl.appendChild(item);
    }
  }

  #selecionarSave(save) {
    this.#selecionadoId = save.id;
    if (this.#modo === "salvar" && this.#campoNome) {
      this.#campoNome.value = save.nome || "";
    }
    this.#renderizarLista();
    this.#atualizarBotoesArquivo();
  }

  #aoDigitarNome() {
    if (this.#modo !== "salvar") return;
    const nome = nomeLimpoLocal(this.#campoNome?.value);
    const existente = encontrarSavePorNome(nome);
    this.#selecionadoId = existente?.id || null;
    this.#renderizarLista();
    this.#atualizarBotoesArquivo();
  }

  #atualizarBotoesArquivo() {
    const salvando = this.#modo === "salvar";
    const nome = nomeLimpoLocal(this.#campoNome?.value);
    if (this.#botaoPrincipal) {
      this.#botaoPrincipal.disabled = salvando
        ? !nome
        : !this.#selecionadoId;
    }
    if (this.#botaoApagar) {
      this.#botaoApagar.disabled = !this.#selecionadoId;
    }
  }

  #atualizarBotaoLoadInicio() {
    const botao = this.#overlay.querySelector("[data-saves-carregar-inicio]");
    if (botao) botao.disabled = listarSaves().length === 0;
  }

  async #confirmarArquivo() {
    if (this.#modo === "salvar") {
      const nome = nomeLimpoLocal(this.#campoNome?.value);
      if (!nome) return;
      const existente = encontrarSavePorNome(nome);
      if (existente) {
        const ok = await this.#confirmar(
          `Já existe um save chamado “${existente.nome}”. Sobrescrever?`
        );
        if (!ok) return;
      }
      this.#resolver({ acao: "salvar", nome });
      return;
    }

    if (!this.#selecionadoId) return;
    this.#resolver({ acao: "carregar", id: this.#selecionadoId });
  }

  async #pedirApagar() {
    if (!this.#selecionadoId) return;
    const save = listarSaves().find((s) => s.id === this.#selecionadoId);
    const ok = await this.#confirmar(
      `Apagar “${save?.nome || "este save"}”? Isso não tem volta.`
    );
    if (!ok) return;
    apagarSave(this.#selecionadoId);
    this.#selecionadoId = null;
    if (this.#modo === "salvar" && this.#campoNome && save?.nome) {
      if (nomeLimpoLocal(this.#campoNome.value) === save.nome) {
        this.#campoNome.value = this.#nomeSugerido || "";
      }
    }
    this.#atualizarBotaoLoadInicio();
    this.#renderizarLista();
    this.#atualizarBotoesArquivo();
  }

  #cancelarArquivos() {
    if (this.#origem === "inicio") {
      this.#mostrarVista("inicio");
      this.#atualizarBotaoLoadInicio();
      this.#focarVista("inicio");
      return;
    }
    this.#mostrarVista("menu");
    this.#focarVista("menu");
  }

  #confirmar(texto) {
    if (this.#aguardandoConfirmacao) {
      this.#resolverConfirmacao(false);
    }
    if (this.#confirmacaoTextoEl) this.#confirmacaoTextoEl.textContent = texto;
    if (this.#confirmacaoEl) this.#confirmacaoEl.hidden = false;
    this.#overlay
      .querySelector("[data-saves-confirmar-nao]")
      ?.focus();

    return new Promise((resolver) => {
      this.#aguardandoConfirmacao = resolver;
    });
  }

  #resolverConfirmacao(ok) {
    if (!this.#aguardandoConfirmacao) return;
    const resolver = this.#aguardandoConfirmacao;
    this.#aguardandoConfirmacao = null;
    this.#ocultarConfirmacao();
    resolver(ok);
  }

  #ocultarConfirmacao() {
    if (this.#confirmacaoEl) this.#confirmacaoEl.hidden = true;
  }

  #resolver(resultado) {
    if (!this.#resolvendo) return;
    if (this.#aguardandoConfirmacao) this.#resolverConfirmacao(false);
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#overlay.classList.remove("esta-visivel");
    this.#overlay.setAttribute("aria-hidden", "true");
    this.#overlay.hidden = true;
    resolver(resultado);
  }
}

function nomeLimpoLocal(nome) {
  return String(nome || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}
