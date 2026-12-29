/**
 * Conjuntos de sprites multi-ângulo (RO-style).
 * Bases: frente, lado (esquerdo), costas — lado direito via espelho.
 */

const BASE = "assets/fire-emblem/cat-womans";

/**
 * @typedef {{
 *   id: string,
 *   frente: string,
 *   lado: string,
 *   costas: string,
 *   espelharLado?: boolean,
 * }} ConjuntoSpriteDirecional
 */

/**
 * @param {number} id
 * @returns {ConjuntoSpriteDirecional}
 */
function conjuntoHunter(id) {
  return {
    id: `hunter-goblin-${id}`,
    frente: `${BASE}/goblin-tribal-hunter-woman-${id}-piece-frente.png`,
    lado: `${BASE}/goblin-tribal-hunter-woman-${id}-piece-lado.png`,
    costas: `${BASE}/goblin-tribal-hunter-woman-${id}-piece-costas.png`,
    espelharLado: true,
  };
}

/** Brekka / Brika: assets usam -left / -behind. */
function conjuntoTribalWoman(id) {
  return {
    id: `tribal-woman-${id}`,
    frente: `${BASE}/goblin-tribal-woman-${id}-piece.png`,
    lado: `${BASE}/goblin-tribal-woman-${id}-piece-left.png`,
    costas: `${BASE}/goblin-tribal-woman-${id}-piece-behind.png`,
    espelharLado: true,
  };
}

/** Chefe goblin (a-chefe). */
function conjuntoFemaleChief() {
  return {
    id: "female-chief",
    frente: `${BASE}/goblin-female-chief-piece.png`,
    lado: `${BASE}/goblin-female-chief-piece-left.png`,
    costas: `${BASE}/goblin-female-chief-piece-behind.png`,
    espelharLado: true,
  };
}

/** Protagonista (j1). */
function conjuntoProtagonista() {
  return {
    id: "protagonista",
    frente: `${BASE}/protagonist-young-man-piece.png`,
    lado: `${BASE}/protagonist-young-man-piece-left.png`,
    costas: `${BASE}/protagonist-young-man-piece-behind.png`,
    espelharLado: true,
  };
}

/** @type {Record<string, ConjuntoSpriteDirecional>} */
export const CONJUNTOS_SPRITE = Object.freeze({
  "hunter-goblin-1": Object.freeze(conjuntoHunter(1)),
  "hunter-goblin-2": Object.freeze(conjuntoHunter(2)),
  "hunter-goblin-3": Object.freeze(conjuntoHunter(3)),
  "hunter-goblin-4": Object.freeze(conjuntoHunter(4)),
  "tribal-woman-1": Object.freeze(conjuntoTribalWoman(1)),
  "tribal-woman-2": Object.freeze(conjuntoTribalWoman(2)),
  "female-chief": Object.freeze(conjuntoFemaleChief()),
  protagonista: Object.freeze(conjuntoProtagonista()),
});

/** Alias legado `-piece.png` → conjunto. */
const ALIAS_FRENTE = Object.freeze({
  [`${BASE}/goblin-tribal-hunter-woman-1-piece.png`]: "hunter-goblin-1",
  [`${BASE}/goblin-tribal-hunter-woman-2-piece.png`]: "hunter-goblin-2",
  [`${BASE}/goblin-tribal-hunter-woman-3-piece.png`]: "hunter-goblin-3",
  [`${BASE}/goblin-tribal-hunter-woman-4-piece.png`]: "hunter-goblin-4",
  [`${BASE}/goblin-tribal-hunter-woman-1-piece-frente.png`]: "hunter-goblin-1",
  [`${BASE}/goblin-tribal-hunter-woman-2-piece-frente.png`]: "hunter-goblin-2",
  [`${BASE}/goblin-tribal-hunter-woman-3-piece-frente.png`]: "hunter-goblin-3",
  [`${BASE}/goblin-tribal-hunter-woman-4-piece-frente.png`]: "hunter-goblin-4",
  [`${BASE}/goblin-tribal-woman-1-piece.png`]: "tribal-woman-1",
  [`${BASE}/goblin-tribal-woman-2-piece.png`]: "tribal-woman-2",
  [`${BASE}/goblin-female-chief-piece.png`]: "female-chief",
  [`${BASE}/protagonist-young-man-piece.png`]: "protagonista",
});

/**
 * @param {string} conjuntoId
 * @returns {ConjuntoSpriteDirecional | null}
 */
export function obterConjuntoSprite(conjuntoId) {
  return CONJUNTOS_SPRITE[conjuntoId] || null;
}

/**
 * @param {string | null | undefined} urlFrente
 * @returns {ConjuntoSpriteDirecional | null}
 */
export function obterConjuntoPorUrlFrente(urlFrente) {
  if (!urlFrente) return null;
  const id = ALIAS_FRENTE[urlFrente];
  if (id) return CONJUNTOS_SPRITE[id] || null;
  for (const c of Object.values(CONJUNTOS_SPRITE)) {
    if (c.frente === urlFrente) return c;
  }
  return null;
}

/**
 * @param {ConjuntoSpriteDirecional} conjunto
 * @returns {string[]}
 */
export function listarUrlsDoConjunto(conjunto) {
  if (!conjunto) return [];
  return [conjunto.frente, conjunto.lado, conjunto.costas].filter(Boolean);
}

/**
 * Mapa facing 0..7 → vista + flip.
 * Arte de perfil é sempre “olhando à esquerda” (W). Direita (E) = mesmo PNG
 * espelhado em X. Diagonais: NE/NW → costas, SE/SW → frente.
 *
 * @param {string | ConjuntoSpriteDirecional} conjuntoOuId
 * @param {number} direcao0a7
 * @returns {{ url: string, flipX: boolean } | null}
 */
export function resolverSpriteDirecional(conjuntoOuId, direcao0a7) {
  const conjunto =
    typeof conjuntoOuId === "string"
      ? obterConjuntoSprite(conjuntoOuId)
      : conjuntoOuId;
  if (!conjunto) return null;
  const d = ((direcao0a7 | 0) + 8) % 8;
  const espelhar = conjunto.espelharLado !== false;

  // N, NE, NW → costas
  if (d === 0 || d === 1 || d === 7) {
    return { url: conjunto.costas, flipX: false };
  }
  // S, SE, SW → frente
  if (d === 4 || d === 3 || d === 5) {
    return { url: conjunto.frente, flipX: false };
  }
  // W → perfil original (esquerda)
  if (d === 6) {
    return { url: conjunto.lado, flipX: false };
  }
  // E → perfil esquerdo espelhado = direita
  return { url: conjunto.lado, flipX: espelhar };
}

/**
 * Resolve sprite de uma unidade (com fallback para sprite único).
 * @param {object} unidade
 * @param {number} facingVisual 0..7 (já relativo à câmera se 3D)
 * @returns {{ url: string | null, flipX: boolean }}
 */
export function resolverSpriteDaUnidade(unidade, facingVisual) {
  const base = unidade?.sprite || null;
  if (!base) return { url: null, flipX: false };
  const conjunto = obterConjuntoPorUrlFrente(base);
  if (!conjunto) return { url: base, flipX: false };
  const r = resolverSpriteDirecional(conjunto, facingVisual);
  return r || { url: base, flipX: false };
}

/**
 * Todas as URLs de conjuntos usados por uma lista de unidades.
 * @param {object[]} unidades
 */
export function coletarUrlsDirecionais(unidades) {
  /** @type {Set<string>} */
  const urls = new Set();
  for (const u of unidades || []) {
    const c = obterConjuntoPorUrlFrente(u?.sprite);
    if (!c) continue;
    for (const url of listarUrlsDoConjunto(c)) urls.add(url);
  }
  return [...urls];
}
