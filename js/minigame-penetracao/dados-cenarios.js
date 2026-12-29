/** Lista de cenários do minigame de penetração. */

function defMulherMorena() {
  return {
    id: "morena",
    nome: "Morena",
    caminhoLayer: "assets/minigame-penetracao/layer-woman.png",
    caminhoLayerIdle: "assets/minigame-penetracao/layer-woman_idle.png",
    z: 20,
    alvoPenetracao: true,
    modoPoseId: "provocacao",
    escala: 0.81,
    x: -209,
    y: 159,
    pivo: { x: -66, y: 1101 },
    coluna: { x: -109, y: 446 },
    pescoco: { x: 121, y: -46 },
    peEsquerdo: { x: -28, y: 1118 },
    peDireito: { x: -87, y: 1109 },
    joelhoEsquerdo: { x: -53, y: 929 },
    joelhoDireito: { x: -96, y: 948 },
    cintura: { x: 20, y: 605 },
    buceta: { x: 35, y: 633 },
    pivoProfundidade: { x: -19, y: 601 },
    profundidadePct: 25,
    raioBuceta: 41,
    deslizeLivre: 63,
    entradaGraus: -149,
    aceitacaoGraus: 49,
  };
}

/** Loira: bunda à esquerda / abertura à direita (entrada ≈ −8°). */
function defMulherLoira() {
  return {
    id: "loira",
    nome: "Loira",
    caminhoLayer: "assets/minigame-penetracao/layer-blonde-woman.png",
    caminhoLayerIdle: "assets/minigame-penetracao/layer-blonde-woman_idle.png",
    z: 10,
    alvoPenetracao: false,
    modoPoseId: "provocacao",
    escala: 0.66,
    x: 1671,
    y: 204,
    pivo: { x: 1829, y: 1181 },
    coluna: { x: 1869, y: 571 },
    pescoco: { x: 1924, y: 46 },
    peEsquerdo: { x: 1906, y: 1168 },
    peDireito: { x: 1846, y: 1181 },
    joelhoEsquerdo: { x: 1933, y: 873 },
    joelhoDireito: { x: 1906, y: 901 },
    cintura: { x: 1727, y: 651 },
    buceta: { x: 1759, y: 703 },
    pivoProfundidade: { x: 1829, y: 693 },
    profundidadePct: 28,
    raioBuceta: 37,
    deslizeLivre: 70,
    entradaGraus: -8,
    aceitacaoGraus: 42,
  };
}

/**
 * Negra: bunda à esquerda, corpo de frente pra direita (layer 514×1558).
 */
function defMulherNegra() {
  return {
    id: "negra",
    nome: "Negra",
    caminhoLayer: "assets/minigame-penetracao/black-layer-woman.png",
    caminhoLayerIdle: "assets/minigame-penetracao/black-layer-woman_idle.png",
    z: 15,
    alvoPenetracao: false,
    modoPoseId: "provocacao",
    escala: 0.69,
    x: 354,
    y: 94,
    pivo: { x: 533, y: 1237 },
    coluna: { x: 492, y: 470 },
    pescoco: { x: 500, y: -125 },
    peEsquerdo: { x: 600, y: 1168 },
    peDireito: { x: 531, y: 1135 },
    joelhoEsquerdo: { x: 535, y: 899 },
    joelhoDireito: { x: 452, y: 836 },
    cintura: { x: 621, y: 573 },
    buceta: { x: 640, y: 636 },
    pivoProfundidade: { x: 597, y: 616 },
    profundidadePct: 19,
    raioBuceta: 39,
    deslizeLivre: 48,
    entradaGraus: -155,
    aceitacaoGraus: 42,
  };
}

/**
 * Morena 2 (brunette-2): perfil pela direita, bunda à direita (layer 478×1527).
 */
function defMulherMorena2() {
  return {
    id: "morena2",
    nome: "Morena 2",
    caminhoLayer: "assets/minigame-penetracao/brunette-2-layer-woman.png",
    caminhoLayerIdle: "assets/minigame-penetracao/brunette-2-layer-woman_idle.png",
    z: 12,
    alvoPenetracao: false,
    modoPoseId: "provocacao",
    escala: 0.71,
    x: 1229,
    y: 145,
    pivo: { x: 1381, y: 1154 },
    coluna: { x: 1412, y: 539 },
    pescoco: { x: 1465, y: -23 },
    peEsquerdo: { x: 1463, y: 1089 },
    peDireito: { x: 1410, y: 1153 },
    joelhoEsquerdo: { x: 1488, y: 846 },
    joelhoDireito: { x: 1423, y: 854 },
    cintura: { x: 1302, y: 625 },
    buceta: { x: 1309, y: 661 },
    pivoProfundidade: { x: 1429, y: 574 },
    profundidadePct: 59,
    raioBuceta: 39,
    deslizeLivre: 148,
    entradaGraus: -36,
    aceitacaoGraus: 45,
  };
}

export const CENARIOS_PENETRACAO = [
  {
    id: "cena-padrao",
    nome: "Cena padrão",
    espacoLayout: "cena",
    caminhoCena: "assets/minigame-penetracao/cena.jpg",
    caminhoPenis: "assets/minigame-penetracao/layer-cartoon-penis.png",
    mascara: {
      ativa: false,
      presetId: "circulo",
      x: 484,
      y: 469,
      raio: 67,
      rotacaoGraus: 0,
      raioA: 55,
      raioB: 55,
      distancia: 90,
    },
    penis: {
      x: 179,
      y: 702,
      largura: 87,
      comprimento: 251,
      rotacaoGraus: -155,
      avancoMax: 75,
      velocidade: 1.4,
    },
    mulheres: [
      defMulherMorena(),
      defMulherNegra(),
      defMulherMorena2(),
      defMulherLoira(),
    ],
    /** Compat: espelho da mulher ativa. */
    caminhoMulher: "assets/minigame-penetracao/layer-woman.png",
    mulher: defMulherMorena(),
    presetPadrao: "gentilmente",
    modoPosePadrao: "provocacao",
    personagemAtivoId: "morena",
    alvoPenetracaoId: "morena",
    paddingInferiorPct: 0.05,
  },
];

export function obterCenarioPorId(id) {
  return CENARIOS_PENETRACAO.find((cenario) => cenario.id === id) || null;
}

export function obterCenarioPadrao() {
  return CENARIOS_PENETRACAO[0] || null;
}

export function clonarPonto(p) {
  return { x: p.x, y: p.y };
}

export function normalizarEscalaMulher(valor, fallback = 1) {
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(2.5, Math.max(0.25, n));
}

const CHAVES_PONTO_ESQUELETO = [
  "pivo",
  "coluna",
  "pescoco",
  "peEsquerdo",
  "peDireito",
  "joelhoEsquerdo",
  "joelhoDireito",
  "cintura",
  "buceta",
  "pivoProfundidade",
];

/**
 * Redimensiona ossos/sexo em torno da origem da layer (x,y).
 * Mantém profundidadePct via reaplicação externa se necessário.
 */
export function redimensionarMulherNaOrigem(mulher, escalaAntiga, escalaNova) {
  const de = normalizarEscalaMulher(escalaAntiga);
  const para = normalizarEscalaMulher(escalaNova, de);
  if (Math.abs(para - de) < 1e-6) {
    mulher.escala = para;
    return mulher;
  }
  const f = para / de;
  const ox = mulher.x;
  const oy = mulher.y;
  for (const chave of CHAVES_PONTO_ESQUELETO) {
    const p = mulher[chave];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    p.x = ox + (p.x - ox) * f;
    p.y = oy + (p.y - oy) * f;
  }
  if (mulher.raioBuceta != null) {
    mulher.raioBuceta = Math.max(4, (mulher.raioBuceta || 40) * f);
  }
  if (mulher.deslizeLivre != null) {
    mulher.deslizeLivre = Math.max(4, (mulher.deslizeLivre || 48) * f);
  }
  mulher.escala = para;
  return mulher;
}

/**
 * Garante coluna/pescoço/buceta quando o JSON antigo só tinha pivô+cintura.
 */
export function completarPontosTronco(mulher) {
  const pivo = mulher.pivo;
  const cintura = mulher.cintura;
  if (!mulher.coluna && pivo && cintura) {
    mulher.coluna = {
      x: pivo.x * 0.45 + cintura.x * 0.55,
      y: pivo.y * 0.45 + cintura.y * 0.55,
    };
  }
  if (!mulher.pescoco && mulher.coluna && pivo && cintura) {
    mulher.pescoco = {
      x: pivo.x + (pivo.x - cintura.x) * 0.15 - 70,
      y: Math.min(pivo.y, cintura.y) - 220,
    };
  }
  if (!mulher.buceta && cintura) {
    mulher.buceta = { x: cintura.x, y: cintura.y };
  }
  return mulher;
}

export function clonarEsqueleto(mulher) {
  const base = {
    x: mulher.x,
    y: mulher.y,
    escala: normalizarEscalaMulher(mulher.escala, 1),
    raioBuceta: mulher.raioBuceta ?? 40,
    deslizeLivre: mulher.deslizeLivre ?? 48,
    profundidadePct: mulher.profundidadePct ?? 35,
    entradaGraus: mulher.entradaGraus ?? -90,
    aceitacaoGraus: mulher.aceitacaoGraus ?? 28,
    pivo: clonarPonto(mulher.pivo),
    peEsquerdo: clonarPonto(mulher.peEsquerdo),
    peDireito: clonarPonto(mulher.peDireito),
    joelhoEsquerdo: clonarPonto(mulher.joelhoEsquerdo),
    joelhoDireito: clonarPonto(mulher.joelhoDireito),
    cintura: clonarPonto(mulher.cintura),
  };
  if (mulher.coluna) base.coluna = clonarPonto(mulher.coluna);
  if (mulher.pescoco) base.pescoco = clonarPonto(mulher.pescoco);
  if (mulher.buceta) base.buceta = clonarPonto(mulher.buceta);
  if (mulher.pivoProfundidade) {
    base.pivoProfundidade = clonarPonto(mulher.pivoProfundidade);
  }
  completarPontosTronco(base);
  return base;
}

/**
 * Normaliza cenário legado (`mulher` única) → `mulheres[]`.
 */
export function normalizarListaMulheres(cenario) {
  if (Array.isArray(cenario.mulheres) && cenario.mulheres.length > 0) {
    return cenario.mulheres.map((m, i) => ({
      ...clonarEsqueleto(m),
      id: m.id || `mulher-${i}`,
      nome: m.nome || m.id || `Mulher ${i + 1}`,
      caminhoLayer:
        m.caminhoLayer ||
        m.caminhoMulher ||
        cenario.caminhoMulher ||
        "assets/minigame-penetracao/layer-woman.png",
      caminhoLayerIdle: m.caminhoLayerIdle,
      z: Number.isFinite(m.z) ? m.z : i * 10,
      alvoPenetracao:
        m.alvoPenetracao != null
          ? Boolean(m.alvoPenetracao)
          : i === 0 || m.id === cenario.alvoPenetracaoId,
      modoPoseId: m.modoPoseId || cenario.modoPosePadrao || "idle",
      buceta: m.buceta ? clonarPonto(m.buceta) : undefined,
      pivoProfundidade: m.pivoProfundidade
        ? clonarPonto(m.pivoProfundidade)
        : undefined,
      profundidadePct: m.profundidadePct,
    }));
  }

  const unica = cenario.mulher || {};
  return [
    {
      ...clonarEsqueleto(unica),
      id: unica.id || "mulher-principal",
      nome: unica.nome || "Principal",
      caminhoLayer:
        cenario.caminhoMulher ||
        unica.caminhoLayer ||
        "assets/minigame-penetracao/layer-woman.png",
      z: 10,
      alvoPenetracao: true,
      modoPoseId: cenario.modoPosePadrao || "idle",
      buceta: unica.buceta ? clonarPonto(unica.buceta) : undefined,
      pivoProfundidade: unica.pivoProfundidade
        ? clonarPonto(unica.pivoProfundidade)
        : undefined,
      profundidadePct: unica.profundidadePct,
    },
  ];
}
