import {
  anguloEntrePontosGraus,
  diffAnguloGraus,
  distancia,
  grausParaRadianos,
  normalizarGraus,
} from "./utilitarios.js";

const VEL_LIMPEZA = 160;
const PASSO_TESTE = 3;
const PROFUNDIDADE_PADRAO = 56;

/** Ângulo do eixo da buceta: coluna → cintura (fallback pivô → cintura). */
export function anguloTroncoGraus(origemTronco, cintura) {
  return anguloEntrePontosGraus(
    origemTronco.x,
    origemTronco.y,
    cintura.x,
    cintura.y
  );
}

/** Origem do eixo da buceta na pose (coluna se existir). */
export function obterOrigemEixoBuceta(poseOuMulher) {
  return poseOuMulher.coluna || poseOuMulher.pivo;
}

/**
 * entradaGraus no painel/JSON = ângulo mundial na pose bind.
 * Converte para offset local relativo ao eixo coluna→cintura.
 */
export function calcularEntradaLocal(
  entradaMundialGraus,
  origemTronco,
  cinturaBind
) {
  const tronco = anguloTroncoGraus(origemTronco, cinturaBind);
  return diffAnguloGraus(entradaMundialGraus, tronco);
}

/**
 * Centro da buceta (sexo) ≠ cintura (esqueleto/animação).
 * Legado: se só existir cintura, buceta nasce nela.
 */
export function completarBuceta(mulher) {
  if (mulher.buceta) return mulher;
  if (mulher.cintura) {
    mulher.buceta = { x: mulher.cintura.x, y: mulher.cintura.y };
  }
  return mulher;
}

/**
 * Buceta animada: acompanha a cintura com offset do bind
 * (colocação independente; reage ao balanço do quadril).
 */
export function obterBucetaAnim(mulher, cinturaAnim = null) {
  completarBuceta(mulher);
  const cBind = mulher.cintura;
  const bBind = mulher.buceta;
  const c = cinturaAnim || cBind;
  if (!cBind || !bBind || !c) return bBind ? { ...bBind } : null;
  return {
    x: c.x + (bBind.x - cBind.x),
    y: c.y + (bBind.y - cBind.y),
  };
}

/**
 * Pivô de profundidade máx. (sem colisão com o pau).
 * Relativo à buceta; entrada = buceta → pivô.
 */
export function completarPivoProfundidade(mulher) {
  completarBuceta(mulher);
  if (mulher.pivoProfundidade) return mulher;
  const b = mulher.buceta;
  if (!b) return mulher;
  const livre = Math.max(
    12,
    Number(mulher.deslizeLivre) || PROFUNDIDADE_PADRAO
  );
  const ang = grausParaRadianos(mulher.entradaGraus ?? -90);
  mulher.pivoProfundidade = {
    x: b.x + Math.cos(ang) * livre,
    y: b.y + Math.sin(ang) * livre,
  };
  return mulher;
}

/** Distância buceta → pivô de profundidade. */
export function medirProfundidadeMax(buceta, pivoProfundidade) {
  if (!buceta || !pivoProfundidade) return PROFUNDIDADE_PADRAO;
  return Math.max(
    4,
    distancia(buceta.x, buceta.y, pivoProfundidade.x, pivoProfundidade.y)
  );
}

/** Profundidade em % do comprimento do pau (0–100). */
export function medirProfundidadePct(mulher, comprimentoPenis) {
  completarBuceta(mulher);
  completarPivoProfundidade(mulher);
  const L = Math.max(8, Number(comprimentoPenis) || 8);
  const dist = medirProfundidadeMax(mulher.buceta, mulher.pivoProfundidade);
  return Math.min(100, Math.max(0, (dist / L) * 100));
}

/**
 * Ajusta o pivô de profundidade em % do pau, mantendo a direção
 * (`entradaGraus`, ou o eixo atual buceta→pivô se ainda não houver ângulo).
 */
export function aplicarProfundidadePct(mulher, pct, comprimentoPenis) {
  completarBuceta(mulher);
  completarPivoProfundidade(mulher);
  const L = Math.max(8, Number(comprimentoPenis) || 8);
  const pctClamped = Math.min(100, Math.max(0, Number(pct) || 0));
  const dist = (pctClamped / 100) * L;

  let ang = mulher.entradaGraus;
  if (!Number.isFinite(ang)) {
    if (
      mulher.buceta &&
      mulher.pivoProfundidade &&
      medirProfundidadeMax(mulher.buceta, mulher.pivoProfundidade) > 2
    ) {
      ang = entradaPorPivoProfundidadeGraus(
        mulher.buceta,
        mulher.pivoProfundidade
      );
    } else {
      ang = -90;
    }
  }
  const rad = grausParaRadianos(ang);

  mulher.profundidadePct = pctClamped;
  mulher.deslizeLivre = Math.round(dist);
  mulher.pivoProfundidade = {
    x: mulher.buceta.x + Math.cos(rad) * dist,
    y: mulher.buceta.y + Math.sin(rad) * dist,
  };
  mulher.entradaGraus = ang;
  mulher.entradaLocalGraus = calcularEntradaLocal(
    ang,
    obterOrigemEixoBuceta(mulher),
    mulher.cintura
  );
  return mulher;
}

/**
 * Pivô animado: acompanha a buceta animada com o offset do bind.
 */
export function obterPivoProfundidadeAnim(mulher, bucetaAnim = null) {
  completarPivoProfundidade(mulher);
  const bBind = mulher.buceta;
  const pBind = mulher.pivoProfundidade;
  const b = bucetaAnim || bBind;
  if (!bBind || !pBind || !b) return pBind ? { ...pBind } : null;
  return {
    x: b.x + (pBind.x - bBind.x),
    y: b.y + (pBind.y - bBind.y),
  };
}

/** Direção de entrada (para dentro) a partir do pivô de profundidade. */
export function entradaPorPivoProfundidadeGraus(buceta, pivoProfundidade) {
  return anguloEntrePontosGraus(
    buceta.x,
    buceta.y,
    pivoProfundidade.x,
    pivoProfundidade.y
  );
}

/** Sincroniza entradaGraus / profundidadePct a partir do pivô + buceta. */
export function sincronizarEntradaDoPivoProfundidade(
  mulher,
  comprimentoPenis = null
) {
  completarPivoProfundidade(mulher);
  const entrada = entradaPorPivoProfundidadeGraus(
    mulher.buceta,
    mulher.pivoProfundidade
  );
  mulher.entradaGraus = entrada;
  mulher.entradaLocalGraus = calcularEntradaLocal(
    entrada,
    obterOrigemEixoBuceta(mulher),
    mulher.cintura
  );
  const dist = medirProfundidadeMax(mulher.buceta, mulher.pivoProfundidade);
  mulher.deslizeLivre = Math.round(dist);
  if (comprimentoPenis != null && Number(comprimentoPenis) > 0) {
    const L = Math.max(8, Number(comprimentoPenis));
    // Cap em 100% do pau: puxa o pivô se estiver além.
    if (dist > L) {
      aplicarProfundidadePct(mulher, 100, L);
    } else {
      mulher.profundidadePct = Math.min(100, Math.max(0, (dist / L) * 100));
    }
  } else if (mulher.profundidadePct == null) {
    mulher.profundidadePct = 35;
  }
  return entrada;
}

/**
 * Direção de entrada efetiva no frame.
 * Com pivô: eixo buceta→pivô animado. Senão: tronco+local.
 */
export function obterEntradaEfetivaGraus(mulher, cinturaAtual, poseAnim = null) {
  const cintura = poseAnim?.cintura || cinturaAtual || mulher.cintura;
  const buceta = obterBucetaAnim(mulher, cintura);
  if (mulher.pivoProfundidade && buceta) {
    const prof = obterPivoProfundidadeAnim(mulher, buceta);
    if (prof) {
      return normalizarGraus(entradaPorPivoProfundidadeGraus(buceta, prof));
    }
  }

  const cinturaBind = mulher.cintura;
  const origemBind = obterOrigemEixoBuceta(mulher);
  const troncoBind = anguloTroncoGraus(origemBind, cinturaBind);
  const local =
    mulher.entradaLocalGraus != null
      ? mulher.entradaLocalGraus
      : diffAnguloGraus(mulher.entradaGraus ?? -90, troncoBind);

  const origem = poseAnim?.coluna || origemBind;
  return normalizarGraus(anguloTroncoGraus(origem, cintura) + local);
}

/**
 * Avalia se a abordagem base→buceta está dentro do cone de entrada.
 */
export function avaliarEntradaBuceta({
  baseX,
  baseY,
  alvoX,
  alvoY,
  entradaGraus,
  aceitacaoGraus,
}) {
  const dirAbordagem = anguloEntrePontosGraus(baseX, baseY, alvoX, alvoY);
  const delta = diffAnguloGraus(dirAbordagem, entradaGraus);
  const aceitacao = Math.max(1, aceitacaoGraus);
  return {
    dirAbordagem,
    delta,
    alinhado: Math.abs(delta) <= aceitacao,
    aceitacao,
    entradaGraus: normalizarGraus(entradaGraus),
  };
}

/**
 * Ponto-alvo do torque de entrada:
 * ponto mais próximo da ponta (no comprimento natural) que está
 * no eixo de entrada (pelo centro da buceta) E dentro do círculo.
 * Não é o centro — melhora a ilusão de “achar” a boca.
 */
export function calcularAlvoTorqueEntrada({
  baseX,
  baseY,
  rotacaoGraus,
  comprimentoNatural,
  centroX,
  centroY,
  raioBuceta,
  entradaGraus,
}) {
  const L = Math.max(8, comprimentoNatural);
  const R = Math.max(4, raioBuceta);
  const angDick = grausParaRadianos(rotacaoGraus);
  const pontaX = baseX + Math.cos(angDick) * L;
  const pontaY = baseY + Math.sin(angDick) * L;

  const angEnt = grausParaRadianos(entradaGraus);
  const ex = Math.cos(angEnt);
  const ey = Math.sin(angEnt);

  let t = (pontaX - centroX) * ex + (pontaY - centroY) * ey;
  t = Math.max(-R, Math.min(R, t));

  const x = centroX + ex * t;
  const y = centroY + ey * t;
  return {
    x,
    y,
    pontaX,
    pontaY,
    t,
    anguloDesejado: anguloEntrePontosGraus(baseX, baseY, x, y),
  };
}

const VEL_TORQUE_MAX = 240;
const GANHO_TORQUE = 9.5;

/**
 * Quanto do comprimento natural já passou da borda da buceta (0–1+).
 * >0 = ponta já “dentro” do círculo ao longo do eixo do pau.
 */
export function fracaoPenisDentroBuceta({
  baseX,
  baseY,
  rotacaoGraus,
  comprimentoNatural,
  centroX,
  centroY,
  raioBuceta,
}) {
  const L = Math.max(8, comprimentoNatural);
  const R = Math.max(4, raioBuceta);
  const ang = grausParaRadianos(rotacaoGraus);
  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang);
  const distAteCentro =
    (centroX - baseX) * dirX + (centroY - baseY) * dirY;
  if (distAteCentro <= 0) return 0;
  const distAteBorda = distAteCentro - R;
  const penetrou = L - distAteBorda;
  if (penetrou <= 0) return 0;
  return penetrou / L;
}

/**
 * Gira o pau em direção ao alvo (torque), sem snap instantâneo.
 */
export function aplicarTorqueParaAlvo({
  rotacaoGraus,
  velAngular = 0,
  baseX,
  baseY,
  alvoX,
  alvoY,
  dt,
  velMax = VEL_TORQUE_MAX,
  ganho = GANHO_TORQUE,
  multVel = 1,
}) {
  const dtClamped = Math.min(0.05, Math.max(0, dt || 0));
  const mult = Math.max(0.1, Number(multVel) || 1);
  const desejado = anguloEntrePontosGraus(baseX, baseY, alvoX, alvoY);
  const delta = diffAnguloGraus(desejado, rotacaoGraus);

  if (Math.abs(delta) < 0.65) {
    return {
      rotacaoGraus: desejado,
      velAngular: 0,
      anguloDesejado: desejado,
      delta: 0,
      alinhadoFino: true,
    };
  }

  const ganhoEfetivo = ganho * mult;
  const velMaxEfetivo = velMax * mult;
  let vel = delta * ganhoEfetivo;
  if (vel > velMaxEfetivo) vel = velMaxEfetivo;
  if (vel < -velMaxEfetivo) vel = -velMaxEfetivo;
  vel = (Number(velAngular) || 0) * 0.22 + vel * 0.78;

  return {
    rotacaoGraus: normalizarGraus(rotacaoGraus + vel * dtClamped),
    velAngular: vel,
    anguloDesejado: desejado,
    delta,
    alinhadoFino: false,
  };
}

function distPontoSegmento(ax, ay, bx, by, cx, cy) {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-8) return distancia(ax, ay, cx, cy);
  let t = ((cx - ax) * abx + (cy - ay) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  return distancia(ax + abx * t, ay + aby * t, cx, cy);
}

/** O corpo do pau (base→ponta) invade o círculo da buceta? */
export function pauSobrepoeBuceta({
  baseX,
  baseY,
  rotacaoGraus,
  comprimento,
  alvoX,
  alvoY,
  raioBuceta,
}) {
  const ang = grausParaRadianos(rotacaoGraus);
  const pontaX = baseX + Math.cos(ang) * comprimento;
  const pontaY = baseY + Math.sin(ang) * comprimento;
  const dist = distPontoSegmento(
    baseX,
    baseY,
    pontaX,
    pontaY,
    alvoX,
    alvoY
  );
  return {
    sobrepoe: dist < raioBuceta,
    dist,
    pontaX,
    pontaY,
  };
}

function penetraçãoNoCirculo(rotacaoGraus, opts) {
  const { dist } = pauSobrepoeBuceta({ ...opts, rotacaoGraus });
  return opts.raioBuceta - dist;
}

/**
 * Desalinhado + dentro do círculo rosa:
 * gira até o corpo sair do círculo. Alinhado → não deflete.
 */
export function aplicarRotacaoAteSairDoCirculo({
  rotacaoGraus,
  velAngular = 0,
  alinhado,
  baseX,
  baseY,
  comprimento,
  alvoX,
  alvoY,
  raioBuceta,
  dt,
}) {
  const dtClamped = Math.min(0.05, Math.max(0, dt || 0));
  const opts = {
    baseX,
    baseY,
    comprimento,
    alvoX,
    alvoY,
    raioBuceta,
  };

  if (alinhado) {
    return {
      rotacaoGraus: normalizarGraus(rotacaoGraus),
      velAngular: 0,
      limpando: false,
    };
  }

  const { sobrepoe } = pauSobrepoeBuceta({
    ...opts,
    rotacaoGraus,
  });

  if (!sobrepoe) {
    let vel = velAngular * Math.exp(-12 * dtClamped);
    if (Math.abs(vel) < 1) vel = 0;
    return {
      rotacaoGraus: normalizarGraus(rotacaoGraus + vel * dtClamped),
      velAngular: vel,
      limpando: false,
    };
  }

  const pen0 = penetraçãoNoCirculo(rotacaoGraus, opts);
  const penEsq = penetraçãoNoCirculo(rotacaoGraus - PASSO_TESTE, opts);
  const penDir = penetraçãoNoCirculo(rotacaoGraus + PASSO_TESTE, opts);
  let sentido = 0;
  if (penEsq < penDir && penEsq < pen0) sentido = -1;
  else if (penDir < penEsq && penDir < pen0) sentido = 1;
  else {
    const ang = grausParaRadianos(rotacaoGraus);
    const pontaX = baseX + Math.cos(ang) * comprimento;
    const pontaY = baseY + Math.sin(ang) * comprimento;
    const vx = pontaX - alvoX;
    const vy = pontaY - alvoY;
    const perpX = -Math.sin(ang);
    const perpY = Math.cos(ang);
    sentido = Math.sign(vx * perpX + vy * perpY) || 1;
  }

  const vel = sentido * VEL_LIMPEZA;
  return {
    rotacaoGraus: normalizarGraus(rotacaoGraus + vel * dtClamped),
    velAngular: vel,
    limpando: true,
  };
}
