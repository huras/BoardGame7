/** Atalhos para os menus 3D. `menu` é a chave em MENUS (js/terceira-pessoa/menus/registro-menus.js). */
const MENUS_DEMOS = [
  ["por-do-sol", "Pôr do Sol", "Vale ao pôr do sol visto de um mirante."],
  ["savana-lunar", "Savana ao Luar", "Savana sob a lua cheia, vista rente ao capim entre duas rochas."],
  ["savana-amanhecer", "Savana ao Amanhecer", "Savana ao amanhecer vista de um mirante gramado, com o rio serpenteando na bruma."],
  ["baoba-noturno", "Baobá e Aldeia", "Baobá sob a lua cheia e a Via Láctea, com uma aldeia acesa ao fundo."],
  ["bando-leoes", "Bando de Leões", "Um leão entre duas leoas no capim dourado, em contraluz de fim de tarde."],
  ["abrigo-prata", "Abrigo de Prata", "Duas exploradoras de traje prateado na entrada de um abrigo de palha, ao lado da lavoura."],
];

export const demosMenus = MENUS_DEMOS.map(([menu, titulo, descricao]) => ({
  menu,
  arquivo: `menu-terceira-pessoa.html?menu=${menu}`,
  capa: `assets/demos/menus/${menu}.webp`,
  titulo,
  descricao,
  categoria: "menus",
  tags: ["Three.js", "menu"],
}));
