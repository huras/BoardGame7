/**
 * Stacked dismissable toasts (right side). Non-blocking.
 */
export class InterfaceToasts {
  #pilhaEl;
  #autoIds = new WeakMap();

  constructor(pilhaEl) {
    this.#pilhaEl = pilhaEl;
  }

  /**
   * @param {{
   *   titulo?: string,
   *   texto: string,
   *   tom?: "neutro" | "sucesso" | "perigo",
   *   duracaoMs?: number | null,
   * }} opcoes
   */
  mostrar({ titulo, texto, tom = "neutro", duracaoMs = 7000 }) {
    if (!this.#pilhaEl || !texto) return;

    const toast = document.createElement("div");
    toast.className = `toast toast--${tom}`;
    toast.setAttribute("role", "status");

    const corpo = document.createElement("div");
    corpo.className = "toast__corpo";

    if (titulo) {
      const tituloEl = document.createElement("p");
      tituloEl.className = "toast__titulo";
      tituloEl.textContent = titulo;
      corpo.appendChild(tituloEl);
    }

    const textoEl = document.createElement("p");
    textoEl.className = "toast__texto";
    textoEl.textContent = texto;
    corpo.appendChild(textoEl);

    const fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "toast__fechar";
    fechar.setAttribute("aria-label", "Dismiss");
    fechar.textContent = "×";
    fechar.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#dispensar(toast);
    });

    toast.append(corpo, fechar);
    toast.addEventListener("click", () => this.#dispensar(toast));

    this.#pilhaEl.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("esta-visivel"));

    if (duracaoMs != null && duracaoMs > 0) {
      const id = window.setTimeout(() => this.#dispensar(toast), duracaoMs);
      this.#autoIds.set(toast, id);
    }
  }

  #dispensar(toast) {
    if (!toast?.isConnected) return;
    const autoId = this.#autoIds.get(toast);
    if (autoId) {
      window.clearTimeout(autoId);
      this.#autoIds.delete(toast);
    }
    toast.classList.remove("esta-visivel");
    const remover = () => toast.remove();
    toast.addEventListener("transitionend", remover, { once: true });
    window.setTimeout(remover, 400);
  }
}
