import { distancia } from "./utilitarios.js";

/**
 * IK de 2 ossos: raiz fixa (pé) → joelho → alvo (cintura).
 * preferencia = posição do joelho na pose bind (escolhe o lado correto).
 *
 * Penetração: pés e pescoço ficam no bind; joelhos seguem o IK livre.
 */
export function resolverIkDoisOssos(raiz, alvo, len1, len2, preferencia) {
  const dx = alvo.x - raiz.x;
  const dy = alvo.y - raiz.y;
  let dist = Math.hypot(dx, dy);
  const eps = 0.0001;
  const maxAlcance = len1 + len2 - eps;
  const minAlcance = Math.abs(len1 - len2) + eps;

  if (dist < eps) {
    return { x: raiz.x + preferencia.x - raiz.x, y: raiz.y + len1 };
  }

  if (dist > maxAlcance) {
    const s = maxAlcance / dist;
    const alvoX = raiz.x + dx * s;
    const alvoY = raiz.y + dy * s;
    const t = len1 / (len1 + len2);
    return {
      x: raiz.x + (alvoX - raiz.x) * t,
      y: raiz.y + (alvoY - raiz.y) * t,
    };
  }

  if (dist < minAlcance) {
    dist = minAlcance;
  }

  const dist2 = dist * dist;
  const len12 = len1 * len1;
  const len22 = len2 * len2;
  let cosA = (len12 + dist2 - len22) / (2 * len1 * dist);
  cosA = Math.min(1, Math.max(-1, cosA));
  const senA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  const dirX = dx / dist;
  const dirY = dy / dist;
  const perpX = -dirY;
  const perpY = dirX;

  const baseX = raiz.x + dirX * len1 * cosA;
  const baseY = raiz.y + dirY * len1 * cosA;

  const candA = {
    x: baseX + perpX * len1 * senA,
    y: baseY + perpY * len1 * senA,
  };
  const candB = {
    x: baseX - perpX * len1 * senA,
    y: baseY - perpY * len1 * senA,
  };

  const dA = distancia(candA.x, candA.y, preferencia.x, preferencia.y);
  const dB = distancia(candB.x, candB.y, preferencia.x, preferencia.y);
  return dA <= dB ? candA : candB;
}

export function medirOssosPerna(pe, joelho, cintura) {
  return {
    canela: Math.max(8, distancia(pe.x, pe.y, joelho.x, joelho.y)),
    coxa: Math.max(8, distancia(joelho.x, joelho.y, cintura.x, cintura.y)),
  };
}

/**
 * Resolve joelhos a partir de pés fixos + tronco animado.
 * Pés e pescoço travados no bind; joelhos = IK puro.
 */
export function resolverPoseCompleta(esqueletoBind, troncoAnim) {
  const cinturaAtual = troncoAnim?.cintura || esqueletoBind.cintura;
  const ossosE = medirOssosPerna(
    esqueletoBind.peEsquerdo,
    esqueletoBind.joelhoEsquerdo,
    esqueletoBind.cintura
  );
  const ossosD = medirOssosPerna(
    esqueletoBind.peDireito,
    esqueletoBind.joelhoDireito,
    esqueletoBind.cintura
  );

  const joelhoE = resolverIkDoisOssos(
    esqueletoBind.peEsquerdo,
    cinturaAtual,
    ossosE.canela,
    ossosE.coxa,
    esqueletoBind.joelhoEsquerdo
  );
  const joelhoD = resolverIkDoisOssos(
    esqueletoBind.peDireito,
    cinturaAtual,
    ossosD.canela,
    ossosD.coxa,
    esqueletoBind.joelhoDireito
  );

  return {
    peEsquerdo: esqueletoBind.peEsquerdo,
    peDireito: esqueletoBind.peDireito,
    joelhoEsquerdo: { x: joelhoE.x, y: joelhoE.y },
    joelhoDireito: { x: joelhoD.x, y: joelhoD.y },
    cintura: cinturaAtual,
    pivo: esqueletoBind.pivo,
    coluna: troncoAnim?.coluna
      ? { x: troncoAnim.coluna.x, y: troncoAnim.coluna.y }
      : { ...esqueletoBind.coluna },
    // Pescoço parado na pose de penetração.
    pescoco: { ...esqueletoBind.pescoco },
  };
}

/** @deprecated Use resolverPoseCompleta — mantido para compat. */
export function resolverPosePernas(esqueletoBind, cinturaAtual) {
  return resolverPoseCompleta(esqueletoBind, {
    cintura: cinturaAtual,
    coluna: esqueletoBind.coluna,
    pescoco: esqueletoBind.pescoco,
  });
}
