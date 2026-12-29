/** Dados padrão do laboratório de esqueleto (T-pose Negra). */

export const CAMINHO_LAYER_TPOSE =
  "assets/minigame-penetracao/black-layer-woman_t-pose.png";

/** Ordem de hit / painel. */
export const CHAVES_ARTICULACAO = [
  "cabeca",
  "pescoco",
  "ombroE",
  "ombroD",
  "cotoveloE",
  "cotoveloD",
  "maoE",
  "maoD",
  "coluna",
  "pivo",
  "quadrilE",
  "quadrilD",
  "joelhoE",
  "joelhoD",
  "peE",
  "peD",
];

export const ROTULOS_ARTICULACAO = {
  cabeca: "Cabeça",
  pescoco: "Pescoço",
  ombroE: "Ombro E",
  ombroD: "Ombro D",
  cotoveloE: "Cotovelo E",
  cotoveloD: "Cotovelo D",
  maoE: "Mão E",
  maoD: "Mão D",
  coluna: "Coluna",
  pivo: "Pivô (quadril)",
  quadrilE: "Quadril E",
  quadrilD: "Quadril D",
  joelhoE: "Joelho E",
  joelhoD: "Joelho D",
  peE: "Pé E",
  peD: "Pé D",
};

/** Ossos desenhados / segmentos de deformação. */
export const SEGMENTOS_OSSO = [
  { id: "cabeca", a: "pescoco", b: "cabeca" },
  { id: "pescoco", a: "coluna", b: "pescoco" },
  { id: "tronco", a: "pivo", b: "coluna" },
  { id: "ombroE", a: "pescoco", b: "ombroE" },
  { id: "bracoE", a: "ombroE", b: "cotoveloE" },
  { id: "antebracoE", a: "cotoveloE", b: "maoE" },
  { id: "ombroD", a: "pescoco", b: "ombroD" },
  { id: "bracoD", a: "ombroD", b: "cotoveloD" },
  { id: "antebracoD", a: "cotoveloD", b: "maoD" },
  { id: "quadrilE", a: "pivo", b: "quadrilE" },
  { id: "coxaE", a: "quadrilE", b: "joelhoE" },
  { id: "canelaE", a: "joelhoE", b: "peE" },
  { id: "quadrilD", a: "pivo", b: "quadrilD" },
  { id: "coxaD", a: "quadrilD", b: "joelhoD" },
  { id: "canelaD", a: "joelhoD", b: "peD" },
];

export const ROTULOS_SEGMENTO = {
  cabeca: "Cabeça",
  pescoco: "Pescoço",
  tronco: "Tronco",
  ombroE: "Ombro E",
  bracoE: "Braço E",
  antebracoE: "Antebraço E",
  ombroD: "Ombro D",
  bracoD: "Braço D",
  antebracoD: "Antebraço D",
  quadrilE: "Quadril E",
  coxaE: "Coxa E",
  canelaE: "Canela E",
  quadrilD: "Quadril D",
  coxaD: "Coxa D",
  canelaD: "Canela D",
};

/** Espessura padrão (px de design) = raio da cápsula de influência. */
export function criarEspessurasPadrao() {
  return {
    cabeca: 70,
    pescoco: 55,
    tronco: 110,
    ombroE: 50,
    bracoE: 55,
    antebracoE: 45,
    ombroD: 50,
    bracoD: 55,
    antebracoD: 45,
    quadrilE: 70,
    coxaE: 75,
    canelaE: 55,
    quadrilD: 70,
    coxaD: 75,
    canelaD: 55,
  };
}

export function clonarEspessuras(fonte) {
  const base = criarEspessurasPadrao();
  const out = { ...base };
  if (!fonte) return out;
  for (const seg of SEGMENTOS_OSSO) {
    const n = Number(fonte[seg.id]);
    if (Number.isFinite(n)) out[seg.id] = Math.min(280, Math.max(6, n));
  }
  return out;
}

export function normalizarEspessura(valor, fallback = 50) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(280, Math.max(6, Math.round(n)));
}
/**
 * Bind aproximado sobre a arte 1258×1363 (T-pose).
 * Ajuste fino no editor.
 */
export function criarPoseBindPadrao() {
  return {
    cabeca: { x: 630, y: 150 },
    pescoco: { x: 630, y: 270 },
    coluna: { x: 628, y: 520 },
    pivo: { x: 628, y: 780 },
    ombroE: { x: 500, y: 310 },
    cotoveloE: { x: 260, y: 320 },
    maoE: { x: 70, y: 335 },
    ombroD: { x: 760, y: 310 },
    cotoveloD: { x: 1000, y: 320 },
    maoD: { x: 1190, y: 335 },
    quadrilE: { x: 555, y: 800 },
    joelhoE: { x: 540, y: 1045 },
    peE: { x: 535, y: 1290 },
    quadrilD: { x: 700, y: 800 },
    joelhoD: { x: 715, y: 1045 },
    peD: { x: 720, y: 1290 },
  };
}

/** Alvo neutro: braços ao longo do corpo (a partir do bind). */
export function criarPoseAlvoNeutro(bind = criarPoseBindPadrao()) {
  const b = clonarPose(bind);
  return {
    ...b,
    cotoveloE: { x: b.ombroE.x - 35, y: b.ombroE.y + 190 },
    maoE: { x: b.ombroE.x - 45, y: b.ombroE.y + 360 },
    cotoveloD: { x: b.ombroD.x + 35, y: b.ombroD.y + 190 },
    maoD: { x: b.ombroD.x + 45, y: b.ombroD.y + 360 },
  };
}

export function clonarPose(pose) {
  const out = {};
  for (const chave of CHAVES_ARTICULACAO) {
    const p = pose?.[chave];
    out[chave] = p
      ? { x: p.x, y: p.y }
      : { x: 0, y: 0 };
  }
  return out;
}

export function interpolarPose(a, b, t) {
  const u = Math.min(1, Math.max(0, t));
  const out = {};
  for (const chave of CHAVES_ARTICULACAO) {
    const pa = a[chave] || { x: 0, y: 0 };
    const pb = b[chave] || pa;
    out[chave] = {
      x: pa.x + (pb.x - pa.x) * u,
      y: pa.y + (pb.y - pa.y) * u,
    };
  }
  return out;
}
