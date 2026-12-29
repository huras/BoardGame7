/**
 * Bone Skirmishers — infantaria melee base da facção osso.
 * Rikka, Sarni, Vexa, Korba: frontline/flanker rápida, armadura mínima, hit-and-run.
 */
import { TIPOS_ITEM, criarInstanciaItem, obterDefItem } from "./itens.js";
import { CLASSES, criarUnidade } from "./unidades.js";

export const SPRITE_BONE_SKIRMISHER = Object.freeze({
  rikka: "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-1-piece.png",
  sarni: "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-2-piece.png",
  vexa: "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-3-piece.png",
  korba: "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-4-piece.png",
});

/** Ids estáveis usados em câmera/diálogo/estágios. */
export const IDS_BONE_SKIRMISHER = Object.freeze({
  rikka: "a-cacadora-1",
  sarni: "a-cacadora-2",
  vexa: "a-cacadora-3",
  korba: "a-cacadora-4",
});

/**
 * Kit por personagem: arma de osso curta distinta (espada / adaga / faca / clava).
 * @type {Readonly<Record<string, { id: string, nome: string, sprite: string, arma: string }>>}
 */
export const CATALOGO_BONE_SKIRMISHER = Object.freeze({
  rikka: {
    id: IDS_BONE_SKIRMISHER.rikka,
    nome: "Rikka",
    sprite: SPRITE_BONE_SKIRMISHER.rikka,
    arma: TIPOS_ITEM.ESPADA_CURTA_OSSO,
  },
  sarni: {
    id: IDS_BONE_SKIRMISHER.sarni,
    nome: "Sarni",
    sprite: SPRITE_BONE_SKIRMISHER.sarni,
    arma: TIPOS_ITEM.FACA_OSSO,
  },
  vexa: {
    id: IDS_BONE_SKIRMISHER.vexa,
    nome: "Vexa",
    sprite: SPRITE_BONE_SKIRMISHER.vexa,
    arma: TIPOS_ITEM.ADAGA_OSSO,
  },
  korba: {
    id: IDS_BONE_SKIRMISHER.korba,
    nome: "Korba",
    sprite: SPRITE_BONE_SKIRMISHER.korba,
    arma: TIPOS_ITEM.CLUBE_OSSO,
  },
});

export const HP_BONE_SKIRMISHER = CLASSES.boneSkirmisher.hpMax;
export const HP_BONE_SKIRMISHER_CATIVA = Math.round(HP_BONE_SKIRMISHER * 0.8);

/**
 * @param {keyof typeof CATALOGO_BONE_SKIRMISHER} chave
 * @param {object} [overrides] x, y, equipe, naoMove, hp, nivel, …
 */
export function criarBoneSkirmisher(chave, overrides = {}) {
  const def = CATALOGO_BONE_SKIRMISHER[chave];
  if (!def) {
    throw new Error(`[bone-skirmishers] chave desconhecida: ${chave}`);
  }
  const metaArma = obterDefItem(def.arma);
  return criarUnidade({
    id: def.id,
    nome: def.nome,
    equipe: "aliado",
    classe: "boneSkirmisher",
    sprite: def.sprite,
    capturavel: false,
    armaEquipada: def.arma,
    armaNome: metaArma?.nome || "Arma de Osso",
    itens: [
      criarInstanciaItem({
        id: `inv-${chave}-arma`,
        tipo: def.arma,
      }),
    ],
    ...overrides,
  });
}

/**
 * As quatro skirmishers (ordem Rikka → Sarni → Vexa → Korba).
 * @param {Partial<Record<keyof typeof CATALOGO_BONE_SKIRMISHER, object>>} [porChave]
 */
export function criarGrupoBoneSkirmishers(porChave = {}) {
  return /** @type {const} */ (["rikka", "sarni", "vexa", "korba"]).map(
    (chave) => criarBoneSkirmisher(chave, porChave[chave] || {}),
  );
}
