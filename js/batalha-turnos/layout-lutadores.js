/**
 * Layout de lutadores no palco e enquadramento por pose.
 * Ajuste fino no laboratorio-batalha.html — copie o JSON de volta para cá.
 */

export const POSES_LAYOUT = Object.freeze(["frontal", "ferida", "vitoria"]);

export const LAYOUT_POSE_PADRAO = Object.freeze({
  escala: 1,
  offsetX: 0,
  offsetY: 0,
});

/** Defaults alinhados ao CSS atual (slot 1 de cada lado). */
export const LAYOUT_LUTADOR_PADRAO = Object.freeze({
  slotX: 46,
  slotY: 16,
  poses: Object.freeze({
    frontal: { ...LAYOUT_POSE_PADRAO },
    ferida: { ...LAYOUT_POSE_PADRAO },
    vitoria: { ...LAYOUT_POSE_PADRAO },
  }),
});

function posesPadrao() {
  return {
    frontal: { ...LAYOUT_POSE_PADRAO },
    ferida: { ...LAYOUT_POSE_PADRAO },
    vitoria: { ...LAYOUT_POSE_PADRAO },
  };
}

function layoutPadrao() {
  return {
    slotX: LAYOUT_LUTADOR_PADRAO.slotX,
    slotY: LAYOUT_LUTADOR_PADRAO.slotY,
    poses: posesPadrao(),
  };
}

/** @type {Record<string, { slotX: number, slotY: number, poses: Record<string, { escala: number, offsetX: number, offsetY: number }> }>} */
export const LAYOUT_LUTADORES = {
  amina: layoutPadrao(),
  nzinga: layoutPadrao(),
  zola: layoutPadrao(),
  imani: layoutPadrao(),
  makena: layoutPadrao(),
  naya: {
    slotX: 46,
    slotY: 16,
    poses: {
      frontal: { escala: 1, offsetX: 0, offsetY: 0 },
      ferida: { escala: 1.39, offsetX: 0, offsetY: 0 },
      vitoria: { escala: 1.45, offsetX: 0, offsetY: 0 },
    },
  },
};

/**
 * @param {string} id
 * @returns {{ slotX: number, slotY: number, poses: Record<string, { escala: number, offsetX: number, offsetY: number }> }}
 */
export function obterLayoutLutador(id) {
  const base = LAYOUT_LUTADORES[id];
  if (!base) {
    return layoutPadrao();
  }
  return {
    slotX: Number.isFinite(base.slotX) ? base.slotX : LAYOUT_LUTADOR_PADRAO.slotX,
    slotY: Number.isFinite(base.slotY) ? base.slotY : LAYOUT_LUTADOR_PADRAO.slotY,
    poses: {
      frontal: { ...LAYOUT_POSE_PADRAO, ...(base.poses?.frontal || {}) },
      ferida: { ...LAYOUT_POSE_PADRAO, ...(base.poses?.ferida || {}) },
      vitoria: { ...LAYOUT_POSE_PADRAO, ...(base.poses?.vitoria || {}) },
    },
  };
}

/**
 * @param {string} id
 * @param {string} [pose]
 * @returns {{ escala: number, offsetX: number, offsetY: number }}
 */
export function obterLayoutPose(id, pose = "frontal") {
  const layout = obterLayoutLutador(id);
  const chave = POSES_LAYOUT.includes(pose) ? pose : "frontal";
  return { ...layout.poses[chave] };
}

/**
 * Normaliza um objeto parcial para o formato completo.
 * @param {object} bruto
 */
export function normalizarLayoutLutadores(bruto = {}) {
  const saida = {};
  for (const [id, entrada] of Object.entries(bruto || {})) {
    const base = layoutPadrao();
    saida[id] = {
      slotX: Number.isFinite(Number(entrada?.slotX))
        ? Number(entrada.slotX)
        : base.slotX,
      slotY: Number.isFinite(Number(entrada?.slotY))
        ? Number(entrada.slotY)
        : base.slotY,
      poses: {
        frontal: {
          ...LAYOUT_POSE_PADRAO,
          ...(entrada?.poses?.frontal || {}),
        },
        ferida: {
          ...LAYOUT_POSE_PADRAO,
          ...(entrada?.poses?.ferida || {}),
        },
        vitoria: {
          ...LAYOUT_POSE_PADRAO,
          ...(entrada?.poses?.vitoria || {}),
        },
      },
    };
  }
  return saida;
}

/**
 * Serializa o mapa atual (ou um override) como JSON legível para colar no arquivo.
 * @param {object} [mapa]
 */
export function serializarLayoutLutadores(mapa = LAYOUT_LUTADORES) {
  return `${JSON.stringify(normalizarLayoutLutadores(mapa), null, 2)}\n`;
}

/**
 * Aplica CSS vars de layout num figure.lutador.
 * @param {HTMLElement | null} figura
 * @param {string} id
 * @param {string} [pose]
 * @param {object} [mapaOverride] mapa em memória (lab)
 */
export function aplicarLayoutNaFigura(figura, id, pose = "frontal", mapaOverride = null) {
  if (!figura) return;

  const fonte = mapaOverride?.[id]
    ? obterLayoutDeMapa(mapaOverride, id)
    : obterLayoutLutador(id);
  const chave = POSES_LAYOUT.includes(pose) ? pose : "frontal";
  const poseLayout = fonte.poses[chave] || LAYOUT_POSE_PADRAO;

  figura.style.setProperty("--lutador-slot-x", `${fonte.slotX}%`);
  figura.style.setProperty("--lutador-slot-y", `${fonte.slotY}dvh`);
  figura.style.setProperty(
    "--lutador-arte-escala",
    String(poseLayout.escala ?? 1)
  );
  figura.style.setProperty(
    "--lutador-arte-x",
    `${Number(poseLayout.offsetX) || 0}px`
  );
  figura.style.setProperty(
    "--lutador-arte-y",
    `${Number(poseLayout.offsetY) || 0}px`
  );
}

function obterLayoutDeMapa(mapa, id) {
  const base = layoutPadrao();
  const entrada = mapa?.[id];
  if (!entrada) return base;
  return {
    slotX: Number.isFinite(Number(entrada.slotX))
      ? Number(entrada.slotX)
      : base.slotX,
    slotY: Number.isFinite(Number(entrada.slotY))
      ? Number(entrada.slotY)
      : base.slotY,
    poses: {
      frontal: { ...LAYOUT_POSE_PADRAO, ...(entrada.poses?.frontal || {}) },
      ferida: { ...LAYOUT_POSE_PADRAO, ...(entrada.poses?.ferida || {}) },
      vitoria: { ...LAYOUT_POSE_PADRAO, ...(entrada.poses?.vitoria || {}) },
    },
  };
}
