import { resultadoAbortado } from "./fluxo.js";

/**
 * Modal simples: confirmar viagem para zona vizinha.
 */
export class InterfaceConfirmacaoViagem {
  #overlay;
  #tituloEl;
  #textoEl;
  #botaoSim;
  #botaoNao;
  #resolvendo = null;
  #aoTecla = null;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#tituloEl = overlayEl?.querySelector("[data-viagem-titulo]");
    this.#textoEl = overlayEl?.querySelector("[data-viagem-texto]");
    this.#botaoSim = overlayEl?.querySelector("[data-viagem-confirmar]");
    this.#botaoNao = overlayEl?.querySelector("[data-viagem-cancelar]");

    this.#botaoSim?.addEventListener("click", () => this.#resolver(true));
    this.#botaoNao?.addEventListener("click", () =>
      this.#resolver(resultadoAbortado())
    );
  }

  get estaAtiva() {
    return Boolean(this.#resolvendo);
  }

  serializar() {
    if (!this.#resolvendo) return null;
    return { tipo: "confirmacao-viagem" };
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
   * @param {{ nome: string, rotuloDirecao: string }} opcoes
   * @returns {Promise<boolean | { abortado: true }>}
   */
  async pedir({ nome, rotuloDirecao } = {}) {
    if (!this.#overlay) return resultadoAbortado();
    if (this.#resolvendo) this.abortar();

    const destino = nome || "zona vizinha";
    const direcao = rotuloDirecao || "lá";

    if (this.#tituloEl) this.#tituloEl.textContent = "Viajar?";
    if (this.#textoEl) {
      this.#textoEl.textContent = `Seguir para ${destino} (${direcao})?`;
    }

    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
    });
    this.#botaoSim?.focus();

    this.#aoTecla = (evento) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        this.#resolver(resultadoAbortado());
      }
    };
    window.addEventListener("keydown", this.#aoTecla);

    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  #resolver(resultado) {
    if (!this.#resolvendo) return;
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#fechar();
    resolver(resultado);
  }

  #fechar() {
    if (this.#aoTecla) {
      window.removeEventListener("keydown", this.#aoTecla);
      this.#aoTecla = null;
    }
    this.#overlay?.classList.remove("esta-visivel");
    this.#overlay?.setAttribute("aria-hidden", "true");
    if (this.#overlay) this.#overlay.hidden = true;
  }
}
