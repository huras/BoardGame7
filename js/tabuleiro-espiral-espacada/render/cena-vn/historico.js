/**
 * Log da conversa (falas já ditas), no padrão de visual novel.
 */

/**
 * @param {HTMLElement} raiz
 * @param {{ aoFechar?: () => void }} [opcoes]
 */
export function criarHistorico(raiz, { aoFechar } = {}) {
  const el = document.createElement("section");
  el.className = "cena-vn__historico";
  el.hidden = true;
  el.setAttribute("aria-label", "Histórico da conversa");
  el.innerHTML = `
    <header class="cena-vn__historico-cabeca">
      <h2 class="cena-vn__historico-titulo">Log</h2>
      <button type="button" class="cena-vn__historico-fechar" data-historico-fechar>
        Fechar
      </button>
    </header>
    <ol class="cena-vn__historico-lista" data-historico-lista></ol>
  `;
  const elLista = el.querySelector("[data-historico-lista]");
  const elFechar = el.querySelector("[data-historico-fechar]");
  raiz.appendChild(el);

  /**
   * @param {string} nome
   * @param {string} texto
   */
  function registrar(nome, texto) {
    const item = document.createElement("li");
    item.className = "cena-vn__historico-item";
    const elNome = document.createElement("p");
    elNome.className = "cena-vn__historico-nome";
    elNome.textContent = nome;
    const elTexto = document.createElement("p");
    elTexto.className = "cena-vn__historico-texto";
    elTexto.textContent = texto;
    item.append(elNome, elTexto);
    elLista.appendChild(item);
  }

  function abrir() {
    el.hidden = false;
    elLista.scrollTop = elLista.scrollHeight;
    elFechar.focus();
  }

  function fechar() {
    if (el.hidden) return;
    el.hidden = true;
    aoFechar?.();
  }

  elFechar.addEventListener("click", fechar);

  return Object.freeze({
    registrar,
    abrir,
    fechar,
    get aberto() {
      return !el.hidden;
    },
  });
}
