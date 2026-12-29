import { listarLogDialogo } from "./log-dialogo.js";

/**
 * Painel de histórico de diálogo (estilo visual novel).
 */
export class InterfaceLogDialogo {
  #overlay;
  #listaEl;
  #vazioEl;
  #botaoFechar;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#listaEl = overlayEl?.querySelector("[data-log-lista]");
    this.#vazioEl = overlayEl?.querySelector("[data-log-vazio]");
    this.#botaoFechar = overlayEl?.querySelector("[data-log-fechar]");

    this.#botaoFechar?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.fechar();
    });
    overlayEl?.addEventListener("click", (evento) => {
      if (evento.target === this.#overlay) this.fechar();
    });
    overlayEl?.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        evento.stopPropagation();
        this.fechar();
      }
    });
  }

  get estaAberto() {
    return Boolean(this.#overlay && !this.#overlay.hidden);
  }

  abrir() {
    if (!this.#overlay) return;
    this.#renderizar();
    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
      this.#listaEl?.scrollTo({ top: this.#listaEl.scrollHeight });
      this.#botaoFechar?.focus();
    });
  }

  fechar() {
    if (!this.#overlay || this.#overlay.hidden) return;
    this.#overlay.classList.remove("esta-visivel");
    this.#overlay.setAttribute("aria-hidden", "true");
    this.#overlay.hidden = true;
  }

  alternar() {
    if (this.estaAberto) this.fechar();
    else this.abrir();
  }

  #renderizar() {
    if (!this.#listaEl) return;
    const entradas = listarLogDialogo();
    this.#listaEl.replaceChildren();
    if (this.#vazioEl) this.#vazioEl.hidden = entradas.length > 0;

    for (const entrada of entradas) {
      const item = document.createElement("article");
      item.className = "log-dialogo__item";
      if (entrada.tipo === "escolha") {
        item.classList.add("log-dialogo__item--escolha");
      }

      const nome = document.createElement("p");
      nome.className = "log-dialogo__nome";
      nome.textContent =
        entrada.tipo === "escolha"
          ? "Você"
          : entrada.silhueta
            ? "???"
            : entrada.nome || "…";

      const texto = document.createElement("p");
      texto.className = "log-dialogo__texto";
      texto.textContent =
        entrada.tipo === "escolha" ? `→ ${entrada.texto}` : entrada.texto;

      item.append(nome, texto);
      this.#listaEl.appendChild(item);
    }
  }
}
