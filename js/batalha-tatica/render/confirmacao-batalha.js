/**
 * Modal Sim/Não da batalha tática (Promise<boolean>).
 * @param {HTMLElement} raiz
 */
export function criarConfirmacaoBatalha(raiz) {
  const overlay = document.createElement("div");
  overlay.className = "bt-confirmacao";
  overlay.hidden = true;
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = `
    <div class="bt-confirmacao-painel" role="dialog" aria-modal="true" aria-labelledby="bt-confirmacao-titulo">
      <h2 class="bt-confirmacao-titulo" id="bt-confirmacao-titulo" data-titulo></h2>
      <p class="bt-confirmacao-texto" data-texto></p>
      <div class="bt-confirmacao-acoes">
        <button type="button" class="bt-botao primario" data-sim>Sim</button>
        <button type="button" class="bt-botao" data-nao>Não</button>
      </div>
    </div>
  `;
  raiz.appendChild(overlay);

  const elTitulo = overlay.querySelector("[data-titulo]");
  const elTexto = overlay.querySelector("[data-texto]");
  const botaoSim = overlay.querySelector("[data-sim]");
  const botaoNao = overlay.querySelector("[data-nao]");

  /** @type {null | ((v: boolean) => void)} */
  let resolvendo = null;
  /** @type {null | ((ev: KeyboardEvent) => void)} */
  let aoTecla = null;

  function fechar() {
    if (aoTecla) {
      window.removeEventListener("keydown", aoTecla, true);
      aoTecla = null;
    }
    overlay.classList.remove("esta-visivel");
    overlay.setAttribute("aria-hidden", "true");
    overlay.hidden = true;
  }

  /**
   * @param {boolean} valor
   */
  function resolver(valor) {
    if (!resolvendo) return;
    const fn = resolvendo;
    resolvendo = null;
    fechar();
    fn(valor);
  }

  botaoSim?.addEventListener("click", () => resolver(true));
  botaoNao?.addEventListener("click", () => resolver(false));

  /**
   * @param {{ titulo?: string, texto?: string }} [opcoes]
   * @returns {Promise<boolean>}
   */
  function pedir(opcoes = {}) {
    if (resolvendo) resolver(false);

    if (elTitulo) elTitulo.textContent = opcoes.titulo || "Confirmar?";
    if (elTexto) elTexto.textContent = opcoes.texto || "";

    overlay.hidden = false;
    overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => overlay.classList.add("esta-visivel"));
    botaoSim?.focus();

    aoTecla = (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        resolver(false);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        resolver(true);
      }
    };
    window.addEventListener("keydown", aoTecla, true);

    return new Promise((r) => {
      resolvendo = r;
    });
  }

  return {
    pedir,
    estaAberto: () => Boolean(resolvendo),
    fechar: () => resolver(false),
  };
}
