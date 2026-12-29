import { tocarPageFlip } from "../audio/sfx.js";

/**
 * Tela de capítulo estilo Fire Emblem (entre estágios).
 * @param {HTMLElement} raiz
 */
export function criarCartaoCapitulo(raiz) {
  const overlay = document.createElement("div");
  overlay.className = "bt-capitulo";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "bt-capitulo-titulo");
  overlay.innerHTML = `
    <div class="bt-capitulo-ceu" aria-hidden="true"></div>
    <div class="bt-capitulo-grao" aria-hidden="true"></div>
    <div class="bt-capitulo-vinheta" aria-hidden="true"></div>
    <div class="bt-capitulo-flor bt-capitulo-flor--esq" aria-hidden="true"></div>
    <div class="bt-capitulo-flor bt-capitulo-flor--dir" aria-hidden="true"></div>
    <div class="bt-capitulo-moldura" aria-hidden="true"></div>
    <div class="bt-capitulo-painel">
      <p class="bt-capitulo-rotulo" data-rotulo></p>
      <div class="bt-capitulo-flourish" aria-hidden="true">
        <span class="bt-capitulo-flourish-linha"></span>
        <span class="bt-capitulo-flourish-joia"></span>
        <span class="bt-capitulo-flourish-linha"></span>
      </div>
      <div class="bt-capitulo-faixa">
        <h2 class="bt-capitulo-titulo" id="bt-capitulo-titulo" data-titulo></h2>
      </div>
      <p class="bt-capitulo-dica" data-dica>Toque para continuar</p>
    </div>
  `;
  raiz.appendChild(overlay);

  const el = {
    overlay,
    rotulo: overlay.querySelector("[data-rotulo]"),
    titulo: overlay.querySelector("[data-titulo]"),
    dica: overlay.querySelector("[data-dica]"),
  };

  let sessao = null;
  let geracao = 0;

  function limparListeners() {
    document.removeEventListener("keydown", aoTecla, true);
    overlay.removeEventListener("pointerup", aoPonteiro);
  }

  function fechar(ok) {
    if (sessao?.timerHold) window.clearTimeout(sessao.timerHold);
    const resolver = sessao?.resolver;
    const token = sessao?.geracao;
    sessao = null;
    limparListeners();
    overlay.classList.remove("esta-visivel", "esta-saindo");
    overlay.hidden = true;
    if (token != null) resolver?.(ok);
  }

  function pedirSaida() {
    if (!sessao || sessao.saindo) return;
    sessao.saindo = true;
    if (sessao.timerHold) window.clearTimeout(sessao.timerHold);
    overlay.classList.add("esta-saindo");
    const ms = sessao.msSaida;
    window.setTimeout(() => {
      if (sessao) fechar(true);
    }, ms);
  }

  function aoPonteiro(ev) {
    if (ev.button != null && ev.button !== 0) return;
    ev.preventDefault();
    pedirSaida();
  }

  function aoTecla(ev) {
    if (!sessao) return;
    if (
      ev.key === " " ||
      ev.key === "Enter" ||
      ev.key === "ArrowRight" ||
      ev.key === "Escape"
    ) {
      ev.preventDefault();
      pedirSaida();
    }
  }

  /**
   * @param {{
   *   rotulo?: string,
   *   titulo: string,
   *   msEntrada?: number,
   *   msHold?: number,
   *   msSaida?: number,
   * }} info
   * @returns {Promise<boolean>}
   */
  function apresentar(info) {
    if (!info?.titulo) return Promise.resolve(true);
    if (sessao) fechar(false);

    const msEntrada = info.msEntrada ?? 700;
    const msHold = info.msHold ?? 2200;
    const msSaida = info.msSaida ?? 650;

    return new Promise((resolver) => {
      geracao += 1;
      sessao = {
        geracao,
        resolver,
        saindo: false,
        msSaida,
        timerHold: 0,
      };

      el.rotulo.textContent = info.rotulo || "";
      el.rotulo.hidden = !info.rotulo;
      el.titulo.textContent = info.titulo;
      el.dica.hidden = false;

      overlay.hidden = false;
      overlay.classList.remove("esta-saindo");
      // reflow para reiniciar animações
      void overlay.offsetWidth;
      overlay.classList.add("esta-visivel");
      tocarPageFlip();

      document.addEventListener("keydown", aoTecla, true);
      overlay.addEventListener("pointerup", aoPonteiro);

      sessao.timerHold = window.setTimeout(() => {
        if (sessao && !sessao.saindo) pedirSaida();
      }, msEntrada + msHold);
    });
  }

  function cancelar() {
    if (!sessao) return;
    if (sessao.timerHold) window.clearTimeout(sessao.timerHold);
    fechar(false);
  }

  function estaAberto() {
    return Boolean(sessao);
  }

  return {
    apresentar,
    cancelar,
    estaAberto,
  };
}

/**
 * @param {object} estagio
 */
export function rotuloCapituloDoEstagio(estagio) {
  if (estagio?.rotuloCapitulo) return estagio.rotuloCapitulo;
  if (estagio?.indice === 1) return "Prólogo";
  return `Estágio ${estagio?.indice ?? ""}`.trim();
}
