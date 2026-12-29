/**
 * Character catalog — portraits and display names.
 * Add characters here; dialogue scripts only reference personagemId.
 */

export const PERSONAGENS = Object.freeze({
  // --- Asian Isekai · Ambermane ---
  astrid: Object.freeze({
    id: "astrid",
    nome: "Astrid Ambermane",
    nomeCurto: "Astrid",
    triboId: "ambermane",
    retrato: "assets/cards/characters/ambermane/blades/astrid/frontal-shot.png",
  }),
  freya: Object.freeze({
    id: "freya",
    nome: "Freya Ambermane",
    nomeCurto: "Freya",
    triboId: "ambermane",
    retrato: "assets/cards/characters/ambermane/blades/freya/frontal-shot.png",
  }),
  sigrid: Object.freeze({
    id: "sigrid",
    nome: "Sigrid Ambermane",
    nomeCurto: "Sigrid",
    triboId: "ambermane",
    retrato: "assets/cards/characters/ambermane/blades/sigrid/frontal-shot.png",
  }),
  ingrid: Object.freeze({
    id: "ingrid",
    nome: "Ingrid Ambermane",
    nomeCurto: "Ingrid",
    triboId: "ambermane",
    retrato: "assets/cards/characters/ambermane/blades/ingrid/frontal-shot.png",
  }),

  // --- Asian Isekai · comitiva da princesa ---
  mei: Object.freeze({
    id: "mei",
    nome: "Princesa Mei",
    nomeCurto: "Mei",
    sagaId: "asian-isekai",
    papel: "princesa",
    retrato: "assets/placeholders/characters/ai-mei.png",
  }),
  yuki: Object.freeze({
    id: "yuki",
    nome: "Yuki",
    nomeCurto: "Yuki",
    sagaId: "asian-isekai",
    papel: "guarda-costas",
    retrato: "assets/placeholders/characters/ai-yuki.png",
  }),
  sora: Object.freeze({
    id: "sora",
    nome: "Sora",
    nomeCurto: "Sora",
    sagaId: "asian-isekai",
    papel: "guarda-costas",
    retrato: "assets/placeholders/characters/ai-sora.png",
  }),
  rin: Object.freeze({
    id: "rin",
    nome: "Rin",
    nomeCurto: "Rin",
    sagaId: "asian-isekai",
    papel: "guarda-costas",
    retrato: "assets/placeholders/characters/ai-rin.png",
  }),
  kaori: Object.freeze({
    id: "kaori",
    nome: "Kaori",
    nomeCurto: "Kaori",
    sagaId: "asian-isekai",
    papel: "guarda-ousada",
    retrato: "assets/placeholders/characters/ai-kaori.png",
  }),

  // --- Tribo dos Ossos · clareira ---
  nia: Object.freeze({
    id: "nia",
    nome: "Nia",
    nomeCurto: "Nia",
    idade: 30,
    sagaId: "bone-tribe",
    papel: "guerreira-veterana",
    retrato: "assets/placeholders/characters/bt-nia.png",
  }),
  kesi: Object.freeze({
    id: "kesi",
    nome: "Kesi",
    nomeCurto: "Kesi",
    idade: 22,
    sagaId: "bone-tribe",
    papel: "guerreira-novata",
    retrato: "assets/placeholders/characters/bt-kesi.png",
  }),
  amara: Object.freeze({
    id: "amara",
    nome: "Amara",
    nomeCurto: "Amara",
    idade: 34,
    sagaId: "bone-tribe",
    papel: "lider",
    retrato: "assets/placeholders/characters/bt-amara.png",
  }),
  veda: Object.freeze({
    id: "veda",
    nome: "Veda",
    nomeCurto: "Veda",
    idade: 27,
    sagaId: "bone-tribe",
    papel: "batedora-rival",
    retrato: "assets/placeholders/characters/bt-rival-osso.png",
  }),

  // --- Isekai Fantasy · Limiar ---
  "isekai-angel": Object.freeze({
    id: "isekai-angel",
    nome: "Anjo do Isekai",
    nomeCurto: "Anjo",
    sagaId: "isekai-fantasy",
    retrato:
      "assets/cards/characters/isekai-fantasy/isekai-angel/frontal-shot.png",
  }),

  // --- Ponte da Selva · pedágio da ponte ---
  naya: Object.freeze({
    id: "naya",
    nome: "Naya",
    nomeCurto: "Naya",
    papel: "guardia-ponte",
    retrato: "assets/cards/characters/jungle-bridge/naya/frontal-shot.png",
    retratoCostas: "assets/cards/characters/jungle-bridge/naya/back-shot.png",
    poses: Object.freeze({
      "back-shot":
        "assets/cards/characters/jungle-bridge/naya/back-shot.png",
      "back-look":
        "assets/cards/characters/jungle-bridge/naya/back-look.png",
      "left-look":
        "assets/cards/characters/jungle-bridge/naya/left-look.png",
      frontal: "assets/cards/characters/jungle-bridge/naya/frontal-shot.png",
      falando: "assets/cards/characters/jungle-bridge/naya/falando.png",
    }),
  }),

  // --- Guilda do Lote Negro · 9 irmãs ---
  selene: Object.freeze({
    id: "selene",
    nome: "Selene",
    nomeCurto: "Selene",
    sagaId: "bitter-guild",
    papel: "irmã-coroa",
    retrato: "assets/placeholders/characters/bg-selene.png",
  }),
  vera: Object.freeze({
    id: "vera",
    nome: "Vera",
    nomeCurto: "Vera",
    sagaId: "bitter-guild",
    papel: "irmã-coroa",
    retrato: "assets/placeholders/characters/bg-vera.png",
  }),
  iris: Object.freeze({
    id: "iris",
    nome: "Iris",
    nomeCurto: "Iris",
    sagaId: "bitter-guild",
    papel: "irmã-coroa",
    retrato: "assets/placeholders/characters/bg-iris.png",
  }),
  mara: Object.freeze({
    id: "mara",
    nome: "Mara",
    nomeCurto: "Mara",
    sagaId: "bitter-guild",
    papel: "irmã-mercantil",
    retrato: "assets/placeholders/characters/bg-mara.png",
  }),
  livia: Object.freeze({
    id: "livia",
    nome: "Livia",
    nomeCurto: "Livia",
    sagaId: "bitter-guild",
    papel: "irmã-mercantil",
    retrato: "assets/placeholders/characters/bg-livia.png",
  }),
  nessa: Object.freeze({
    id: "nessa",
    nome: "Nessa",
    nomeCurto: "Nessa",
    sagaId: "bitter-guild",
    papel: "irmã-mercantil",
    retrato: "assets/placeholders/characters/bg-nessa.png",
  }),
  rook: Object.freeze({
    id: "rook",
    nome: "Rook",
    nomeCurto: "Rook",
    sagaId: "bitter-guild",
    papel: "irmã-sombra",
    retrato: "assets/placeholders/characters/bg-rook.png",
  }),
  cass: Object.freeze({
    id: "cass",
    nome: "Cass",
    nomeCurto: "Cass",
    sagaId: "bitter-guild",
    papel: "irmã-sombra",
    retrato: "assets/placeholders/characters/bg-cass.png",
  }),
  wren: Object.freeze({
    id: "wren",
    nome: "Wren",
    nomeCurto: "Wren",
    sagaId: "bitter-guild",
    papel: "irmã-sombra",
    retrato: "assets/placeholders/characters/bg-wren.png",
  }),
  juno: Object.freeze({
    id: "juno",
    nome: "Juno",
    nomeCurto: "Juno",
    sagaId: "bitter-guild",
    papel: "adventurer",
    retrato: "assets/placeholders/characters/bg-juno.png",
  }),
  sable: Object.freeze({
    id: "sable",
    nome: "Sable",
    nomeCurto: "Sable",
    sagaId: "bitter-guild",
    papel: "adventurer",
    retrato: "assets/placeholders/characters/bg-sable.png",
  }),
});

const PERSONAGENS_FEMININOS = new Set([
  "astrid",
  "freya",
  "sigrid",
  "ingrid",
  "mei",
  "yuki",
  "sora",
  "rin",
  "kaori",
  "nia",
  "kesi",
  "amara",
  "veda",
  "isekai-angel",
  "naya",
  "selene",
  "vera",
  "iris",
  "mara",
  "livia",
  "nessa",
  "rook",
  "cass",
  "wren",
  "juno",
  "sable",
]);

export function obterPersonagem(id) {
  return PERSONAGENS[id] || null;
}

export function ehPersonagemFeminina(id) {
  return PERSONAGENS_FEMININOS.has(id);
}
