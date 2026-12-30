/**
 * Candidatos a menu da terceira pessoa. Cada um é carregado só quando escolhido.
 *
 * @typedef {{
 *   cena: import("three").Scene,
 *   camera: import("three").PerspectiveCamera,
 *   posProcesso: import("./render/pos-processo-menu.js").OpcoesPosMenu,
 *   exposicao?: number,
 *   atualizar: (dt: number, quadro: { ponteiro: { x: number, y: number }, movimento: number, reduzido: boolean }) => void,
 *   redimensionar?: (aspecto: number) => void,
 *   aoSelecionar: (indice: number, tela: string) => void,
 *   aoOcultar?: (oculto: boolean) => void,
 *   aoIniciar: () => number,
 *   trocarElenco?: (tipo: string) => Promise<void>,
 *   liberar: () => void,
 * }} CenaMenu
 *
 * @typedef {{
 *   renderer: import("three").WebGLRenderer,
 *   qualidade: import("./render/qualidade.js").Qualidade,
 *   progresso: (fracao: number, texto?: string) => Promise<void>,
 * }} ContextoMenu
 */

/** @type {Record<string, { rotulo: string, carregar: () => Promise<(c: ContextoMenu) => Promise<CenaMenu>> }>} */
export const MENUS = {
  "por-do-sol": {
    rotulo: "Pôr do sol",
    carregar: () => import("./por-do-sol/criar-por-do-sol.js").then((m) => m.criarPorDoSol),
  },
  "savana-lunar": {
    rotulo: "Savana ao luar",
    carregar: () => import("./savana-lunar/criar-savana-lunar.js").then((m) => m.criarSavanaLunar),
  },
  "savana-amanhecer": {
    rotulo: "Savana ao amanhecer",
    carregar: () => import("./savana-amanhecer/criar-savana-amanhecer.js").then((m) => m.criarSavanaAmanhecer),
  },
  "baoba-noturno": {
    rotulo: "Baobá e aldeia",
    carregar: () => import("./baoba-noturno/criar-baoba-noturno.js").then((m) => m.criarBaobaNoturno),
  },
  "bando-leoes": {
    rotulo: "Bando de leões",
    carregar: () => import("./bando-leoes/criar-bando-leoes.js").then((m) => m.criarBandoLeoes),
  },
  "abrigo-prata": {
    rotulo: "Abrigo de prata",
    carregar: () => import("./abrigo-prata/criar-abrigo-prata.js").then((m) => m.criarAbrigoPrata),
  },
};

export const MENU_PADRAO = "por-do-sol";
