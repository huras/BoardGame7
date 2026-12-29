/**
 * Overlay de diálogo tipado (toque / clique / Espaço / Enter para avançar).
 * Linhas: string ou { falante?, retrato?, texto, modo?, imagem?, camera?, zoom?, tooltip?, limparTooltip?,
 *   beatMs?, unidadeId?, moverEmDirecaoDe?, fadeOstMs?, ost?, revelarPeca?,
 *   cue? ("revelarInimigos" = emboscada no meio do intro, via apresentarIntroDoEstagio) }.
 * modo: "fala" (default) | "narracao" (3ª pessoa) | "pensamento" (1ª pessoa).
 * imagem: ilustração central (ex.: espada) acima da caixa — independente do retrato.
 * @param {HTMLElement} raiz
 * @param {{
 *   aoAntesLinha?: (linha: object, indice: number) => void | Promise<void>,
 *   aoAbrir?: () => void,
 *   aoFechar?: () => void,
 * }} [opcoes]
 */
export function criarDialogoBatalha(raiz, opcoes = {}) {
  const overlay = document.createElement("div");
  overlay.className = "bt-dialogo";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "bt-dialogo-falante");
  overlay.innerHTML = `
    <div class="bt-dialogo-fundo" aria-hidden="true"></div>
    <div class="bt-dialogo-palco">
      <img class="bt-dialogo-ilustracao" data-ilustracao alt="" draggable="false" hidden />
      <img class="bt-dialogo-retrato" data-retrato alt="" draggable="false" />
      <div class="bt-dialogo-caixa">
        <p class="bt-dialogo-falante" id="bt-dialogo-falante" data-falante></p>
        <p class="bt-dialogo-texto" data-texto aria-live="polite"></p>
        <p class="bt-dialogo-dica" data-dica>Toque para continuar</p>
      </div>
    </div>
  `;
  // Fora do overlay: stacking acima do header (mute/menu), sem ficar por baixo
  const btnPular = document.createElement("button");
  btnPular.type = "button";
  btnPular.className = "bt-dialogo-pular";
  btnPular.dataset.pular = "";
  btnPular.textContent = "Pular";
  btnPular.hidden = true;
  raiz.appendChild(overlay);
  raiz.appendChild(btnPular);

  const el = {
    overlay,
    pular: btnPular,
    palco: overlay.querySelector(".bt-dialogo-palco"),
    caixa: overlay.querySelector(".bt-dialogo-caixa"),
    ilustracao: overlay.querySelector("[data-ilustracao]"),
    retrato: overlay.querySelector("[data-retrato]"),
    falante: overlay.querySelector("[data-falante]"),
    texto: overlay.querySelector("[data-texto]"),
    dica: overlay.querySelector("[data-dica]"),
  };

  /**
   * @typedef {"fala" | "narracao" | "pensamento"} ModoDialogo
   * @typedef {{
   *   falante: string,
   *   retrato: string,
   *   texto: string,
   *   modo: ModoDialogo,
   *   imagem?: string,
   *   camera?: string | false | { id?: string, nome?: string, x?: number, y?: number, entre?: string[] },
   *   zoom?: number,
   *   tooltip?: string | true | { id?: string, nome?: string },
   *   limparTooltip?: boolean,
   *   beatMs?: number,
   *   unidadeId?: string,
   *   moverEmDirecaoDe?: string | { id?: string, nome?: string },
   *   fadeOstMs?: number,
   *   ost?: string,
   * }} LinhaNormalizada
   * @type {null | {
   *   linhas: LinhaNormalizada[],
   *   indice: number,
   *   geracao: number,
   *   resolver: (v: boolean) => void,
   *   revelando: boolean,
   *   textoCheio: string,
   *   timer: number,
   *   preparando: boolean,
   *   pularPrep?: boolean,
   * }}
   */
  let sessao = null;
  let geracao = 0;

  /**
   * @param {unknown} bruto
   * @param {ModoDialogo} [padrao]
   * @returns {ModoDialogo}
   */
  function normalizarModo(bruto, padrao = "fala") {
    if (bruto === "narracao" || bruto === "pensamento" || bruto === "fala") {
      return bruto;
    }
    return padrao;
  }

  /**
   * @param {string | object} linha
   * @param {{ falante?: string, retrato?: string, modo?: ModoDialogo }} padrao
   * @returns {LinhaNormalizada}
   */
  function normalizarLinha(linha, padrao) {
    if (typeof linha === "string") {
      return {
        falante: padrao.falante || "",
        retrato: padrao.retrato || "",
        texto: linha,
        modo: padrao.modo || "fala",
        imagem: "",
      };
    }
    const modo = normalizarModo(linha.modo, padrao.modo || "fala");
    const falantePadrao = modo === "narracao" ? "" : padrao.falante || "";
    const retratoPadrao = modo === "narracao" ? "" : padrao.retrato || "";
    return {
      falante: linha.falante != null ? String(linha.falante) : falantePadrao,
      retrato:
        modo === "narracao"
          ? linha.retrato || ""
          : linha.retrato || retratoPadrao,
      texto: linha.texto || "",
      modo,
      imagem: linha.imagem ? String(linha.imagem) : "",
      camera: linha.camera,
      zoom: linha.zoom,
      tooltip: linha.tooltip,
      limparTooltip: linha.limparTooltip,
      beatMs: linha.beatMs,
      unidadeId: linha.unidadeId,
      moverEmDirecaoDe: linha.moverEmDirecaoDe,
      fadeOstMs: linha.fadeOstMs,
      ost: linha.ost,
      revelarPeca: linha.revelarPeca,
    };
  }

  /**
   * @param {LinhaNormalizada} linha
   */
  function aplicarIlustracao(linha) {
    const img = el.ilustracao;
    if (!img) return;
    const url = linha.imagem || "";
    el.palco?.classList.toggle("esta-com-ilustracao", Boolean(url));
    if (!url) {
      img.hidden = true;
      img.removeAttribute("src");
      img.alt = "";
      return;
    }
    img.src = url;
    img.alt = "Ilustração";
    img.hidden = false;
  }

  function limparTimer() {
    if (sessao?.timer) {
      window.clearInterval(sessao.timer);
      sessao.timer = 0;
    }
  }

  function fechar(ok) {
    limparTimer();
    geracao += 1;
    const resolver = sessao?.resolver;
    sessao = null;
    overlay.hidden = true;
    overlay.classList.remove("esta-visivel");
    el.pular.hidden = true;
    document.removeEventListener("keydown", aoTecla, true);
    opcoes.aoFechar?.();
    resolver?.(ok);
  }

  /**
   * @param {LinhaNormalizada} linha
   */
  function aplicarFalante(linha) {
    const modo = linha.modo || "fala";
    el.caixa.classList.toggle("esta-narracao", modo === "narracao");
    el.caixa.classList.toggle("esta-pensamento", modo === "pensamento");
    el.palco?.classList.toggle("esta-narracao", modo === "narracao");
    el.palco?.classList.toggle("esta-pensamento", modo === "pensamento");
    aplicarIlustracao(linha);

    if (modo === "narracao") {
      el.falante.hidden = true;
      el.falante.textContent = "";
      el.retrato.removeAttribute("src");
      el.retrato.alt = "";
      el.retrato.hidden = true;
      return;
    }

    if (modo === "pensamento") {
      el.falante.hidden = true;
      el.falante.textContent = "";
      if (linha.retrato) {
        el.retrato.src = linha.retrato;
        el.retrato.alt = linha.falante || "pensamento";
        el.retrato.hidden = false;
      } else {
        el.retrato.removeAttribute("src");
        el.retrato.alt = "";
        el.retrato.hidden = true;
      }
      return;
    }

    el.falante.hidden = !linha.falante;
    el.falante.textContent = linha.falante || "";
    if (linha.retrato) {
      el.retrato.src = linha.retrato;
      el.retrato.alt = linha.falante;
      el.retrato.hidden = false;
    } else {
      el.retrato.removeAttribute("src");
      el.retrato.alt = "";
      el.retrato.hidden = true;
    }
  }

  function revelarTextoCompleto() {
    if (!sessao) return;
    limparTimer();
    sessao.revelando = false;
    el.texto.textContent = sessao.textoCheio;
    el.dica.hidden = false;
  }

  function iniciarDigitacao(linha) {
    if (!sessao) return;
    sessao.textoCheio = linha.texto;
    sessao.revelando = true;
    sessao.preparando = false;
    aplicarFalante(linha);
    el.texto.textContent = "";
    el.dica.hidden = true;

    let i = 0;
    sessao.timer = window.setInterval(() => {
      if (!sessao) return;
      i += 1;
      el.texto.textContent = sessao.textoCheio.slice(0, i);
      if (i >= sessao.textoCheio.length) {
        revelarTextoCompleto();
      }
    }, 18);
  }

  async function mostrarLinha(indice) {
    if (!sessao) return;
    limparTimer();
    const linha = sessao.linhas[indice];
    if (!linha) {
      fechar(true);
      return;
    }
    const token = geracao;
    sessao.indice = indice;
    sessao.revelando = false;
    sessao.preparando = true;
    el.texto.textContent = "";
    el.dica.hidden = true;
    aplicarFalante(linha);

    try {
      await opcoes.aoAntesLinha?.(linha, indice);
    } catch (erro) {
      console.warn("[dialogo-batalha] aoAntesLinha", erro);
    }

    if (!sessao || token !== geracao || sessao.indice !== indice) return;
    iniciarDigitacao(linha);
  }

  function avancar() {
    if (!sessao) return;
    // Durante preparação (câmera/tooltip), toque cancela a espera e libera a fala
    if (sessao.preparando) {
      sessao.pularPrep = true;
      opcoes.aoPularPrep?.();
      return;
    }
    if (sessao.revelando) {
      revelarTextoCompleto();
      return;
    }
    void mostrarLinha(sessao.indice + 1);
  }

  function aoTecla(ev) {
    if (!sessao) return;
    if (ev.key === " " || ev.key === "Enter" || ev.key === "ArrowRight") {
      ev.preventDefault();
      avancar();
    } else if (ev.key === "Escape") {
      ev.preventDefault();
      fechar(true);
    }
  }

  el.pular.addEventListener("pointerup", (ev) => {
    if (ev.button != null && ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (sessao) fechar(true);
  });
  el.pular.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
  });

  overlay.addEventListener("pointerup", (ev) => {
    if (ev.button != null && ev.button !== 0) return;
    if (ev.target === el.pular || el.pular.contains(/** @type {Node} */ (ev.target))) {
      return;
    }
    ev.preventDefault();
    avancar();
  });

  /**
   * @param {{ falante?: string, retrato?: string, modo?: ModoDialogo, linhas: Array<string | object> }} roteiro
   * @returns {Promise<boolean>}
   */
  function apresentar(roteiro) {
    if (!roteiro?.linhas?.length) return Promise.resolve(true);
    if (sessao) fechar(false);

    const padrao = {
      falante: roteiro.falante || "",
      retrato: roteiro.retrato || "",
      modo: normalizarModo(roteiro.modo, "fala"),
    };
    const linhas = roteiro.linhas.map((l) => normalizarLinha(l, padrao));

    return new Promise((resolver) => {
      geracao += 1;
      sessao = {
        linhas,
        indice: 0,
        geracao,
        resolver,
        revelando: false,
        textoCheio: "",
        timer: 0,
        preparando: true,
      };

      overlay.hidden = false;
      overlay.classList.add("esta-visivel");
      el.pular.hidden = false;
      document.addEventListener("keydown", aoTecla, true);
      try {
        opcoes.aoAbrir?.();
      } catch (erro) {
        console.warn("[dialogo-batalha] aoAbrir", erro);
      }
      void mostrarLinha(0);
    });
  }

  function estaAberto() {
    return Boolean(sessao);
  }

  function cancelar() {
    if (sessao) fechar(false);
  }

  return { apresentar, estaAberto, cancelar };
}
