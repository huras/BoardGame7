import { SLOTS_ITEM_MAX } from "../params.js";

/** Itens de chão / inventário. */
export const TIPOS_ITEM = Object.freeze({
  BASTAO: "bastao",
  ESPADA_ISEKAI: "espadaIsekai",
  FACA_OSSO: "facaOsso",
  /** Bone Skirmisher — lâmina curta de osso. */
  ESPADA_CURTA_OSSO: "espadaCurtaOsso",
  /** Bone Skirmisher — adaga leve. */
  ADAGA_OSSO: "adagaOsso",
  /** Bone Skirmisher — clava curta. */
  CLUBE_OSSO: "clubeOsso",
  LANCA_TRIBAL: "lancaTribal",
  ERVA_HP: "ervaHp",
  TOTEM_ANCESTRAL: "totemAncestral",
  RELOGIO_TEMPORAL: "relogioTemporal",
});

export const SPRITE_ESPADA_ISEKAI_ENFERRUJADA =
  "assets/fire-emblem/cat-womans/isekai-sword-rusted-broken.png";

export const SPRITE_ERVA_HP =
  "assets/fire-emblem/cat-womans/hp-healing-herb.png";

/** Sparkle branco (fundo preto) pro brilho de itens no mapa. */
export const SPRITE_SPARKLE =
  "assets/fire-emblem/cat-womans/sparkle.png";

/** Placeholder até haver arte própria do totem. */
export const SPRITE_TOTEM_ANCESTRAL = SPRITE_ERVA_HP;

/** Catálogo de efeitos / metadados por tipo. */
export const CATALOGO_ITENS = Object.freeze({
  [TIPOS_ITEM.BASTAO]: {
    tipo: TIPOS_ITEM.BASTAO,
    nome: "Bastão",
    categoria: "arma",
    descricao: "Libera a força plena contra slimes.",
    alcanceMin: 1,
    alcanceMax: 1,
  },
  [TIPOS_ITEM.ESPADA_ISEKAI]: {
    tipo: TIPOS_ITEM.ESPADA_ISEKAI,
    nome: "Espada Enferrujada",
    categoria: "arma",
    descricao:
      "Lâmina velha, dois encaixes vazios onde joias deveriam caber. Não parece comum.",
    sprite: SPRITE_ESPADA_ISEKAI_ENFERRUJADA,
    alcanceMin: 1,
    alcanceMax: 1,
    brilhoChao: true,
  },
  [TIPOS_ITEM.FACA_OSSO]: {
    tipo: TIPOS_ITEM.FACA_OSSO,
    nome: "Faca de Osso",
    categoria: "arma",
    descricao: "Faca tribal de osso. Combate corpo a corpo.",
    alcanceMin: 1,
    alcanceMax: 1,
  },
  [TIPOS_ITEM.ESPADA_CURTA_OSSO]: {
    tipo: TIPOS_ITEM.ESPADA_CURTA_OSSO,
    nome: "Espada Curta de Osso",
    categoria: "arma",
    descricao:
      "Lâmina curta de osso polido. Leve o bastante pra golpear e já estar do outro lado.",
    alcanceMin: 1,
    alcanceMax: 1,
  },
  [TIPOS_ITEM.ADAGA_OSSO]: {
    tipo: TIPOS_ITEM.ADAGA_OSSO,
    nome: "Adaga de Osso",
    categoria: "arma",
    descricao:
      "Adaga fina de osso. Feita pra flanquear, furar e sumir antes da resposta.",
    alcanceMin: 1,
    alcanceMax: 1,
  },
  [TIPOS_ITEM.CLUBE_OSSO]: {
    tipo: TIPOS_ITEM.CLUBE_OSSO,
    nome: "Clava de Osso",
    categoria: "arma",
    descricao:
      "Clava curta de osso denso. Um estalo rápido no avanço — sem pesar o braço.",
    alcanceMin: 1,
    alcanceMax: 1,
  },
  [TIPOS_ITEM.LANCA_TRIBAL]: {
    tipo: TIPOS_ITEM.LANCA_TRIBAL,
    nome: "Lança Tribal",
    categoria: "arma",
    descricao:
      "Lança leve. Pode golpear de perto ou ser arremessada (não se consome).",
    alcanceMin: 1,
    alcanceMax: 2,
  },
  [TIPOS_ITEM.ERVA_HP]: {
    tipo: TIPOS_ITEM.ERVA_HP,
    nome: "HP Herb",
    categoria: "consumivel",
    descricao: "Restaura HP ao usar.",
    cura: 10,
    /** Só a si mesma. */
    alcanceCura: 0,
    metricaCura: "manhattan",
    /** Ícone de chão, billboard 3D e mochila. */
    sprite: SPRITE_ERVA_HP,
    brilhoChao: true,
  },
  [TIPOS_ITEM.TOTEM_ANCESTRAL]: {
    tipo: TIPOS_ITEM.TOTEM_ANCESTRAL,
    nome: "Totem Ancestral",
    categoria: "consumivel",
    descricao:
      "Totem tribal de cura. Uso ilimitado nos 8 tiles vizinhos; cura própria a partir do nv. 2.",
    cura: 12,
    alcanceCura: 1,
    metricaCura: "chebyshev",
    /** Autocura só com esta passiva (nível mínimo). */
    curaPropriaApartirNivel: 2,
    consumir: false,
    sprite: SPRITE_TOTEM_ANCESTRAL,
  },
  [TIPOS_ITEM.RELOGIO_TEMPORAL]: {
    tipo: TIPOS_ITEM.RELOGIO_TEMPORAL,
    nome: "Legendary Time Clock",
    categoria: "chave",
    descricao: "Ativa a linha do tempo. Não se consome.",
    desbloqueiaTimeline: true,
    consumir: false,
  },
});

/**
 * @param {string} tipo
 */
export function obterDefItem(tipo) {
  return CATALOGO_ITENS[tipo] || null;
}

/**
 * Sprite/ícone do item (mapa, 3D e mochila).
 * @param {string} tipo
 * @returns {string | null}
 */
export function obterSpriteItem(tipo) {
  return obterDefItem(tipo)?.sprite || null;
}

/**
 * @param {object} def
 */
export function criarItemChao(def) {
  const meta = obterDefItem(def.tipo);
  return {
    id: def.id,
    tipo: def.tipo,
    nome: def.nome || meta?.nome || "Item",
    x: def.x,
    y: def.y,
    coletado: false,
    sprite: def.sprite ?? meta?.sprite ?? null,
    /** Esconde no mapa até a cena de abertura revelar. */
    ocultoCena: Boolean(def.ocultoCena),
  };
}

/**
 * Instância no inventário da unidade (ocupa 1 slot).
 * @param {{ tipo: string, nome?: string, id?: string }} def
 */
export function criarInstanciaItem(def) {
  const meta = obterDefItem(def.tipo);
  return {
    id: def.id || `inv-${def.tipo}-${Math.random().toString(36).slice(2, 9)}`,
    tipo: def.tipo,
    nome: def.nome || meta?.nome || "Item",
  };
}

/**
 * @param {object} unidade
 */
export function garantirInventario(unidade) {
  if (!unidade) return [];
  if (!Array.isArray(unidade.itens)) unidade.itens = [];
  return unidade.itens;
}

/**
 * @param {object} unidade
 */
export function slotsItemUsados(unidade) {
  return garantirInventario(unidade).length;
}

/**
 * @param {object} unidade
 */
export function slotsItemLivres(unidade) {
  return Math.max(0, SLOTS_ITEM_MAX - slotsItemUsados(unidade));
}

/**
 * @param {object} unidade
 */
export function podeColetarItem(unidade) {
  return slotsItemLivres(unidade) > 0;
}

/**
 * @param {object} unidade
 * @param {object} instancia
 * @returns {boolean}
 */
export function adicionarItemInventario(unidade, instancia) {
  const itens = garantirInventario(unidade);
  if (itens.length >= SLOTS_ITEM_MAX) return false;
  itens.push(instancia);
  return true;
}

/**
 * Remove por índice e devolve a instância.
 * @param {object} unidade
 * @param {number} indice
 */
export function removerItemInventario(unidade, indice) {
  const itens = garantirInventario(unidade);
  if (indice < 0 || indice >= itens.length) return null;
  const [removido] = itens.splice(indice, 1);
  return removido || null;
}

/**
 * @param {object} unidade
 * @param {string} tipo
 */
export function indiceItemPorTipo(unidade, tipo) {
  const itens = garantirInventario(unidade);
  return itens.findIndex((i) => i.tipo === tipo);
}

/**
 * Sem arma, dano contra slime é pela metade.
 * Com arma equipada (espada / bastão legado), usa a força (ATK) normal.
 * @param {object} unidade
 */
export function temArmaEquipada(unidade) {
  return Boolean(unidade?.armaEquipada);
}

/**
 * Alcance de ataque efetivo (arma equipada sobrescreve a classe).
 * @param {object} unidade
 * @returns {{ min: number, max: number }}
 */
export function alcanceAtaqueEfetivo(unidade) {
  const baseMin = Number.isFinite(unidade?.alcanceMin) ? unidade.alcanceMin : 1;
  const baseMax = Number.isFinite(unidade?.alcanceMax) ? unidade.alcanceMax : 1;
  const meta = unidade?.armaEquipada
    ? obterDefItem(unidade.armaEquipada)
    : null;
  const min = Number.isFinite(meta?.alcanceMin) ? meta.alcanceMin : baseMin;
  const max = Number.isFinite(meta?.alcanceMax) ? meta.alcanceMax : baseMax;
  return { min, max: Math.max(min, max) };
}

/**
 * Item pode ser “Usado” na mochila (consumível ou chave ativável).
 * @param {object | null | undefined} meta
 */
export function itemPodeSerUsado(meta) {
  return meta?.categoria === "consumivel" || meta?.categoria === "chave";
}

/**
 * @param {object | null | undefined} meta
 */
export function itemEhCura(meta) {
  return Boolean(meta && typeof meta.cura === "number" && meta.cura > 0);
}

/**
 * Aplica efeito de consumível / chave. Mutável; devolve resumo.
 * @param {object} unidade Alvo do efeito (cura) ou dona (chave).
 * @param {object} instancia
 * @param {{ timelineDesbloqueada?: boolean }} [contexto]
 * @returns {null | {
 *   cura?: number,
 *   hpAntes?: number,
 *   hpDepois?: number,
 *   desbloqueiaTimeline?: boolean,
 *   consumir?: boolean,
 * }}
 */
export function aplicarEfeitoItem(unidade, instancia, contexto = {}) {
  const meta = obterDefItem(instancia?.tipo);
  if (!meta || !itemPodeSerUsado(meta)) return null;

  if (itemEhCura(meta)) {
    const cura = meta.cura ?? 10;
    const hpAntes = unidade.hp;
    const hpDepois = Math.min(unidade.hpMax, unidade.hp + cura);
    unidade.hp = hpDepois;
    return {
      cura: hpDepois - hpAntes,
      hpAntes,
      hpDepois,
      consumir: meta.consumir !== false,
    };
  }

  if (instancia.tipo === TIPOS_ITEM.RELOGIO_TEMPORAL) {
    if (contexto.timelineDesbloqueada) return null;
    return {
      desbloqueiaTimeline: true,
      consumir: false,
    };
  }

  return null;
}
