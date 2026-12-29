import { montarCelulas } from "../dados/terreno.js";
import { criarUnidade } from "../dados/unidades.js";
import { clonarProfundo } from "../utilitarios.js";

const SPRITE_SLIME = "assets/fire-emblem/cat-womans/blue-slime-creature.png";

const LEGENDA = {
  p: "plano",
  f: "floresta",
  c: "colina",
  a: "agua",
  m: "muro",
  r: "ruina",
  R: "ruinaBloqueia",
};

/** Clareira compacta para a caçada aos slimes. */
const GRADE_SLIMES = [
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
  ["c", "p", "p", "f", "p", "p", "p", "p", "f", "p", "p", "c"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p"],
  ["p", "p", "p", "p", "p", "f", "p", "p", "p", "p", "p", "p"],
  ["f", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "f"],
  ["f", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "f"],
  ["p", "p", "p", "p", "p", "f", "p", "p", "p", "p", "p", "p"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p"],
  ["c", "p", "p", "f", "p", "p", "p", "p", "f", "p", "p", "c"],
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
];

const SPAWNS_PARTY = [
  { x: 2, y: 5 },
  { x: 2, y: 4 },
  { x: 2, y: 6 },
  { x: 1, y: 5 },
  { x: 1, y: 4 },
  { x: 1, y: 6 },
];

/**
 * @returns {object}
 */
export function criarMapaMissaoSlimes() {
  const mapa = montarCelulas(
    GRADE_SLIMES.map((linha) => linha.map((ch) => LEGENDA[ch] || "plano")),
  );
  mapa.seed = 0x516de001;
  mapa.estagioId = "missao-slimes";
  return mapa;
}

/**
 * @returns {object[]}
 */
export function criarInimigosMissaoSlimes() {
  return [
    criarUnidade({
      id: "ms-slime-1",
      nome: "Slime Azul",
      equipe: "inimigo",
      classe: "slime",
      x: 9,
      y: 4,
      sprite: SPRITE_SLIME,
    }),
    criarUnidade({
      id: "ms-slime-2",
      nome: "Slime Azul",
      equipe: "inimigo",
      classe: "slime",
      x: 10,
      y: 5,
      sprite: SPRITE_SLIME,
    }),
    criarUnidade({
      id: "ms-slime-3",
      nome: "Slime Azul",
      equipe: "inimigo",
      classe: "slime",
      x: 9,
      y: 6,
      sprite: SPRITE_SLIME,
    }),
    criarUnidade({
      id: "ms-slime-4",
      nome: "Slime Azul",
      equipe: "inimigo",
      classe: "slime",
      x: 8,
      y: 5,
      sprite: SPRITE_SLIME,
    }),
  ];
}

/**
 * Monta opções de partida para a missão com a party selecionada.
 * @param {object[]} unidadesSelecionadas
 */
export function opcoesPartidaMissaoSlimes(unidadesSelecionadas) {
  const mapa = criarMapaMissaoSlimes();
  const party = (unidadesSelecionadas || []).map((u, i) => {
    const c = clonarProfundo(u);
    const spawn = SPAWNS_PARTY[i] || SPAWNS_PARTY[SPAWNS_PARTY.length - 1];
    c.x = spawn.x;
    c.y = spawn.y;
    c.jaAgida = false;
    c.ocultaAteCena = false;
    c.equipe = "jogador";
    return c;
  });
  return {
    seed: 0x516de001,
    mapa,
    unidades: [...party, ...criarInimigosMissaoSlimes()],
    itensChao: [],
    aguardaRevelacao: false,
  };
}

export const META_MISSAO_SLIMES = {
  id: "missao-slimes",
  nome: "Caçada aos Slimes",
  rotuloCapitulo: "Missão",
  ost: "assets/fire-emblem/cat-womans/Goblin village Save Room.mp3",
  ostBatalha: "assets/fire-emblem/cat-womans/Last Tracker - Kill first slime.mp3",
};
