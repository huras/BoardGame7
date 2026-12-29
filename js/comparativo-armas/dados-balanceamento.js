/**
 * Única fonte de verdade do balanceamento de armas / criaturas / protagonista.
 * Altere este arquivo para atualizar gráfico, matrizes e rankings.
 */
export const PROTAGONISTA = {
  nivel: 1,
  atk: 1,
  hp: 10,
  def: 0,
  /** Ataques por segundo (ATB). */
  spd: 0.7,
};

/** Duração e amostragem do gráfico de dano acumulado. */
export const ANALISE = {
  duracaoSegundos: 60,
  passoSegundos: 0.25,
};

/**
 * bonusAtk / bonusSpd somam aos atributos base do protagonista.
 * cor é opcional; se omitida, a UI escolhe automaticamente.
 */
export const ARMAS = [
  { nome: "Pointy Stick", bonusAtk: 1, bonusSpd: 0 },
  { nome: "Wooden Spear", bonusAtk: 1, bonusSpd: 0.1 },
  { nome: "Stone Point Spear", bonusAtk: 1, bonusSpd: 0.2 },
  { nome: "Hunting Spear", bonusAtk: 2, bonusSpd: 0.2 },
  { nome: "Bronze Spear", bonusAtk: 3, bonusSpd: 0.3 },
  { nome: "Bronze Phallanx Spear", bonusAtk: 3, bonusSpd: 0.4 },
  { nome: "Iron Spear", bonusAtk: 4, bonusSpd: 0.45 },
  { nome: "Steel Spear", bonusAtk: 6, bonusSpd: 0.5 },
  { nome: "Hitaro Honza sama no Steel Spear", bonusAtk: 6, bonusSpd: 0.6 },
  { nome: "Obsidian Metal Spear", bonusAtk: 7, bonusSpd: 0.65 },
  { nome: "Meteorite Metal Spear", bonusAtk: 8, bonusSpd: 0.7 },
  { nome: "Goa'Uld Jaffar Staff", bonusAtk: 12, bonusSpd: 0.5 },
];

export const CRIATURAS = [
  {
    nome: "Warthog",
    drops: "1 Meat, 1 Hide",
    atk: 1,
    hp: 1,
    def: 0,
    spd: 0.65,
  },
  {
    nome: "Gazelle",
    drops: "3 Meat, 1 Hide",
    atk: 1,
    hp: 3,
    def: 0,
    spd: 0.9,
  },
  {
    nome: "Lioness",
    drops: "2 Hide",
    atk: 3,
    hp: 2,
    def: 0,
    spd: 1,
  },
  {
    nome: "Lion",
    drops: "2 Hide, 1 Mane",
    atk: 3,
    hp: 4,
    def: 0,
    spd: 1.05,
  },
  {
    nome: "Zebra",
    drops: "6 Meat, 2 Hide",
    atk: 3,
    hp: 3,
    def: 0,
    spd: 1.1,
  },
  {
    nome: "Elephant",
    drops: "20 Meat, 2 Hide",
    atk: 3,
    hp: 10,
    def: 1,
    spd: 0.5,
  },
];

/**
 * Armaduras equipáveis. bonusDef soma à DEF base do protagonista quando ativa.
 * custo: materiais necessários (só referência de balanceamento).
 */
export const ARMADURAS = [
  {
    id: "leather-armor",
    nome: "Leather Armor",
    bonusDef: 1,
    custo: { Hide: 10 },
  },
  {
    id: "studded-leather-armor",
    nome: "Studded Leather Armor",
    bonusDef: 2,
    custo: { Hide: 50 },
  },
];

export const CORES_PADRAO = [
  "#7ec8f0",
  "#78c8a0",
  "#e8c878",
  "#e87878",
  "#9ad4f0",
  "#c8a878",
  "#a8e0ff",
  "#5eb8e8",
  "#f0a060",
  "#d080a0",
  "#90d0b8",
  "#e8e0a0",
];
