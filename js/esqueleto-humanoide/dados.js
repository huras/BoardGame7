/**
 * Hierarquia humanoide (sem dedos).
 * Espaço de design: origem no centro, Y+ para baixo (canvas).
 */

export const LARGURA_DESIGN = 900;
export const ALTURA_DESIGN = 1100;

/** Ordem de desenho / hit (folhas primeiro no hit = invertido no loop). */
export const CHAVES_ARTICULACAO = [
  "pivo",
  "coluna",
  "peito",
  "pescoco",
  "cabeca",
  "ombroE",
  "cotoveloE",
  "maoE",
  "ombroD",
  "cotoveloD",
  "maoD",
  "quadrilE",
  "joelhoE",
  "peE",
  "quadrilD",
  "joelhoD",
  "peD",
];

export const ROTULOS_ARTICULACAO = {
  pivo: "Pivô",
  coluna: "Coluna",
  peito: "Peito",
  pescoco: "Pescoço",
  cabeca: "Cabeça",
  ombroE: "Ombro E",
  cotoveloE: "Cotovelo E",
  maoE: "Mão E",
  ombroD: "Ombro D",
  cotoveloD: "Cotovelo D",
  maoD: "Mão D",
  quadrilE: "Quadril E",
  joelhoE: "Joelho E",
  peE: "Pé E",
  quadrilD: "Quadril D",
  joelhoD: "Joelho D",
  peD: "Pé D",
};

/**
 * Pai de cada articulação (null = raiz).
 * Ombros pendem do peito; quadris do pivô.
 */
export const PAI_DE = {
  pivo: null,
  coluna: "pivo",
  peito: "coluna",
  pescoco: "peito",
  cabeca: "pescoco",
  ombroE: "peito",
  cotoveloE: "ombroE",
  maoE: "cotoveloE",
  ombroD: "peito",
  cotoveloD: "ombroD",
  maoD: "cotoveloD",
  quadrilE: "pivo",
  joelhoE: "quadrilE",
  peE: "joelhoE",
  quadrilD: "pivo",
  joelhoD: "quadrilD",
  peD: "joelhoD",
};

/** Filhos diretos (ordem estável). */
export const FILHOS_DE = (() => {
  const mapa = Object.create(null);
  for (const chave of CHAVES_ARTICULACAO) mapa[chave] = [];
  for (const [filho, pai] of Object.entries(PAI_DE)) {
    if (pai) mapa[pai].push(filho);
  }
  return mapa;
})();

/** Segmentos desenháveis: id → { a, b } (pai → filho). */
export const SEGMENTOS_OSSO = [
  { id: "troncoBaixo", a: "pivo", b: "coluna", espessura: 28 },
  { id: "troncoAlto", a: "coluna", b: "peito", espessura: 30 },
  { id: "pescoco", a: "peito", b: "pescoco", espessura: 14 },
  { id: "cabeca", a: "pescoco", b: "cabeca", espessura: 18 },
  { id: "claviculaE", a: "peito", b: "ombroE", espessura: 12 },
  { id: "bracoE", a: "ombroE", b: "cotoveloE", espessura: 14 },
  { id: "antebracoE", a: "cotoveloE", b: "maoE", espessura: 11 },
  { id: "claviculaD", a: "peito", b: "ombroD", espessura: 12 },
  { id: "bracoD", a: "ombroD", b: "cotoveloD", espessura: 14 },
  { id: "antebracoD", a: "cotoveloD", b: "maoD", espessura: 11 },
  { id: "pelveE", a: "pivo", b: "quadrilE", espessura: 16 },
  { id: "coxaE", a: "quadrilE", b: "joelhoE", espessura: 18 },
  { id: "canelaE", a: "joelhoE", b: "peE", espessura: 13 },
  { id: "pelveD", a: "pivo", b: "quadrilD", espessura: 16 },
  { id: "coxaD", a: "quadrilD", b: "joelhoD", espessura: 18 },
  { id: "canelaD", a: "joelhoD", b: "peD", espessura: 13 },
];

export const ROTULOS_SEGMENTO = {
  troncoBaixo: "Tronco baixo",
  troncoAlto: "Tronco alto",
  pescoco: "Pescoço",
  cabeca: "Cabeça",
  claviculaE: "Clavícula E",
  bracoE: "Braço E",
  antebracoE: "Antebraço E",
  claviculaD: "Clavícula D",
  bracoD: "Braço D",
  antebracoD: "Antebraço D",
  pelveE: "Pelve E",
  coxaE: "Coxa E",
  canelaE: "Canela E",
  pelveD: "Pelve D",
  coxaD: "Coxa D",
  canelaD: "Canela D",
};

/** Cadeias IK de 2 ossos: efeito → meio → raiz. */
export const CADEIAS_IK = {
  maoE: { meio: "cotoveloE", raiz: "ombroE" },
  maoD: { meio: "cotoveloD", raiz: "ombroD" },
  peE: { meio: "joelhoE", raiz: "quadrilE" },
  peD: { meio: "joelhoD", raiz: "quadrilD" },
  cotoveloE: { meio: "cotoveloE", raiz: "ombroE", efeito: "maoE" },
  cotoveloD: { meio: "cotoveloD", raiz: "ombroD", efeito: "maoD" },
  joelhoE: { meio: "joelhoE", raiz: "quadrilE", efeito: "peE" },
  joelhoD: { meio: "joelhoD", raiz: "quadrilD", efeito: "peD" },
};

/** Articulações que podem ser efeito IK direto. */
export const EFEITOS_IK = new Set(["maoE", "maoD", "peE", "peD"]);

/**
 * Pose T em pé, centroada no canvas de design.
 * Coordenadas absolutas no espaço de design.
 */
export function criarPoseRepouso() {
  const cx = LARGURA_DESIGN * 0.5;
  const py = 520;
  return {
    pivo: { x: cx, y: py },
    coluna: { x: cx, y: py - 110 },
    peito: { x: cx, y: py - 220 },
    pescoco: { x: cx, y: py - 290 },
    cabeca: { x: cx, y: py - 370 },
    ombroE: { x: cx - 95, y: py - 230 },
    cotoveloE: { x: cx - 230, y: py - 235 },
    maoE: { x: cx - 360, y: py - 238 },
    ombroD: { x: cx + 95, y: py - 230 },
    cotoveloD: { x: cx + 230, y: py - 235 },
    maoD: { x: cx + 360, y: py - 238 },
    quadrilE: { x: cx - 55, y: py + 20 },
    joelhoE: { x: cx - 58, y: py + 200 },
    peE: { x: cx - 55, y: py + 380 },
    quadrilD: { x: cx + 55, y: py + 20 },
    joelhoD: { x: cx + 58, y: py + 200 },
    peD: { x: cx + 55, y: py + 380 },
  };
}

export function clonarPose(pose) {
  const out = {};
  for (const chave of CHAVES_ARTICULACAO) {
    const p = pose?.[chave];
    out[chave] = p ? { x: p.x, y: p.y } : { x: 0, y: 0 };
  }
  return out;
}

/** Comprimentos rest pose (pai → filho). */
export function medirComprimentos(pose) {
  const lens = Object.create(null);
  for (const chave of CHAVES_ARTICULACAO) {
    const pai = PAI_DE[chave];
    if (!pai) continue;
    const a = pose[pai];
    const b = pose[chave];
    lens[chave] = Math.max(4, Math.hypot(b.x - a.x, b.y - a.y));
  }
  return lens;
}

/** Descendentes (profundidade-primeiro), excluindo a própria chave. */
export function listarDescendentes(raiz) {
  const lista = [];
  const pilha = [...(FILHOS_DE[raiz] || [])];
  while (pilha.length) {
    const atual = pilha.pop();
    lista.push(atual);
    const filhos = FILHOS_DE[atual];
    for (let i = filhos.length - 1; i >= 0; i--) pilha.push(filhos[i]);
  }
  return lista;
}

export function segmentoPorId(id) {
  return SEGMENTOS_OSSO.find((s) => s.id === id) || null;
}

export function segmentoQueTerminaEm(chaveFilho) {
  return SEGMENTOS_OSSO.find((s) => s.b === chaveFilho) || null;
}
