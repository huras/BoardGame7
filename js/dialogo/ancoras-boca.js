/**
 * Âncoras da boca no retrato do diálogo (0–1 sobre o conteúdo da imagem).
 * Calibrar em laboratorio-dialogo-boca.html — Copiar JSON de volta para cá.
 */

export const ANCORA_BOCA_PADRAO = Object.freeze({ x: 0.5, y: 0.22 });

/** @type {Record<string, Record<string, { x: number, y: number }>>} */
export const ANCORAS_BOCA = {
  naya: {
    frontal: { x: 0.51, y: 0.367 },
    falando: { x: 0.526, y: 0.342 },
    "back-shot": { x: 0.5, y: 0.2 },
    "back-look": { x: 0.338, y: 0.274 },
    "left-look": { x: 0.344, y: 0.187 },
  },
  "isekai-angel": { frontal: { x: 0.504, y: 0.612 } },
  astrid: { frontal: { x: 0.597, y: 0.428 } },
  freya: { frontal: { x: 0.601, y: 0.361 } },
  ingrid: { frontal: { x: 0.494, y: 0.333 } },
  kaori: { frontal: { x: 0.5, y: 0.22 } },
  kesi: { frontal: { x: 0.5, y: 0.22 } },
  amara: { frontal: { x: 0.5, y: 0.22 } },
  nia: { frontal: { x: 0.5, y: 0.22 } },
  veda: { frontal: { x: 0.5, y: 0.22 } },
  mei: { frontal: { x: 0.5, y: 0.22 } },
  rin: { frontal: { x: 0.5, y: 0.22 } },
  sigrid: { frontal: { x: 0.651, y: 0.333 } },
  sora: { frontal: { x: 0.5, y: 0.22 } },
  yuki: { frontal: { x: 0.5, y: 0.22 } },
  selene: { frontal: { x: 0.5, y: 0.22 } },
  vera: { frontal: { x: 0.5, y: 0.22 } },
  iris: { frontal: { x: 0.5, y: 0.22 } },
  mara: { frontal: { x: 0.5, y: 0.22 } },
  livia: { frontal: { x: 0.5, y: 0.22 } },
  nessa: { frontal: { x: 0.5, y: 0.22 } },
  rook: { frontal: { x: 0.5, y: 0.22 } },
  cass: { frontal: { x: 0.5, y: 0.22 } },
  wren: { frontal: { x: 0.5, y: 0.22 } },
  juno: { frontal: { x: 0.5, y: 0.22 } },
  sable: { frontal: { x: 0.5, y: 0.22 } },
};

/**
 * @param {number} valor
 * @param {number} fallback
 */
function limitar01(valor, fallback) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1, Math.max(0, n));
}

/**
 * @param {string} id
 * @param {string} [pose]
 * @param {object} [mapaOverride]
 * @returns {{ x: number, y: number }}
 */
export function obterAncoraBoca(id, pose = "frontal", mapaOverride = null) {
  const mapa = mapaOverride || ANCORAS_BOCA;
  const poses = mapa?.[id];
  const pontoPose = pose && poses?.[pose] ? poses[pose] : null;
  const pontoFrontal = poses?.frontal || null;
  // Se a pose pedida ainda está no default genérico e há frontal calibrada, usa frontal
  const ponto =
    pontoPose &&
    !(
      pontoFrontal &&
      pontoPose.x === ANCORA_BOCA_PADRAO.x &&
      Math.abs(pontoPose.y - ANCORA_BOCA_PADRAO.y) < 0.03
    )
      ? pontoPose
      : pontoFrontal || pontoPose || ANCORA_BOCA_PADRAO;
  return {
    x: limitar01(ponto.x, ANCORA_BOCA_PADRAO.x),
    y: limitar01(ponto.y, ANCORA_BOCA_PADRAO.y),
  };
}

/**
 * @param {object} bruto
 */
export function normalizarAncorasBoca(bruto = {}) {
  const saida = {};
  for (const [id, poses] of Object.entries(bruto || {})) {
    if (!poses || typeof poses !== "object") continue;
    saida[id] = {};
    for (const [pose, ponto] of Object.entries(poses)) {
      saida[id][pose] = {
        x: limitar01(ponto?.x, ANCORA_BOCA_PADRAO.x),
        y: limitar01(ponto?.y, ANCORA_BOCA_PADRAO.y),
      };
    }
  }
  return saida;
}

/**
 * @param {object} [mapa]
 */
export function serializarAncorasBoca(mapa = ANCORAS_BOCA) {
  return `${JSON.stringify(normalizarAncorasBoca(mapa), null, 2)}\n`;
}

/**
 * Converte âncora normalizada (sobre o conteúdo object-fit:contain) em ponto de tela.
 * @param {HTMLImageElement} img
 * @param {{ x: number, y: number }} ancora
 * @returns {{ x: number, y: number } | null} client coords
 */
export function pontoBocaNaTela(img, ancora) {
  if (!img) return null;
  const ret = img.getBoundingClientRect();
  if (ret.width < 1 || ret.height < 1) return null;

  const nw = img.naturalWidth || 0;
  const nh = img.naturalHeight || 0;
  let desenhoL = ret.width;
  let desenhoA = ret.height;
  let offX = 0;
  let offY = 0;

  if (nw > 0 && nh > 0) {
    const escala = Math.min(ret.width / nw, ret.height / nh);
    desenhoL = nw * escala;
    desenhoA = nh * escala;
    offX = (ret.width - desenhoL) / 2;
    offY = (ret.height - desenhoA) / 2;
  }

  const x = limitar01(ancora?.x, ANCORA_BOCA_PADRAO.x);
  const y = limitar01(ancora?.y, ANCORA_BOCA_PADRAO.y);

  return {
    x: ret.left + offX + x * desenhoL,
    y: ret.top + offY + y * desenhoA,
  };
}

/**
 * Clique no retrato → âncora 0–1 no conteúdo contain.
 * @param {HTMLImageElement} img
 * @param {number} clientX
 * @param {number} clientY
 * @returns {{ x: number, y: number } | null}
 */
export function ancoraDeCliqueNoRetrato(img, clientX, clientY) {
  if (!img) return null;
  const ret = img.getBoundingClientRect();
  if (ret.width < 1 || ret.height < 1) return null;

  const nw = img.naturalWidth || 0;
  const nh = img.naturalHeight || 0;
  let desenhoL = ret.width;
  let desenhoA = ret.height;
  let offX = 0;
  let offY = 0;

  if (nw > 0 && nh > 0) {
    const escala = Math.min(ret.width / nw, ret.height / nh);
    desenhoL = nw * escala;
    desenhoA = nh * escala;
    offX = (ret.width - desenhoL) / 2;
    offY = (ret.height - desenhoA) / 2;
  }

  const localX = clientX - ret.left - offX;
  const localY = clientY - ret.top - offY;
  if (localX < 0 || localY < 0 || localX > desenhoL || localY > desenhoA) {
    return null;
  }

  return {
    x: limitar01(localX / desenhoL, ANCORA_BOCA_PADRAO.x),
    y: limitar01(localY / desenhoA, ANCORA_BOCA_PADRAO.y),
  };
}
