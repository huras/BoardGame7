import { formatarStatsCarta, criarInstanciaCarta, rotuloTipoCarta } from "./dados-cartas.js";
import { obterTabelaDrop } from "./drops/definicoes-drops.js";
import { resultadoAbortado } from "./fluxo.js";

export class InterfaceCartas {
  #maoEl;
  #contagemEl;
  #overlayEl;
  #cartaReveladaEl;
  #arteEl;
  #tipoEl;
  #nomeEl;
  #descricaoEl;
  #statsEl;
  #botaoFechar;
  #tituloRevelacaoEl;
  #timerAuto;
  #resolvendoRevelacao = null;
  #revisaoEl = null;
  #revisaoGrade = null;
  #revisaoTitulo = null;
  #cartaRevelacao = null;

  constructor({ maoEl, contagemEl, overlayEl, revisaoEl = null }) {
    this.#maoEl = maoEl;
    this.#contagemEl = contagemEl;
    this.#overlayEl = overlayEl;
    this.#revisaoEl = revisaoEl;
    this.#cartaReveladaEl = overlayEl.querySelector("[data-carta-revelada]");
    this.#arteEl = overlayEl.querySelector("[data-carta-arte]");
    this.#tipoEl = overlayEl.querySelector("[data-carta-tipo]");
    this.#nomeEl = overlayEl.querySelector("[data-carta-nome]");
    this.#descricaoEl = overlayEl.querySelector("[data-carta-descricao]");
    this.#statsEl = overlayEl.querySelector("[data-carta-stats]");
    this.#botaoFechar = overlayEl.querySelector("[data-carta-fechar]");
    this.#tituloRevelacaoEl = overlayEl.querySelector("#revelacao-titulo");

    this.#botaoFechar?.addEventListener("click", () => this.fecharRevelacao());

    if (this.#revisaoEl) {
      this.#revisaoGrade = this.#revisaoEl.querySelector("[data-revisao-grade]");
      this.#revisaoTitulo = this.#revisaoEl.querySelector("[data-revisao-titulo]");
      this.#revisaoEl
        .querySelector("[data-revisao-fechar]")
        ?.addEventListener("click", () => this.fecharRevisaoBaralho());
      this.#revisaoEl.addEventListener("click", (evento) => {
        if (evento.target === this.#revisaoEl) this.fecharRevisaoBaralho();
      });
      this.#revisaoEl.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape") {
          evento.preventDefault();
          this.fecharRevisaoBaralho();
        }
      });
    }
  }

  get estaRevelando() {
    return Boolean(this.#resolvendoRevelacao);
  }

  serializarRevelacao() {
    if (!this.#resolvendoRevelacao || !this.#cartaRevelacao) return null;
    return {
      tipo: "revelacao",
      cartaId: this.#cartaRevelacao.cartaId || this.#cartaRevelacao.id,
    };
  }

  abortarRevelacao() {
    if (this.#timerAuto) {
      window.clearTimeout(this.#timerAuto);
      this.#timerAuto = 0;
    }
    this.#overlayEl.classList.remove("esta-visivel");
    this.#cartaReveladaEl?.classList.remove("esta-virada");
    this.#overlayEl.setAttribute("aria-hidden", "true");
    this.#overlayEl.hidden = true;
    this.#cartaRevelacao = null;
    if (this.#resolvendoRevelacao) {
      const resolver = this.#resolvendoRevelacao;
      this.#resolvendoRevelacao = null;
      resolver(resultadoAbortado());
    }
  }

  atualizarMao(cartas) {
    this.#contagemEl.textContent = String(cartas.length);
    this.#maoEl.replaceChildren(
      ...cartas.map((carta) => this.#criarMiniatura(carta))
    );
  }

  /**
   * Abre a wiki de cartas do cenário: baralho, fixas no tabuleiro e drops.
   * @param {{ baralho?: Array<{cartaId:string,quantidade:number}>, cartasFixas?: Array<{cartaId:string}> , nome?: string, drops?: object }} cenario
   */
  abrirRevisaoBaralho(cenario) {
    if (!this.#revisaoEl || !this.#revisaoGrade) return;

    const cartas = listarCartasDoCenario(cenario);
    if (this.#revisaoTitulo) {
      const nome = cenario?.nome || "Scenario";
      this.#revisaoTitulo.textContent = `Cartas · ${nome} (${cartas.length})`;
    }

    this.#revisaoGrade.replaceChildren(
      ...cartas.map((carta) => this.#criarCartaRevisao(carta))
    );

    this.#revisaoEl.hidden = false;
    this.#revisaoEl.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#revisaoEl.classList.add("esta-visivel");
    });
    this.#revisaoEl.querySelector("[data-revisao-fechar]")?.focus();
  }

  fecharRevisaoBaralho() {
    if (!this.#revisaoEl) return;
    this.#revisaoEl.classList.remove("esta-visivel");
    this.#revisaoEl.setAttribute("aria-hidden", "true");
    this.#revisaoEl.hidden = true;
  }

  /**
   * @param {object} carta
   * @param {{ noTabuleiro?: boolean }} [opcoes]
   *   noTabuleiro: carta fica no tile (presença/local) — só reconhecimento, não vai à mão
   */
  async revelarCompra(carta, opcoes = {}) {
    if (this.#resolvendoRevelacao) {
      this.fecharRevelacao();
    }

    const noTabuleiro =
      Boolean(opcoes?.noTabuleiro) ||
      carta?.tipo === "presence" ||
      carta?.tipo === "local";

    this.#cartaRevelacao = carta;
    this.#cartaReveladaEl.dataset.cor = carta.cor;
    if (this.#arteEl) {
      this.#arteEl.replaceChildren(
        this.#criarArte(carta, "carta__arte-wrap--revelada")
      );
    }
    this.#tipoEl.textContent = rotuloTipoCarta(carta);
    this.#nomeEl.textContent = carta.nome;
    this.#descricaoEl.textContent = carta.descricao || "No effect yet.";

    if (this.#tituloRevelacaoEl) {
      this.#tituloRevelacaoEl.textContent = noTabuleiro
        ? "On the board"
        : "Card drawn";
    }
    if (this.#botaoFechar) {
      this.#botaoFechar.textContent = noTabuleiro ? "Continue" : "Keep card";
    }

    const stats = formatarStatsCarta(carta);
    if (this.#statsEl) {
      this.#statsEl.textContent = stats;
      this.#statsEl.hidden = !stats;
    }

    this.#overlayEl.hidden = false;
    this.#overlayEl.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlayEl.classList.add("esta-visivel");
      this.#cartaReveladaEl.classList.add("esta-virada");
    });

    this.#botaoFechar?.focus();

    return new Promise((resolver) => {
      this.#resolvendoRevelacao = resolver;
    });
  }

  fecharRevelacao() {
    if (this.#timerAuto) {
      window.clearTimeout(this.#timerAuto);
      this.#timerAuto = null;
    }

    this.#overlayEl.classList.remove("esta-visivel");
    this.#cartaReveladaEl?.classList.remove("esta-virada");
    this.#overlayEl.setAttribute("aria-hidden", "true");
    this.#overlayEl.hidden = true;
    this.#botaoFechar?.blur();
    this.#cartaRevelacao = null;

    if (this.#resolvendoRevelacao) {
      const resolver = this.#resolvendoRevelacao;
      this.#resolvendoRevelacao = null;
      resolver();
    }
  }

  #criarMiniatura(carta) {
    const item = document.createElement("li");
    item.className = "mao__item";

    const cartaEl = document.createElement("article");
    cartaEl.className = "carta carta--mini";
    cartaEl.dataset.cor = carta.cor;
    const stats = formatarStatsCarta(carta);
    cartaEl.title = stats ? `${carta.nome} · ${stats}` : carta.nome;
    cartaEl.setAttribute(
      "aria-label",
      stats
        ? `${carta.nome}, ${carta.corNome} card, ${stats}`
        : `${carta.nome}, ${carta.corNome} card`
    );

    const placa = document.createElement("div");
    placa.className = "carta__placa";

    const nome = document.createElement("span");
    nome.className = "carta__nome carta__nome--mini";
    nome.textContent = carta.nome;
    placa.appendChild(nome);

    if (stats) {
      const statsEl = document.createElement("span");
      statsEl.className = "carta__stats carta__stats--mini";
      statsEl.textContent = stats;
      placa.appendChild(statsEl);
    }

    cartaEl.append(this.#criarArte(carta, "carta__arte-wrap--mini"), placa);
    item.appendChild(cartaEl);
    return item;
  }

  /**
   * @param {{ nome?: string, arte?: string }} carta
   * @param {string} [classeWrap]
   */
  #criarArte(carta, classeWrap = "") {
    const arteWrap = document.createElement("div");
    arteWrap.className = ["carta__arte-wrap", classeWrap].filter(Boolean).join(" ");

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

  #criarCartaRevisao(carta) {
    const artigo = document.createElement("article");
    artigo.className = "carta carta--revisao";
    artigo.dataset.cor = carta.cor;

    const arteWrap = this.#criarArte(carta, "carta__arte-wrap--revisao");

    const tipo = document.createElement("p");
    tipo.className = "carta__tipo";
    tipo.textContent = rotuloTipoCarta(carta);

    const nome = document.createElement("h3");
    nome.className = "carta__nome";
    nome.textContent = carta.nome;

    const statsTxt = formatarStatsCarta(carta);
    const stats = document.createElement("p");
    stats.className = "carta__stats";
    stats.textContent = statsTxt;
    stats.hidden = !statsTxt;

    const desc = document.createElement("p");
    desc.className = "carta__descricao";
    desc.textContent = carta.descricao || "";
    desc.hidden = !carta.descricao;

    artigo.append(arteWrap, tipo, nome, stats, desc);
    return artigo;
  }
}

/**
 * Wiki do cenário: ids únicos que podem ser comprados, spawnados ou já estão no board.
 * Inclui baralho, cartas fixas e tabela de drops.
 */
export function listarCartasDoCenario(cenario) {
  const ids = new Set();

  for (const entrada of cenario?.baralho || []) {
    if (entrada?.cartaId) ids.add(entrada.cartaId);
  }
  for (const fixa of cenario?.cartasFixas || []) {
    if (fixa?.cartaId) ids.add(fixa.cartaId);
  }
  for (const entrada of obterTabelaDrop(cenario) || []) {
    if (entrada?.cartaId) ids.add(entrada.cartaId);
  }

  const cartas = [];
  for (const cartaId of ids) {
    const carta = criarInstanciaCarta(cartaId);
    if (carta) cartas.push(carta);
  }

  return cartas.sort((a, b) => a.nome.localeCompare(b.nome));
}
