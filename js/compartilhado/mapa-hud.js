/**
 * HUD compartilhado das páginas de tabuleiro: seletor de mapa + menu sanduíche.
 */

export const MAPAS_TABULEIRO = Object.freeze([
  Object.freeze({
    id: "biomas",
    href: "tabuleiro-biomas.html",
    nome: "Biomas",
  }),
  Object.freeze({
    id: "aneis",
    href: "tabuleiro-aneis.html",
    nome: "Anéis",
  }),
  Object.freeze({
    id: "elos",
    href: "tabuleiro-elos.html",
    nome: "Elos 3×3",
  }),
  Object.freeze({
    id: "espiral",
    href: "tabuleiro-espiral.html",
    nome: "Espiral",
  }),
  Object.freeze({
    id: "espiral-espacada",
    href: "tabuleiro-espiral-espacada.html",
    nome: "Espiral espaçada",
  }),
  Object.freeze({
    id: "vitrine",
    href: "vitrine-tabuleiro.html",
    nome: "Vitrine 3×3",
  }),
]);

/**
 * @returns {string | null}
 */
export function idMapaAtual() {
  const arquivo = window.location.pathname.split("/").pop() || "";
  return MAPAS_TABULEIRO.find((mapa) => mapa.href === arquivo)?.id ?? null;
}

/**
 * @param {HTMLSelectElement | null} seletor
 * @param {string | null} atual
 */
function preencherSeletor(seletor, atual) {
  if (!seletor) return;
  seletor.replaceChildren(
    ...MAPAS_TABULEIRO.map((mapa) => {
      const opcao = document.createElement("option");
      opcao.value = mapa.href;
      opcao.textContent = mapa.nome;
      if (mapa.id === atual) opcao.selected = true;
      return opcao;
    }),
  );
}

/**
 * @param {HTMLElement | null} nav
 * @param {string | null} atual
 */
function preencherNav(nav, atual) {
  if (!nav) return;
  nav.replaceChildren(
    ...MAPAS_TABULEIRO.map((mapa) => {
      const link = document.createElement("a");
      link.className = "mapa-menu__link";
      link.href = mapa.href;
      link.textContent = mapa.nome;
      if (mapa.id === atual) {
        link.setAttribute("aria-current", "page");
        link.classList.add("mapa-menu__link--atual");
      }
      return link;
    }),
  );
}

/**
 * Liga header (seletor) + menu sanduíche em qualquer página de tabuleiro.
 * @param {{
 *   aoEscapar?: () => void,
 *   aoMudarMenu?: (aberto: boolean) => void,
 * }} [opcoes]
 */
export function ativarMapaHud(opcoes = {}) {
  const { aoEscapar, aoMudarMenu } = opcoes;
  const atual = idMapaAtual();

  const elToggle = document.querySelector("[data-menu-toggle]");
  const elMenu = document.querySelector("[data-menu]");
  const elFundo = document.querySelector("[data-menu-fundo]");
  const elFechar = document.querySelector("[data-menu-fechar]");

  for (const seletor of document.querySelectorAll("[data-mapa-teste]")) {
    preencherSeletor(/** @type {HTMLSelectElement} */ (seletor), atual);
    seletor.addEventListener("change", () => {
      const destino = /** @type {HTMLSelectElement} */ (seletor).value;
      const arquivo = window.location.pathname.split("/").pop() || "";
      if (destino && destino !== arquivo) window.location.assign(destino);
    });
  }

  preencherNav(document.querySelector("[data-mapa-nav]"), atual);

  function menuAberto() {
    return elMenu?.classList.contains("esta-aberto") ?? false;
  }

  /**
   * @param {boolean} aberto
   */
  function definirMenuAberto(aberto) {
    if (!elMenu || !elToggle || !elFundo) return;
    elMenu.hidden = false;
    elFundo.hidden = false;
    void elMenu.offsetWidth;
    elMenu.classList.toggle("esta-aberto", aberto);
    elMenu.setAttribute("aria-hidden", aberto ? "false" : "true");
    elFundo.setAttribute("aria-hidden", aberto ? "false" : "true");
    elToggle.setAttribute("aria-expanded", aberto ? "true" : "false");
    aoMudarMenu?.(aberto);
    if (!aberto) {
      const fechar = () => {
        if (menuAberto()) return;
        elMenu.hidden = true;
        elFundo.hidden = true;
      };
      elMenu.addEventListener("transitionend", fechar, { once: true });
      window.setTimeout(fechar, 320);
    }
  }

  elToggle?.addEventListener("click", () => definirMenuAberto(!menuAberto()));
  elFechar?.addEventListener("click", () => definirMenuAberto(false));
  elFundo?.addEventListener("click", () => definirMenuAberto(false));

  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (menuAberto()) {
      ev.preventDefault();
      definirMenuAberto(false);
      return;
    }
    aoEscapar?.();
  });

  return { menuAberto, definirMenuAberto };
}
