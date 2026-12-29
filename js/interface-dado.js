import { rolarD20 } from "./dado-habilidade.js";
import { resultadoAbortado } from "./fluxo.js";

const DURACAO_GIRO = 900;
const INTERVALO_GIRO = 60;

/**
 * Teste de habilidade estilo BG3: o jogador clica para rolar o d20,
 * vê o giro parar no número e só então o total é comparado com a CD.
 */
export class InterfaceDado {
  #overlay;
  #rotuloEl;
  #cdEl;
  #faceEl;
  #modificadorEl;
  #totalEl;
  #resultadoEl;
  #botaoRolar;
  #botaoContinuar;
  #resolvendo = null;
  #teste = null;
  #girando = null;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#rotuloEl = overlayEl?.querySelector("[data-dado-rotulo]");
    this.#cdEl = overlayEl?.querySelector("[data-dado-cd]");
    this.#faceEl = overlayEl?.querySelector("[data-dado-face]");
    this.#modificadorEl = overlayEl?.querySelector("[data-dado-modificador]");
    this.#totalEl = overlayEl?.querySelector("[data-dado-total]");
    this.#resultadoEl = overlayEl?.querySelector("[data-dado-resultado]");
    this.#botaoRolar = overlayEl?.querySelector("[data-dado-rolar]");
    this.#botaoContinuar = overlayEl?.querySelector("[data-dado-continuar]");

    this.#botaoRolar?.addEventListener("click", () => this.#rolar());
    this.#faceEl?.addEventListener("click", () => this.#rolar());
    this.#botaoContinuar?.addEventListener("click", () =>
      this.#resolver(this.#teste)
    );
  }

  get estaAtiva() {
    return Boolean(this.#resolvendo);
  }

  abortar() {
    if (!this.#resolvendo) {
      this.#fechar();
      return;
    }
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#pararGiro();
    this.#fechar();
    resolver(resultadoAbortado());
  }

  /**
   * @param {{ rotulo?: string, modificador?: number, cd?: number, teste?: object }} opcoes
   * @returns {Promise<object | { abortado: true }>} resultado de testeD20
   */
  async pedir({ rotulo = "Teste", modificador = 0, cd = 10, teste = null }) {
    if (!this.#overlay) return teste;
    if (this.#resolvendo) this.abortar();

    this.#teste = teste;
    this.#preparar({ rotulo, modificador, cd });

    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
    });
    this.#botaoRolar?.focus();

    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  #preparar({ rotulo, modificador, cd }) {
    this.#overlay.dataset.estado = "pronto";
    if (this.#rotuloEl) this.#rotuloEl.textContent = rotulo;
    if (this.#cdEl) this.#cdEl.textContent = `CD ${cd}`;
    if (this.#faceEl) this.#faceEl.textContent = "20";
    if (this.#modificadorEl) {
      const sinal = modificador >= 0 ? "+" : "−";
      this.#modificadorEl.textContent = `${sinal}${Math.abs(modificador)}`;
    }
    if (this.#totalEl) this.#totalEl.textContent = "–";
    if (this.#resultadoEl) {
      this.#resultadoEl.textContent = "";
      this.#resultadoEl.dataset.tom = "";
    }
    if (this.#botaoRolar) this.#botaoRolar.hidden = false;
    if (this.#botaoContinuar) this.#botaoContinuar.hidden = true;
  }

  #rolar() {
    if (!this.#resolvendo || this.#overlay.dataset.estado !== "pronto") return;
    this.#overlay.dataset.estado = "girando";
    if (this.#botaoRolar) this.#botaoRolar.hidden = true;

    const inicio = Date.now();
    this.#girando = setInterval(() => {
      if (this.#faceEl) this.#faceEl.textContent = String(rolarD20());
      if (Date.now() - inicio >= DURACAO_GIRO) this.#revelar();
    }, INTERVALO_GIRO);
  }

  #pararGiro() {
    if (!this.#girando) return;
    clearInterval(this.#girando);
    this.#girando = null;
  }

  #revelar() {
    this.#pararGiro();
    const teste = this.#teste;
    if (!teste) return;

    this.#overlay.dataset.estado = "revelado";
    if (this.#faceEl) this.#faceEl.textContent = String(teste.rolagem);
    if (this.#totalEl) this.#totalEl.textContent = String(teste.total);

    const tom = teste.critico
      ? "critico"
      : teste.falhaCritica
        ? "falha-critica"
        : teste.sucesso
          ? "sucesso"
          : "falha";
    const texto = teste.critico
      ? "Crítico!"
      : teste.falhaCritica
        ? "Falha crítica…"
        : teste.sucesso
          ? "Sucesso"
          : "Falhou";

    this.#overlay.dataset.tom = tom;
    if (this.#resultadoEl) {
      this.#resultadoEl.textContent = texto;
      this.#resultadoEl.dataset.tom = tom;
    }
    if (this.#botaoContinuar) {
      this.#botaoContinuar.hidden = false;
      this.#botaoContinuar.focus();
    }
  }

  #resolver(resultado) {
    if (!this.#resolvendo) return;
    if (this.#overlay.dataset.estado !== "revelado") return;
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    this.#teste = null;
    this.#pararGiro();
    this.#fechar();
    resolver(resultado);
  }

  #fechar() {
    this.#overlay?.classList.remove("esta-visivel");
    this.#overlay?.setAttribute("aria-hidden", "true");
    if (this.#overlay) {
      this.#overlay.hidden = true;
      delete this.#overlay.dataset.estado;
      delete this.#overlay.dataset.tom;
    }
  }
}
