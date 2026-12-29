import { resultadoAbortado } from "./fluxo.js";

/**
 * Camp: choose a food card from the hand to restore full HP.
 */
export class InterfaceAcampamento {
  #overlay;
  #tituloEl;
  #textoEl;
  #listaEl;
  #botaoCancelar;
  #resolvendo = null;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#tituloEl = overlayEl?.querySelector("[data-acampamento-titulo]");
    this.#textoEl = overlayEl?.querySelector("[data-acampamento-texto]");
    this.#listaEl = overlayEl?.querySelector("[data-acampamento-lista]");
    this.#botaoCancelar = overlayEl?.querySelector("[data-acampamento-cancelar]");

    this.#botaoCancelar?.addEventListener("click", () =>
      this.#resolver(resultadoAbortado())
    );
  }

  get estaAtiva() {
    return Boolean(this.#resolvendo);
  }

  serializar() {
    if (!this.#resolvendo) return null;
    return { tipo: "acampamento" };
  }

  abortar() {
    if (!this.#resolvendo) {
      this.#fechar();
      return;
    }
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#fechar();
    resolver(resultadoAbortado());
  }

  /**
   * @param {object[]} cartasComida
   * @returns {Promise<object | { abortado: true }>} carta escolhida
   */
  async pedir(cartasComida = []) {
    if (!this.#overlay) return resultadoAbortado();
    if (this.#resolvendo) this.abortar();

    if (this.#tituloEl) this.#tituloEl.textContent = "Camp";
    if (this.#textoEl) {
      this.#textoEl.textContent =
        "Cook one food card from your hand to restore full HP.";
    }

    if (this.#listaEl) {
      this.#listaEl.replaceChildren(
        ...cartasComida.map((carta) => this.#criarBotaoComida(carta))
      );
    }

    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
    });
    const foco =
      this.#listaEl?.querySelector("button") || this.#botaoCancelar;
    foco?.focus();

    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  #criarBotaoComida(carta) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "acampamento__opcao";
    botao.dataset.cartaId = carta.id;

    if (carta.arte) {
      const img = document.createElement("img");
      img.className = "acampamento__opcao-arte";
      img.src = carta.arte;
      img.alt = "";
      img.decoding = "async";
      img.draggable = false;
      botao.appendChild(img);
    }

    const nome = document.createElement("span");
    nome.className = "acampamento__opcao-nome";
    nome.textContent = carta.nome || "Food";
    botao.appendChild(nome);

    botao.addEventListener("click", () => this.#resolver(carta));
    return botao;
  }

  #resolver(resultado) {
    if (!this.#resolvendo) return;
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#fechar();
    resolver(resultado);
  }

  #fechar() {
    this.#overlay?.classList.remove("esta-visivel");
    this.#overlay?.setAttribute("aria-hidden", "true");
    if (this.#overlay) this.#overlay.hidden = true;
    this.#listaEl?.replaceChildren();
  }
}
