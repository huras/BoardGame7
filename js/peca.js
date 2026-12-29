import { COLUNAS, LINHAS_TOTAL } from "./dados-espacos.js";

const POSICAO_INICIAL = { linha: 4, coluna: 0 };

export class PecaJogador {
  #camada;
  #el;
  #linha = POSICAO_INICIAL.linha;
  #coluna = POSICAO_INICIAL.coluna;
  #aoMover;

  constructor({ camada, aoMover }) {
    this.#camada = camada;
    this.#aoMover = aoMover;
  }

  montar() {
    const el = document.createElement("div");
    el.className = "peca peca--jogador";
    el.id = "peca-jogador";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Your piece");

    el.innerHTML = `
      <span class="peca__brilho" aria-hidden="true"></span>
      <span class="peca__corpo" aria-hidden="true">
        <span class="peca__cabeca"></span>
        <span class="peca__base"></span>
      </span>
    `;

    this.#camada.replaceChildren(el);
    this.#el = el;
    this.#aplicarPosicao(false);
  }

  obterPosicao() {
    return { linha: this.#linha, coluna: this.#coluna };
  }

  obterIdEspaco() {
    return `L${this.#linha}-C${this.#coluna}`;
  }

  estaEm(idEspaco) {
    return this.obterIdEspaco() === idEspaco;
  }

  moverPara(linha, coluna, { animar = true } = {}) {
    if (
      linha < 0 ||
      coluna < 0 ||
      linha >= LINHAS_TOTAL ||
      coluna >= COLUNAS
    ) {
      return false;
    }

    if (linha === this.#linha && coluna === this.#coluna) {
      return false;
    }

    this.#linha = linha;
    this.#coluna = coluna;
    this.#aplicarPosicao(animar);
    this.#aoMover?.({ linha, coluna, id: this.obterIdEspaco() });
    return true;
  }

  #aplicarPosicao(animar) {
    if (!animar) {
      this.#el.classList.add("peca--sem-transicao");
    }

    this.#el.style.setProperty("--peca-linha", String(this.#linha));
    this.#el.style.setProperty("--peca-coluna", String(this.#coluna));
    this.#el.dataset.linha = String(this.#linha);
    this.#el.dataset.coluna = String(this.#coluna);

    if (!animar) {
      // Force layout so the next move can animate from the real spot.
      void this.#el.offsetWidth;
      this.#el.classList.remove("peca--sem-transicao");
    }
  }
}
