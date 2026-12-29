import {
  DIALOGO_APOS_PEGAR_ESPADA,
  DIALOGO_ESTAGIO_1_SLIME,
  DIALOGO_ESTAGIO_2_SLIMES,
  DIALOGO_ESTAGIO_3_EMBOSCADA,
  DIALOGO_ESTAGIO_3_ENCONTRO,
  DIALOGO_ESTAGIO_4_RIO,
  DIALOGO_ESTAGIO_4_SLIME_GIRLS,
  DIALOGO_FIM_ESTAGIO_4_CACADORAS,
  DIALOGO_ESTAGIO_5_ALDEIA,
  DIALOGO_ESTAGIO_5_ATAQUE,
  DIALOGO_FIM_ESTAGIO_5_CHEFE,
  DIALOGO_FIM_ESTAGIO_1,
  DIALOGO_FIM_ESTAGIO_2_BREKKA,
  DIALOGO_INTRO_ESTAGIO_1,
  DIALOGO_INTRO_ESTAGIO_2,
} from "./dialogos-intro.js";
import {
  HP_BONE_SKIRMISHER_CATIVA,
  criarBoneSkirmisher,
} from "./bone-skirmishers.js";
import { TIPOS_ITEM, criarInstanciaItem, criarItemChao } from "./itens.js";
import { criarUnidadesPalicada } from "./estruturas-mapa.js";
import { criarMapaAldeia, LAYOUT_ALDEIA } from "./mapa-aldeia.js";
import { montarCelulas } from "./terreno.js";
import { criarUnidade } from "./unidades.js";

const LEGENDA = {
  p: "plano",
  f: "floresta",
  c: "colina",
  a: "agua",
  m: "muro",
  t: "forte",
  o: "fogueira",
  r: "ruina",
  R: "ruinaBloqueia",
};

const SPRITE_SLIME = "assets/fire-emblem/cat-womans/blue-slime-creature.png";
const SPRITE_PROTAGONISTA = "assets/fire-emblem/cat-womans/protagonist-young-man-piece.png";
const SPRITE_BREKKA = "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-piece.png";
const SPRITE_BRIKA = "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-piece.png";
const SPRITE_SLIME_GIRL = "assets/fire-emblem/cat-womans/slime-girl-1-piece.png";
const SPRITE_SLIME_GIRL_ROSA =
  "assets/fire-emblem/cat-womans/pink-slime-girl-1-piece.png";
const SPRITE_SLIME_GIRL_VERDE =
  "assets/fire-emblem/cat-womans/green-slime-girl-1-piece.png";
const SPRITE_CHEFE = "assets/fire-emblem/cat-womans/goblin-female-chief-piece.png";
const SPRITE_RIVAL_1 = "assets/fire-emblem/cat-womans/rival-goblin-girl-1-piece.png";
const SPRITE_RIVAL_2 = "assets/fire-emblem/cat-womans/rival-goblin-girl-2-piece.png";
const SPRITE_RIVAL_3 = "assets/fire-emblem/cat-womans/rival-goblin-girl-3-piece.png";
const SPRITE_LOBO = "assets/fire-emblem/cat-womans/wolf-piece.png";
/** Inventário inicial da Brekka (lança 1–2). */
function itensBrekka() {
  return [
    criarInstanciaItem({
      id: "inv-lanca-brekka",
      tipo: TIPOS_ITEM.LANCA_TRIBAL,
    }),
  ];
}

/** Inventário inicial da Brika (faca + totem). */
function itensBrika() {
  return [
    criarInstanciaItem({
      id: "inv-faca-brika",
      tipo: TIPOS_ITEM.FACA_OSSO,
    }),
    criarInstanciaItem({
      id: "inv-totem-brika",
      tipo: TIPOS_ITEM.TOTEM_ANCESTRAL,
    }),
  ];
}

/**
 * @param {string[][]} grade
 */
function montarDeGrade(grade) {
  return montarCelulas(grade.map((linha) => linha.map((ch) => LEGENDA[ch] || "plano")));
}

/**
 * Stage 1 — clareira 12×10: Chaves fora do alcance do slime (mov 3+atk 1),
 * espada isekai enferrujada no chão entre os dois (revelada na cena do portal).
 * Ruínas em anel em torno do portal (3,5); R = bloqueio, r = andável.
 * Bloqueios: (3,3)(5,3)(2,4)(4,4)(4,6)(5,7). Portal (3,5) andável.
 * Chaves (1,5) · Portal (3,5) · Espada (4,5) · Slime (10,5) → dist Chaves↔Slime = 9 > 4.
 */
const GRADE_1 = [
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
  ["c", "p", "p", "f", "p", "p", "p", "p", "f", "p", "p", "c"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p"],
  ["p", "p", "p", "R", "p", "R", "p", "p", "p", "p", "p", "p"],
  ["f", "p", "R", "r", "R", "p", "p", "p", "p", "p", "p", "f"],
  ["f", "p", "p", "r", "p", "p", "p", "p", "p", "p", "p", "f"],
  ["p", "p", "r", "r", "R", "p", "p", "p", "p", "p", "p", "p"],
  ["p", "p", "p", "r", "p", "R", "p", "p", "p", "p", "p", "p"],
  ["c", "p", "p", "f", "p", "p", "p", "p", "f", "p", "p", "c"],
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
];

/**
 * Stage 2 — campo largo 16×10.
 * Slime próximo em (8,5): Chaves (mov 5) alcança e ataca.
 * Slimes distantes em (14,2), (14,5) e (14,8): mov 3 + atk 1 não alcançam
 * a zona de combate perto do slime da frente (fora do alcance um do outro).
 */
const GRADE_2 = [
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
  ["c", "p", "p", "f", "p", "p", "p", "p", "p", "p", "p", "p", "f", "p", "p", "c"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "f", "p", "p", "p", "p"],
  ["f", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "f"],
  ["f", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "f"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "f", "p", "p", "p", "p"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p"],
  ["c", "p", "p", "f", "p", "p", "p", "p", "p", "p", "p", "p", "f", "p", "p", "c"],
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
];

/**
 * Stage 4 — rio 22×16:
 * Norte: duas ilhas largas (NW / NE) cercadas de água.
 * Rio (y=4..8) de ponta a ponta, pontes 2 de largura em x=6–7 e x=14–15.
 * Sul: margem ampla (y=9..15) — party centrada, longe das pontes.
 */
const GRADE_4 = [
  ["a", "a", "p", "p", "p", "p", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "p", "p", "p", "p", "a", "a"],
  ["a", "p", "p", "f", "p", "p", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "p", "f", "p", "p", "p", "a"],
  ["a", "p", "p", "p", "p", "p", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "p", "p", "p", "p", "p", "a"],
  ["a", "p", "p", "p", "p", "p", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "p", "p", "p", "p", "p", "a"],
  ["a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a"],
  ["a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a"],
  ["a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a"],
  ["a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a"],
  ["a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a", "p", "p", "a", "a", "a", "a", "a", "a"],
  // Margem sul — Vexa (7,13) / Korba (13,14)
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p"],
  ["p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p"],
  ["c", "p", "p", "f", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "f", "p", "p", "c"],
  ["c", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "c"],
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
  ["c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c"],
  ["c", "c", "c", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "p", "c", "c", "c"],
];

/**
 * Stage 5 — floresta com:
 * - Oeste: área goblin em T (haste = caminho à aldeia; trave = posto junto à paliçada)
 * - Paliçada + um único portão
 * - Leste: clareira em pátio larga E–O e bem alta N–S (fora da paliçada)
 *
 * Norte = −tileY (−Z). Máscara da clareira (1 = plano), escala X×4 / Y×8:
 *   1 1 . . 1 1
 *   1 1 1 1 1 1
 *   1 1 1 1 1 1
 *   1 1 . . 1 1
 */
function montarGrade5() {
  const COLS = 34;
  const ROWS = 44;
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill("f"));
  const pintar = (x, y, id) => {
    if (y >= 0 && y < ROWS && x >= 0 && x < COLS) g[y][x] = id;
  };

  // —— Área goblin em T (oeste; miolo ~y 21) ——
  // Haste do T: caminho para a aldeia (oeste) — corredor até a borda sem floresta
  for (let x = 0; x <= 3; x++) {
    for (let y = 20; y <= 23; y++) pintar(x, y, "p");
  }
  // Trave do T: posto N–S encostado na paliçada (cabe party + 4 caçadoras)
  for (let x = 3; x <= 6; x++) {
    for (let y = 17; y <= 26; y++) pintar(x, y, "p");
  }
  // Uma única Cabana (Forte) 2×2 no posto (NW da trave)
  pintar(3, 17, "t");
  pintar(4, 17, "t");
  pintar(3, 18, "t");
  pintar(4, 18, "t");
  // Fogueira no miolo do posto
  pintar(4, 22, "o");

  // Paliçada (col 7) + um único portão no miolo da trave
  for (let y = 0; y < ROWS; y++) pintar(7, y, "m");
  for (const y of [20, 21, 22, 23]) pintar(7, y, "p");

  // —— Clareira leste: E–O×4, N–S×8 ——
  const OX = 8;
  const OY = 4;
  const SX = 4;
  const SY = 8;
  const MASK = [
    [1, 1, 0, 0, 1, 1],
    [1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1],
    [1, 1, 0, 0, 1, 1],
  ];
  for (let ly = 0; ly < MASK.length; ly++) {
    for (let lx = 0; lx < MASK[ly].length; lx++) {
      if (!MASK[ly][lx]) continue;
      for (let dy = 0; dy < SY; dy++) {
        for (let dx = 0; dx < SX; dx++) {
          pintar(OX + lx * SX + dx, OY + ly * SY + dy, "p");
        }
      }
    }
  }

  // Colinas no fundo leste / extremos N–S
  pintar(30, 3, "c");
  pintar(32, 8, "c");
  pintar(33, 16, "c");
  pintar(31, 24, "c");
  pintar(33, 30, "c");
  pintar(29, 35, "c");

  return g;
}

export const ESTAGIOS = [
  {
    id: "estagio-1",
    indice: 1,
    nome: "Clareira do Slime",
    rotuloCapitulo: "Prólogo",
    seed: 0x7e4a1b3c,
    ost: "assets/fire-emblem/cat-womans/Last Tracker.mp3",
    ostBatalha: "assets/fire-emblem/cat-womans/Last Tracker - Kill first slime.mp3",
    dialogoIntro: DIALOGO_INTRO_ESTAGIO_1,
    /** Roda ao coletar/equipar a espada, antes do slime entrar. */
    dialogoAposColetarItem: DIALOGO_APOS_PEGAR_ESPADA,
    dialogoAposRevelacaoItem: DIALOGO_ESTAGIO_1_SLIME,
    dialogoAoConcluir: DIALOGO_FIM_ESTAGIO_1,
    revelarAposColetarItem: TIPOS_ITEM.ESPADA_ISEKAI,
    cenaAbertura: "portalSpit",
    criarMapa: () => montarDeGrade(GRADE_1),
    criarUnidades: () => [
      criarUnidade({
        id: "j1",
        nome: "Chaves",
        equipe: "jogador",
        classe: "espadachim",
        x: 1,
        y: 5,
        nivel: 1,
        xp: 0,
        hpMax: 5,
        hp: 5,
        armaEquipada: null,
        sprite: SPRITE_PROTAGONISTA,
        // Oculto até o portal cuspir (snapVisual respeita ocultaAteCena)
        ocultaAteCena: true,
        itens: [
          criarInstanciaItem({
            id: "inv-relogio-chaves",
            tipo: TIPOS_ITEM.RELOGIO_TEMPORAL,
          }),
        ],
      }),
    ],
    criarUnidadesReveladas: () => [
      criarUnidade({
        id: "i1",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 10,
        y: 5,
        sprite: SPRITE_SLIME,
      }),
    ],
    /** Segundo slime após derrotar o primeiro + diálogo "Vish…" */
    criarUnidadesOnda2: () => [
      criarUnidade({
        id: "i2",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 11,
        y: 5,
        sprite: SPRITE_SLIME,
      }),
    ],
    criarItensChao: () => [
      criarItemChao({
        id: "item-espada-isekai-1",
        tipo: TIPOS_ITEM.ESPADA_ISEKAI,
        x: 4,
        y: 5,
        ocultoCena: true,
      }),
    ],
  },
  {
    id: "estagio-2",
    indice: 2,
    nome: "Irmãs na Moita",
    rotuloCapitulo: "Capítulo 1",
    seed: 0x51a3c0de,
    ost: "assets/fire-emblem/cat-womans/Shadows of the Savannah.mp3",
    ostBatalha: "assets/fire-emblem/cat-womans/Last Tracker - Slime Attack.mp3",
    // Continua à direita da clareira — Chaves entra pela esquerda
    dialogoIntro: DIALOGO_INTRO_ESTAGIO_2,
    dialogoPosRevelacao: DIALOGO_ESTAGIO_2_SLIMES,
    revelarInimigosAposDialogo: true,
    criarMapa: () => {
      const mapa = montarDeGrade(GRADE_2);
      // Touceiras onde Brekka (3,1) e Brika (3,8) se escondem
      mapa.moitas = [
        { x: 3, y: 1 },
        { x: 2, y: 1 },
        { x: 4, y: 1 },
        { x: 3, y: 8 },
        { x: 2, y: 8 },
        { x: 4, y: 8 },
      ];
      return mapa;
    },
    criarUnidades: () => [
      criarUnidade({
        id: "j1",
        nome: "Chaves",
        equipe: "jogador",
        classe: "espadachim",
        x: 1,
        y: 5,
        nivel: 1,
        xp: 0,
        hpMax: 5,
        hp: 5,
        sprite: SPRITE_PROTAGONISTA,
      }),
      // Espiãs: já absorveram ~50 XP da aura no estágio 1 (lore) — sobem aqui
      // Temporárias do jogador neste estágio (controláveis após revelarPeca)
      criarUnidade({
        id: "a1",
        nome: "Brekka",
        equipe: "jogador",
        classe: "goblinGuerrilha",
        x: 3,
        y: 1,
        xp: 50,
        sprite: SPRITE_BREKKA,
        itens: itensBrekka(),
        armaEquipada: TIPOS_ITEM.LANCA_TRIBAL,
        armaNome: "Lança Tribal",
        naoMove: true,
        ocultaAteCena: true,
        espiando: true,
      }),
      criarUnidade({
        id: "a2",
        nome: "Brika",
        equipe: "jogador",
        classe: "herbalista",
        x: 3,
        y: 8,
        xp: 50,
        sprite: SPRITE_BRIKA,
        itens: itensBrika(),
        armaEquipada: TIPOS_ITEM.FACA_OSSO,
        armaNome: "Faca de Osso",
        naoMove: true,
        ocultaAteCena: true,
        espiando: true,
      }),
    ],
    criarUnidadesReveladas: () => [
      // Frente: Chaves (mov 5) alcança avançando
      criarUnidade({
        id: "i1",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 8,
        y: 5,
        sprite: SPRITE_SLIME,
      }),
      // Fundo: mov 3 + atk 1 não alcança a luta na coluna ~7–8
      criarUnidade({
        id: "i2",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 14,
        y: 2,
        sprite: SPRITE_SLIME,
      }),
      criarUnidade({
        id: "i3",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 14,
        y: 8,
        sprite: SPRITE_SLIME,
      }),
      criarUnidade({
        id: "i4",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 14,
        y: 5,
        sprite: SPRITE_SLIME,
      }),
    ],
    /** Segunda onda após revelar Brekka/Brika (leste; evita tiles da onda 1) */
    criarUnidadesOnda2: () => [
      criarUnidade({
        id: "i5",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 15,
        y: 1,
        sprite: SPRITE_SLIME,
      }),
      criarUnidade({
        id: "i6",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 15,
        y: 3,
        sprite: SPRITE_SLIME,
      }),
      criarUnidade({
        id: "i7",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 15,
        y: 6,
        sprite: SPRITE_SLIME,
      }),
      criarUnidade({
        id: "i8",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 12,
        y: 4,
        sprite: SPRITE_SLIME,
      }),
    ],
    criarItensChao: () => [
      criarItemChao({
        id: "item-erva-hp-2",
        tipo: TIPOS_ITEM.ERVA_HP,
        nome: "HP Herb",
        x: 2,
        y: 8,
      }),
    ],
    dialogoAoConcluir: DIALOGO_FIM_ESTAGIO_2_BREKKA,
  },
  {
    id: "estagio-3",
    indice: 3,
    nome: "Emboscada da Slime Girl",
    rotuloCapitulo: "Estágio 3",
    seed: 0x3c91e7ab,
    ost: "assets/fire-emblem/cat-womans/The Lost Savannah.mp3",
    ostBatalha: "assets/fire-emblem/cat-womans/Last Tracker - Blue slime girl battle.mp3",
    dialogoIntro: DIALOGO_ESTAGIO_3_ENCONTRO,
    dialogoPosRevelacao: DIALOGO_ESTAGIO_3_EMBOSCADA,
    revelarInimigosAposDialogo: true,
    // Mesmo campo largo do estágio 2
    criarMapa: () => montarDeGrade(GRADE_2),
    criarUnidades: () => [
      criarUnidade({
        id: "j1",
        nome: "Chaves",
        equipe: "jogador",
        classe: "espadachim",
        x: 1,
        y: 5,
        nivel: 1,
        xp: 0,
        hpMax: 5,
        hp: 5,
        sprite: SPRITE_PROTAGONISTA,
      }),
      // Party do jogador a partir do estágio 3
      criarUnidade({
        id: "a1",
        nome: "Brekka",
        equipe: "jogador",
        classe: "goblinGuerrilha",
        x: 2,
        y: 4,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BREKKA,
        itens: itensBrekka(),
        armaEquipada: TIPOS_ITEM.LANCA_TRIBAL,
        armaNome: "Lança Tribal",
      }),
      criarUnidade({
        id: "a2",
        nome: "Brika",
        equipe: "jogador",
        classe: "herbalista",
        x: 2,
        y: 6,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BRIKA,
        itens: itensBrika(),
        armaEquipada: TIPOS_ITEM.FACA_OSSO,
        armaNome: "Faca de Osso",
      }),
    ],
    criarUnidadesReveladas: () => [
      criarUnidade({
        id: "i-boss",
        nome: "Slime Girl",
        equipe: "inimigo",
        classe: "slimeGirl",
        x: 12,
        y: 5,
        sprite: SPRITE_SLIME_GIRL,
      }),
      criarUnidade({
        id: "i1",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 11,
        y: 3,
        sprite: SPRITE_SLIME,
        invocadoraId: "i-boss",
      }),
      criarUnidade({
        id: "i2",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 13,
        y: 4,
        sprite: SPRITE_SLIME,
        invocadoraId: "i-boss",
      }),
      criarUnidade({
        id: "i3",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 13,
        y: 7,
        sprite: SPRITE_SLIME,
        invocadoraId: "i-boss",
      }),
    ],
    criarItensChao: () => [
      criarItemChao({
        id: "item-erva-hp-3",
        tipo: TIPOS_ITEM.ERVA_HP,
        nome: "HP Herb",
        x: 3,
        y: 7,
      }),
    ],
  },
  {
    id: "estagio-4",
    indice: 4,
    nome: "Rio das Caçadoras",
    rotuloCapitulo: "Estágio 4",
    seed: 0x9e2c4a71,
    ost: "assets/fire-emblem/cat-womans/The Lost Savannah.mp3",
    ostBatalha:
      "assets/fire-emblem/cat-womans/Last Tracker - Blue slime girl battle.mp3",
    dialogoIntro: DIALOGO_ESTAGIO_4_RIO,
    dialogoPosRevelacao: DIALOGO_ESTAGIO_4_SLIME_GIRLS,
    dialogoAoConcluir: DIALOGO_FIM_ESTAGIO_4_CACADORAS,
    revelarInimigosAposDialogo: true,
    criarMapa: () => montarDeGrade(GRADE_4),
    criarUnidades: () => [
      criarUnidade({
        id: "j1",
        nome: "Chaves",
        equipe: "jogador",
        classe: "espadachim",
        x: 10,
        y: 14,
        nivel: 1,
        xp: 0,
        hpMax: 5,
        hp: 5,
        sprite: SPRITE_PROTAGONISTA,
      }),
      criarUnidade({
        id: "a1",
        nome: "Brekka",
        equipe: "jogador",
        classe: "goblinGuerrilha",
        x: 8,
        y: 15,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BREKKA,
        itens: itensBrekka(),
        armaEquipada: TIPOS_ITEM.LANCA_TRIBAL,
        armaNome: "Lança Tribal",
      }),
      criarUnidade({
        id: "a2",
        nome: "Brika",
        equipe: "jogador",
        classe: "herbalista",
        x: 12,
        y: 15,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BRIKA,
        itens: itensBrika(),
        armaEquipada: TIPOS_ITEM.FACA_OSSO,
        armaNome: "Faca de Osso",
      }),
      // Bone Skirmishers — Korba / Vexa na margem sul
      criarBoneSkirmisher("vexa", { x: 7, y: 13 }),
      criarBoneSkirmisher("korba", { x: 13, y: 14 }),
      // Capturadas / imóveis até o campo limpar (80% do HP)
      criarBoneSkirmisher("rikka", {
        x: 3,
        y: 1,
        hp: HP_BONE_SKIRMISHER_CATIVA,
        naoMove: true,
      }),
      criarBoneSkirmisher("sarni", {
        x: 18,
        y: 1,
        hp: HP_BONE_SKIRMISHER_CATIVA,
        naoMove: true,
      }),
      // Slimes reativos: só atacam se alguém entrar no alcance (não perseguem)
      criarUnidade({
        id: "i-s1",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 6,
        y: 4,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s2",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 7,
        y: 5,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s3",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 6,
        y: 6,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s4",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 7,
        y: 7,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s5",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 14,
        y: 4,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s6",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 15,
        y: 5,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s7",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 14,
        y: 6,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s8",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 15,
        y: 7,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s9",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 5,
        y: 3,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s10",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 16,
        y: 3,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      // Fundo das pontes (ainda no rio)
      criarUnidade({
        id: "i-s11",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 6,
        y: 8,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s12",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 15,
        y: 8,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      // Centro da margem sul (perto da erva)
      criarUnidade({
        id: "i-s13",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 10,
        y: 11,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-s14",
        nome: "Slime Azul",
        equipe: "inimigo",
        classe: "slime",
        x: 12,
        y: 12,
        sprite: SPRITE_SLIME,
        iaReativa: true,
      }),
    ],
    // Só as slime girls entram com animação de revelação
    // iaReativa nas girls → spawns herdam e também ficam reativos
    criarUnidadesReveladas: () => [
      criarUnidade({
        id: "i-rosa",
        nome: "Slime Girl Rosa",
        equipe: "inimigo",
        classe: "slimeGirlRosa",
        x: 6,
        y: 3,
        sprite: SPRITE_SLIME_GIRL_ROSA,
        iaReativa: true,
      }),
      criarUnidade({
        id: "i-verde",
        nome: "Slime Girl Verde",
        equipe: "inimigo",
        classe: "slimeGirlVerde",
        x: 15,
        y: 3,
        sprite: SPRITE_SLIME_GIRL_VERDE,
        iaReativa: true,
      }),
    ],
    criarItensChao: () => [
      criarItemChao({
        id: "item-erva-hp-4",
        tipo: TIPOS_ITEM.ERVA_HP,
        nome: "HP Herb",
        x: 11,
        y: 12,
      }),
    ],
  },

  {
    id: "estagio-5",
    indice: 5,
    nome: "Paliçada da Aldeia",
    rotuloCapitulo: "Estágio 5",
    seed: 0x4b82d10f,
    ost: "assets/fire-emblem/cat-womans/Goblin village Save Room.mp3",
    ostBatalha: "assets/fire-emblem/cat-womans/Vs Goblin Rival Girls.mp3",
    // Intro parte no cue revelarInimigos ("Seis…") → ATAQUE → resto da aldeia
    dialogoIntro: DIALOGO_ESTAGIO_5_ALDEIA,
    dialogoPosRevelacao: DIALOGO_ESTAGIO_5_ATAQUE,
    dialogoAoConcluir: DIALOGO_FIM_ESTAGIO_5_CHEFE,
    revelarInimigosAposDialogo: true,
    criarMapa: () => montarDeGrade(montarGrade5()),
    criarUnidades: () => [
      // Defesa na trave do T (posto junto à paliçada)
      criarUnidade({
        id: "j1",
        nome: "Chaves",
        equipe: "jogador",
        classe: "espadachim",
        x: 5,
        y: 21,
        nivel: 1,
        xp: 0,
        hpMax: 5,
        hp: 5,
        sprite: SPRITE_PROTAGONISTA,
      }),
      criarUnidade({
        id: "a1",
        nome: "Brekka",
        equipe: "jogador",
        classe: "goblinGuerrilha",
        x: 4,
        y: 20,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BREKKA,
        itens: itensBrekka(),
        armaEquipada: TIPOS_ITEM.LANCA_TRIBAL,
        armaNome: "Lança Tribal",
      }),
      criarUnidade({
        id: "a2",
        nome: "Brika",
        equipe: "jogador",
        classe: "herbalista",
        x: 4,
        y: 23,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BRIKA,
        itens: itensBrika(),
        armaEquipada: TIPOS_ITEM.FACA_OSSO,
        armaNome: "Faca de Osso",
      }),
      // Observa o comando — não se move nem luta
      criarUnidade({
        id: "a-chefe",
        nome: "Chefe",
        equipe: "aliado",
        classe: "goblinChefe",
        x: 1,
        y: 21,
        sprite: SPRITE_CHEFE,
        capturavel: false,
        naoMove: true,
        somenteObserva: true,
      }),
      // Bone Skirmishers resgatadas — party do jogador neste estágio
      criarBoneSkirmisher("rikka", { equipe: "jogador", x: 5, y: 19 }),
      criarBoneSkirmisher("sarni", { equipe: "jogador", x: 5, y: 24 }),
      criarBoneSkirmisher("vexa", { equipe: "jogador", x: 6, y: 20 }),
      criarBoneSkirmisher("korba", { equipe: "jogador", x: 6, y: 23 }),
    ],
    criarUnidadesReveladas: () => [
      // Onda 1 — 8 lobos (assalto pelo portão)
      criarUnidade({
        id: "i-lobo-1",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 14,
        y: 8,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-2",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 18,
        y: 12,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-3",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 12,
        y: 16,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-4",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 20,
        y: 18,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-5",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 16,
        y: 21,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-6",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 12,
        y: 24,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-7",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 18,
        y: 26,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-8",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 14,
        y: 32,
        sprite: SPRITE_LOBO,
        marcadorOnda: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      // Onda final — rivais + 1 lobo-guarda cada (não se movem até os 8 caírem)
      criarUnidade({
        id: "i-rival-1",
        nome: "Goblin Rival",
        equipe: "inimigo",
        classe: "goblinRival",
        x: 28,
        y: 10,
        sprite: SPRITE_RIVAL_1,
        segurarEnquantoMarcador: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-guarda-1",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 26,
        y: 10,
        sprite: SPRITE_LOBO,
        segurarEnquantoMarcador: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-rival-2",
        nome: "Goblin Rival",
        equipe: "inimigo",
        classe: "goblinRival",
        x: 30,
        y: 21,
        sprite: SPRITE_RIVAL_2,
        segurarEnquantoMarcador: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-guarda-2",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 28,
        y: 21,
        sprite: SPRITE_LOBO,
        segurarEnquantoMarcador: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-rival-3",
        nome: "Goblin Rival",
        equipe: "inimigo",
        classe: "goblinRival",
        x: 27,
        y: 32,
        sprite: SPRITE_RIVAL_3,
        segurarEnquantoMarcador: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
      criarUnidade({
        id: "i-lobo-guarda-3",
        nome: "Lobo",
        equipe: "inimigo",
        classe: "lobo",
        x: 26,
        y: 31,
        sprite: SPRITE_LOBO,
        segurarEnquantoMarcador: "assaltoLobos",
        iaAlvoIdPreferido: "a-chefe",
      }),
    ],
    criarItensChao: () => [
      criarItemChao({
        id: "item-comida-5a",
        tipo: TIPOS_ITEM.ERVA_HP,
        nome: "Comida da tribo",
        x: 5,
        y: 18,
      }),
      criarItemChao({
        id: "item-comida-5b",
        tipo: TIPOS_ITEM.ERVA_HP,
        nome: "Comida da tribo",
        x: 6,
        y: 25,
      }),
    ],
  },

  {
    id: "estagio-6",
    indice: 6,
    nome: "Aldeia Goblin",
    rotuloCapitulo: "Estágio 6",
    seed: 0x616c6465,
    ost: "assets/fire-emblem/cat-womans/Goblin village Save Room.mp3",
    /** Hub de cidade — sem batalha de capítulo. */
    somenteHub: true,
    criarMapa: () => criarMapaAldeia(),
    criarUnidades: () => [
      criarUnidade({
        id: "j1",
        nome: "Chaves",
        equipe: "jogador",
        classe: "espadachim",
        x: LAYOUT_ALDEIA.spawnX,
        y: LAYOUT_ALDEIA.spawnY,
        nivel: 1,
        xp: 0,
        hpMax: 5,
        hp: 5,
        sprite: SPRITE_PROTAGONISTA,
      }),
      criarUnidade({
        id: "a1",
        nome: "Brekka",
        equipe: "jogador",
        classe: "goblinGuerrilha",
        x: LAYOUT_ALDEIA.spawnX - 1,
        y: LAYOUT_ALDEIA.spawnY - 1,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BREKKA,
        itens: itensBrekka(),
        armaEquipada: TIPOS_ITEM.LANCA_TRIBAL,
        armaNome: "Lança Tribal",
      }),
      criarUnidade({
        id: "a2",
        nome: "Brika",
        equipe: "jogador",
        classe: "herbalista",
        x: LAYOUT_ALDEIA.spawnX - 1,
        y: LAYOUT_ALDEIA.spawnY + 1,
        nivel: 2,
        hpMax: 27,
        hp: 27,
        sprite: SPRITE_BRIKA,
        itens: itensBrika(),
        armaEquipada: TIPOS_ITEM.FACA_OSSO,
        armaNome: "Faca de Osso",
      }),
      criarUnidade({
        id: "a-chefe",
        nome: "Chefe",
        equipe: "aliado",
        classe: "goblinChefe",
        x: LAYOUT_ALDEIA.cabanaChefe.x - 1,
        y: LAYOUT_ALDEIA.spawnY,
        sprite: SPRITE_CHEFE,
        capturavel: false,
        naoMove: true,
        somenteObserva: true,
      }),
      criarBoneSkirmisher("rikka", {
        equipe: "jogador",
        x: LAYOUT_ALDEIA.spawnX + 1,
        y: LAYOUT_ALDEIA.spawnY - 1,
      }),
      criarBoneSkirmisher("sarni", {
        equipe: "jogador",
        x: LAYOUT_ALDEIA.spawnX + 1,
        y: LAYOUT_ALDEIA.spawnY + 1,
      }),
      criarBoneSkirmisher("vexa", {
        equipe: "jogador",
        x: LAYOUT_ALDEIA.spawnX + 2,
        y: LAYOUT_ALDEIA.spawnY,
      }),
      criarBoneSkirmisher("korba", {
        equipe: "jogador",
        x: LAYOUT_ALDEIA.spawnX,
        y: LAYOUT_ALDEIA.spawnY + 2,
      }),
    ],
  },
];

/**
 * @param {number} indice 1-based
 */
export function obterEstagio(indice) {
  return ESTAGIOS.find((e) => e.indice === indice) || ESTAGIOS[0];
}

export function totalEstagios() {
  return ESTAGIOS.length;
}

/**
 * @param {object} estagio
 */
export function opcoesPartidaDoEstagio(estagio) {
  const mapa = estagio.criarMapa();
  // Seed + id no mapa: hinterland visual / continuações de borda por fase
  mapa.seed = estagio.seed ?? estagio.indice ?? 1;
  mapa.estagioId = estagio.id;
  return {
    seed: estagio.seed,
    mapa,
    unidades: [...estagio.criarUnidades(), ...criarUnidadesPalicada(mapa)],
    itensChao: estagio.criarItensChao ? estagio.criarItensChao() : [],
    aguardaRevelacao: Boolean(
      estagio.criarUnidadesReveladas &&
        (estagio.revelarAposColetarItem ||
          estagio.revelarInimigosAposDialogo),
    ),
  };
}

/** Compat: defaults do estágio 1 */
export function criarMapaDemo() {
  return obterEstagio(1).criarMapa();
}

export function criarUnidadesDemo() {
  return obterEstagio(1).criarUnidades();
}

export const SEED_DEMO = ESTAGIOS[0].seed;
