/**
 * Espaço de design = pixels do mundo (cena + extensão horizontal).
 * Simulação, layout e JSON vivem aqui; a câmera só apresenta na tela.
 */

/** Margem extra de alcance (design px) — ~48px em viewport 720p height-fit. */
export const MARGEM_ALCANCE_DESIGN = 77;

/** Empurrão máximo da reação de cintura (design px). */
export const EMPURRAO_REACAO_DESIGN = 45;

/**
 * Escala usada na calibração legada (coords de tela → design).
 * Altura de referência 720 / altura natural da cena 1152.
 */
export const ESCALA_LAYOUT_LEGADO = 720 / 1152;

/** Largura máxima visível da janela (design px). */
export const VIEWPORT_LARGURA_MAX = 1080;

/** Fator de parallax do fundo (0 = fixo, 1 = gruda na câmera). */
export const FATOR_PARALLAX_FUNDO = 0.68;

export function normalizarPaddingInferiorPct(valor, fallback = 0.05) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return fallback;
  const limitado = Math.min(0.5, Math.max(0, n));
  return Math.round(limitado * 100) / 100;
}

/**
 * Limites horizontais do mundo: crescem com o conteúdo (sem teto rígido).
 */
export function calcularLimitesMundoHorizontal({
  cenaLargura,
  personagens = [],
  penis = null,
  margem = 280,
}) {
  let minX = 0;
  let maxX = Math.max(1, Number(cenaLargura) || 1);

  for (const item of personagens) {
    const dados = item?.dados || item;
    if (!dados) continue;
    const img = item?.personagem?.img || item?.img || null;
    const escala = Number(dados.escala) > 0 ? Number(dados.escala) : 1;
    const wLayer = img?.naturalWidth ? img.naturalWidth * escala : 400 * escala;
    minX = Math.min(minX, dados.x, dados.x + wLayer);
    maxX = Math.max(maxX, dados.x, dados.x + wLayer);
    for (const chave of [
      "pivo",
      "cintura",
      "buceta",
      "pescoco",
      "peEsquerdo",
      "peDireito",
    ]) {
      const p = dados[chave];
      if (!p || !Number.isFinite(p.x)) continue;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
    }
  }

  if (penis && Number.isFinite(penis.x)) {
    const L = Number(penis.comprimento) || 0;
    minX = Math.min(minX, penis.x - 40, penis.x + L);
    maxX = Math.max(maxX, penis.x + 40, penis.x + L);
  }

  return {
    minX: minX - margem,
    maxX: maxX + margem,
  };
}

/**
 * Câmera panorâmica: preenche o canvas pela altura útil (corta padding inferior),
 * pan só em X. Sem letterbox — a janela horizontal acompanha a largura da tela.
 */
export function calcularCameraPanoramica({
  canvasLargura,
  canvasAltura,
  cenaLargura,
  cenaAltura,
  mundoMinX = 0,
  mundoMaxX = null,
  panX = 0,
  paddingInferiorPct = 0.05,
  viewportLarguraMax = VIEWPORT_LARGURA_MAX,
}) {
  const pad = normalizarPaddingInferiorPct(paddingInferiorPct);
  const cw = Math.max(1, canvasLargura);
  const ch = Math.max(1, canvasAltura);
  const cenaW = Math.max(1, cenaLargura);
  const cenaH = Math.max(1, cenaAltura);
  const alturaUtil = Math.max(8, cenaH * (1 - pad));
  const escala = ch / alturaUtil;
  const larguraVisivel = cw / escala;
  const vmax = Math.max(320, Number(viewportLarguraMax) || VIEWPORT_LARGURA_MAX);

  const maxX =
    mundoMaxX != null && Number.isFinite(mundoMaxX)
      ? mundoMaxX
      : cenaW;
  const minX = Number.isFinite(mundoMinX) ? mundoMinX : 0;
  const panMin = minX;
  const panMax = Math.max(panMin, maxX - larguraVisivel);
  const pan = Math.min(panMax, Math.max(panMin, Number(panX) || 0));

  return {
    escala,
    origemX: -pan * escala,
    origemY: 0,
    designLargura: Math.max(cenaW, maxX - minX, larguraVisivel),
    designAltura: cenaH,
    cenaLargura: cenaW,
    cenaAltura: cenaH,
    panX: pan,
    panMin,
    panMax,
    larguraVisivel,
    alturaUtil,
    paddingInferiorPct: pad,
    viewportLarguraMax: vmax,
    mundoMinX: minX,
    mundoMaxX: maxX,
    visivel: {
      x: pan,
      y: 0,
      largura: larguraVisivel,
      altura: alturaUtil,
    },
  };
}

export function criarCamera(encaixe, designLargura, designAltura) {
  const escala = encaixe?.escala > 0 ? encaixe.escala : 1;
  const origemX = encaixe?.x ?? encaixe?.origemX ?? 0;
  const origemY = encaixe?.y ?? encaixe?.origemY ?? 0;
  const panX = encaixe?.panX ?? 0;
  const visivel = encaixe?.visivel || {
    x: panX,
    y: 0,
    largura: designLargura,
    altura: designAltura,
  };

  return {
    escala,
    origemX,
    origemY,
    designLargura,
    designAltura,
    panX,
    panMin: encaixe?.panMin ?? 0,
    panMax: encaixe?.panMax ?? 0,
    larguraVisivel: encaixe?.larguraVisivel ?? designLargura,
    alturaUtil: encaixe?.alturaUtil ?? designAltura,
    paddingInferiorPct: encaixe?.paddingInferiorPct ?? 0,
    viewportLarguraMax: encaixe?.viewportLarguraMax ?? VIEWPORT_LARGURA_MAX,
    mundoMinX: encaixe?.mundoMinX ?? 0,
    mundoMaxX: encaixe?.mundoMaxX ?? designLargura,
    cenaLargura: encaixe?.cenaLargura ?? designLargura,
    cenaAltura: encaixe?.cenaAltura ?? designAltura,
    visivel,
    paraTelaX(x) {
      return origemX + x * escala;
    },
    paraTelaY(y) {
      return origemY + y * escala;
    },
    paraTelaPonto(p) {
      return { x: origemX + p.x * escala, y: origemY + p.y * escala };
    },
    paraDesignX(x) {
      return (x - origemX) / escala;
    },
    paraDesignY(y) {
      return (y - origemY) / escala;
    },
    paraDesignPonto(p) {
      return {
        x: (p.x - origemX) / escala,
        y: (p.y - origemY) / escala,
      };
    },
    escalar(comprimento) {
      return comprimento * escala;
    },
    desescalar(comprimento) {
      return comprimento / escala;
    },
    raioHitDesign(raioTelaCss) {
      return raioTelaCss / escala;
    },
  };
}

/**
 * Atualiza câmera panorâmica + pan suave em direção ao foco.
 */
export function atualizarCameraEstado(
  estado,
  imgCena,
  {
    focoX = null,
    dt = 0,
    suavizacao = 5.5,
  } = {}
) {
  const cenaW = imgCena?.naturalWidth || estado.designLargura || 1;
  const cenaH = imgCena?.naturalHeight || estado.designAltura || 1;
  const limites =
    estado.limitesMundo ||
    calcularLimitesMundoHorizontal({
      cenaLargura: cenaW,
      personagens: [],
      penis: null,
    });

  const pad = normalizarPaddingInferiorPct(
    estado.paddingInferiorPct,
    0.05
  );
  estado.paddingInferiorPct = pad;

  // Pré-cálculo da largura visível pra centralizar o foco.
  const alturaUtil = Math.max(8, cenaH * (1 - pad));
  const escalaProbe = Math.max(0.0001, estado.altura / alturaUtil);
  const larguraVisivelProbe = estado.largura / escalaProbe;

  if (Number.isFinite(focoX)) {
    const alvoPan = focoX - larguraVisivelProbe * 0.5;
    const k = 1 - Math.exp(-suavizacao * Math.min(0.05, Math.max(0, dt)));
    const atual = Number.isFinite(estado.panX) ? estado.panX : alvoPan;
    estado.panX = atual + (alvoPan - atual) * k;
  } else if (!Number.isFinite(estado.panX)) {
    estado.panX = 0;
  }

  const encaixe = calcularCameraPanoramica({
    canvasLargura: estado.largura,
    canvasAltura: estado.altura,
    cenaLargura: cenaW,
    cenaAltura: cenaH,
    mundoMinX: limites.minX,
    mundoMaxX: limites.maxX,
    panX: estado.panX,
    paddingInferiorPct: pad,
    viewportLarguraMax: VIEWPORT_LARGURA_MAX,
  });

  estado.panX = encaixe.panX;
  estado.encaixeCena = {
    x: encaixe.origemX,
    y: encaixe.origemY,
    largura: encaixe.larguraVisivel * encaixe.escala,
    altura: encaixe.alturaUtil * encaixe.escala,
    escala: encaixe.escala,
    ...encaixe,
  };
  estado.designLargura = encaixe.designLargura;
  estado.designAltura = encaixe.designAltura;
  estado.camera = criarCamera(
    estado.encaixeCena,
    encaixe.designLargura,
    encaixe.designAltura
  );
  return estado.camera;
}

/** Aplica transform do mundo (design → CSS px × dpr). */
export function aplicarTransformMundo(ctx, camera, dpr) {
  ctx.setTransform(
    dpr * camera.escala,
    0,
    0,
    dpr * camera.escala,
    dpr * camera.origemX,
    dpr * camera.origemY
  );
}

function escalarPontoLegado(p, s) {
  return { x: p.x / s, y: p.y / s };
}

/**
 * Converte layout calibrado em coords de tela legadas para espaço da cena.
 * No-op se já estiver marcado como espacoLayout === "cena".
 */
export function normalizarLayoutCenario(cenario, escalaLegado = ESCALA_LAYOUT_LEGADO) {
  if (!cenario || cenario.espacoLayout === "cena") {
    return cenario;
  }
  const s = escalaLegado > 0 ? escalaLegado : ESCALA_LAYOUT_LEGADO;
  const m = cenario.mascara;
  const p = cenario.penis;
  const u = cenario.mulher;
  return {
    ...cenario,
    espacoLayout: "cena",
    mascara: {
      ativa: m.ativa !== false,
      presetId: m.presetId || "circulo",
      x: m.x / s,
      y: m.y / s,
      raio: (m.raio ?? 40) / s,
      rotacaoGraus: m.rotacaoGraus ?? 0,
      raioA: (m.raioA ?? m.raio ?? 40) / s,
      raioB: (m.raioB ?? m.raio ?? 40) / s,
      distancia: (m.distancia ?? 80) / s,
    },
    penis: {
      ...p,
      x: p.x / s,
      y: p.y / s,
      largura: p.largura / s,
      comprimento: p.comprimento / s,
      avancoMax: p.avancoMax / s,
    },
    mulher: {
      ...u,
      x: u.x / s,
      y: u.y / s,
      raioBuceta: (u.raioBuceta ?? 40) / s,
      pivo: escalarPontoLegado(u.pivo, s),
      peEsquerdo: escalarPontoLegado(u.peEsquerdo, s),
      peDireito: escalarPontoLegado(u.peDireito, s),
      joelhoEsquerdo: escalarPontoLegado(u.joelhoEsquerdo, s),
      joelhoDireito: escalarPontoLegado(u.joelhoDireito, s),
      cintura: escalarPontoLegado(u.cintura, s),
      ...(u.buceta ? { buceta: escalarPontoLegado(u.buceta, s) } : {}),
      ...(u.coluna ? { coluna: escalarPontoLegado(u.coluna, s) } : {}),
      ...(u.pescoco ? { pescoco: escalarPontoLegado(u.pescoco, s) } : {}),
      ...(u.pivoProfundidade
        ? { pivoProfundidade: escalarPontoLegado(u.pivoProfundidade, s) }
        : {}),
      deslizeLivre: (u.deslizeLivre ?? 48) / s,
    },
  };
}
