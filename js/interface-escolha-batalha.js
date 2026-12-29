import { formatarStatsCarta } from "./dados-cartas.js";
import { resultadoAbortado } from "./fluxo.js";

/**
 * Modal: choose turn-based battle vs Zelda-like map fight.
 */
export class InterfaceEscolhaBatalha {
  #overlay;
  #tituloEl;
  #nomeEl;
  #cartaEl;
  #arteEl;
  #tipoEl;
  #cartaNomeEl;
  #statsEl;
  #descricaoEl;
  #botaoTurno;
  #botaoArea;
  #resolvendo = null;
  #carta = null;
  #espacoId = null;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#tituloEl = overlayEl?.querySelector("[data-escolha-batalha-titulo]");
    this.#nomeEl = overlayEl?.querySelector("[data-escolha-batalha-nome]");
    this.#cartaEl = overlayEl?.querySelector("[data-escolha-batalha-carta]");
    this.#arteEl = overlayEl?.querySelector("[data-escolha-batalha-arte]");
    this.#tipoEl = overlayEl?.querySelector("[data-escolha-batalha-tipo]");
    this.#cartaNomeEl = overlayEl?.querySelector(
      "[data-escolha-batalha-carta-nome]"
    );
    this.#statsEl = overlayEl?.querySelector("[data-escolha-batalha-stats]");
    this.#descricaoEl = overlayEl?.querySelector(
      "[data-escolha-batalha-descricao]"
    );
    this.#botaoTurno = overlayEl?.querySelector("[data-escolha-batalha-turno]");
    this.#botaoArea = overlayEl?.querySelector("[data-escolha-batalha-area]");

    this.#botaoTurno?.addEventListener("click", () =>
      this.#resolver({ modo: "turno" })
    );
    this.#botaoArea?.addEventListener("click", () =>
      this.#resolver({ modo: "area" })
    );
  }

  get estaAtiva() {
    return Boolean(this.#resolvendo);
  }

  serializar() {
    if (!this.#resolvendo || !this.#carta) return null;
    return {
      tipo: "escolha-batalha",
      cartaId: this.#carta.cartaId || this.#carta.id,
      espacoId: this.#espacoId,
    };
  }

  abortar() {
    if (!this.#resolvendo) {
      this.#fecharOverlay();
      return;
    }
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#carta = null;
    this.#espacoId = null;
    this.#fecharOverlay();
    resolver(resultadoAbortado());
  }

  /**
   * @param {{ carta: object, espacoId: string, total?: number }} opcoes
   * @returns {Promise<{ modo: 'turno' | 'area' } | { abortado: true }>}
   */
  async pedir({ carta, espacoId, total = 1 }) {
    if (this.#resolvendo) this.abortar();

    this.#carta = carta;
    this.#espacoId = espacoId;
    if (this.#tituloEl) {
      this.#tituloEl.textContent = "How do you fight?";
    }
    if (this.#nomeEl) {
      const nome = carta?.nome || "creature";
      this.#nomeEl.textContent =
        total > 1
          ? `${total} foes hold this tile, led by a wild ${nome}!`
          : `A wild ${nome} blocks your path!`;
    }
    this.#preencherCarta(carta);

    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
      this.#cartaEl?.classList.add("esta-visivel");
    });
    this.#botaoTurno?.focus();

    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  #preencherCarta(carta) {
    if (!this.#cartaEl || !carta) return;

    this.#cartaEl.dataset.cor = carta.cor || "vermelho";
    this.#cartaEl.classList.remove("esta-visivel");

    if (this.#arteEl) {
      this.#arteEl.replaceChildren(
        this.#criarArte(carta, "carta__arte-wrap--escolha")
      );
    }
    if (this.#tipoEl) {
      this.#tipoEl.textContent = carta.corNome || "Card";
    }
    if (this.#cartaNomeEl) {
      this.#cartaNomeEl.textContent = carta.nome || "Creature";
    }
    const stats = formatarStatsCarta(carta);
    if (this.#statsEl) {
      this.#statsEl.textContent = stats;
      this.#statsEl.hidden = !stats;
    }
    if (this.#descricaoEl) {
      this.#descricaoEl.textContent = carta.descricao || "";
      this.#descricaoEl.hidden = !carta.descricao;
    }
  }

  #criarArte(carta, classeWrap = "") {
    const arteWrap = document.createElement("div");
    arteWrap.className = ["carta__arte-wrap", classeWrap]
      .filter(Boolean)
      .join(" ");

    const img = document.createElement("img");
    img.className = "carta__arte-img";
    img.alt = "";
    img.decoding = "async";
    img.draggable = false;
    img.hidden = true;

    const fallback = document.createElement("div");
    fallback.className = "carta__arte-fallback";
    fallback.textContent = carta.nome || "Carta";

    img.onload = () => {
      img.hidden = false;
      fallback.hidden = true;
    };
    img.onerror = () => {
      img.hidden = true;
      fallback.hidden = false;
    };
    if (carta.arte) img.src = carta.arte;
    else fallback.hidden = false;

    arteWrap.append(img, fallback);
    return arteWrap;
  }

  #resolver(resultado) {
    if (!this.#resolvendo) return;
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#carta = null;
    this.#espacoId = null;
    this.#fecharOverlay();
    resolver(resultado);
  }

  #fecharOverlay() {
    this.#overlay?.classList.remove("esta-visivel");
    this.#cartaEl?.classList.remove("esta-visivel");
    this.#overlay?.setAttribute("aria-hidden", "true");
    if (this.#overlay) this.#overlay.hidden = true;
  }
}
