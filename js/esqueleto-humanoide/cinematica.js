import {
  CADEIAS_IK,
  EFEITOS_IK,
  FILHOS_DE,
  PAI_DE,
  listarDescendentes,
} from "./dados.js";
import {
  anguloDe,
  clampar,
  distancia,
  pontoPolar,
  rotacionarEmTorno,
} from "./utilitarios.js";

/**
 * IK de 2 ossos clássico.
 * preferencia escolhe o lado do “cotovelo/joelho”.
 */
export function resolverIkDoisOssos(raiz, alvo, len1, len2, preferencia) {
  const dx = alvo.x - raiz.x;
  const dy = alvo.y - raiz.y;
  let dist = Math.hypot(dx, dy);
  const eps = 1e-4;
  const maxAlcance = len1 + len2 - eps;
  const minAlcance = Math.abs(len1 - len2) + eps;

  if (dist < eps) {
    return {
      meio: {
        x: raiz.x + (preferencia?.x ?? raiz.x + len1) - raiz.x,
        y: raiz.y + len1,
      },
      efeito: { x: raiz.x, y: raiz.y + Math.min(maxAlcance, len1 + len2) * 0.5 },
    };
  }

  let alvoX = alvo.x;
  let alvoY = alvo.y;
  if (dist > maxAlcance) {
    const s = maxAlcance / dist;
    alvoX = raiz.x + dx * s;
    alvoY = raiz.y + dy * s;
    dist = maxAlcance;
  } else if (dist < minAlcance) {
    const s = minAlcance / dist;
    alvoX = raiz.x + dx * s;
    alvoY = raiz.y + dy * s;
    dist = minAlcance;
  }

  const dist2 = dist * dist;
  const len12 = len1 * len1;
  const len22 = len2 * len2;
  let cosA = (len12 + dist2 - len22) / (2 * len1 * dist);
  cosA = clampar(cosA, -1, 1);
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

  let meio = candA;
  if (preferencia) {
    const dA = distancia(candA.x, candA.y, preferencia.x, preferencia.y);
    const dB = distancia(candB.x, candB.y, preferencia.x, preferencia.y);
    meio = dA <= dB ? candA : candB;
  }

  return { meio, efeito: { x: alvoX, y: alvoY } };
}

/** Rotaciona articulação + descendentes em torno de um pivô. */
export function rotacionarSubarvore(pose, raizChave, ox, oy, delta) {
  if (Math.abs(delta) < 1e-9) return;
  const alvos = [raizChave, ...listarDescendentes(raizChave)];
  for (const chave of alvos) {
    const p = pose[chave];
    const r = rotacionarEmTorno(p.x, p.y, ox, oy, delta);
    p.x = r.x;
    p.y = r.y;
  }
}

/**
 * FK: move a articulação para o ângulo apontando ao alvo,
 * preservando comprimento do osso pai→filho e arrastando a subárvore.
 */
export function arrastarArticulacaoFk(pose, comprimentos, chave, alvoX, alvoY) {
  const pai = PAI_DE[chave];
  if (!pai) {
    const dx = alvoX - pose[chave].x;
    const dy = alvoY - pose[chave].y;
    for (const k of [chave, ...listarDescendentes(chave)]) {
      pose[k].x += dx;
      pose[k].y += dy;
    }
    return;
  }

  const origem = pose[pai];
  const atual = pose[chave];
  const len = comprimentos[chave] || distancia(origem.x, origem.y, atual.x, atual.y);
  const angAtual = anguloDe(origem.x, origem.y, atual.x, atual.y);
  const angAlvo = anguloDe(origem.x, origem.y, alvoX, alvoY);
  const delta = angAlvo - angAtual;
  rotacionarSubarvore(pose, chave, origem.x, origem.y, delta);

  // Garante comprimento exato (evita drift).
  const novo = pontoPolar(origem.x, origem.y, angAlvo, len);
  const corrX = novo.x - pose[chave].x;
  const corrY = novo.y - pose[chave].y;
  if (Math.abs(corrX) > 1e-6 || Math.abs(corrY) > 1e-6) {
    for (const k of [chave, ...listarDescendentes(chave)]) {
      pose[k].x += corrX;
      pose[k].y += corrY;
    }
  }
}

/**
 * Arrasta um osso (segmento) rotacionando o filho distal em torno do proximal.
 */
export function arrastarOssoFk(pose, comprimentos, chaveFilho, alvoX, alvoY) {
  arrastarArticulacaoFk(pose, comprimentos, chaveFilho, alvoX, alvoY);
}

/**
 * IK: posiciona efeito (mão/pé); meio (cotovelo/joelho) resolve.
 * Filhos do meio além do efeito acompanham via offset relativo.
 */
export function arrastarEfeitoIk(pose, comprimentos, chaveEfeito, alvoX, alvoY) {
  const cadeia = CADEIAS_IK[chaveEfeito];
  if (!cadeia || !EFEITOS_IK.has(chaveEfeito)) {
    arrastarArticulacaoFk(pose, comprimentos, chaveEfeito, alvoX, alvoY);
    return;
  }

  const { meio, raiz } = cadeia;
  const pRaiz = pose[raiz];
  const pMeioAntes = { x: pose[meio].x, y: pose[meio].y };
  const pEfeitoAntes = { x: pose[chaveEfeito].x, y: pose[chaveEfeito].y };

  const len1 = comprimentos[meio] || distancia(pRaiz.x, pRaiz.y, pMeioAntes.x, pMeioAntes.y);
  const len2 =
    comprimentos[chaveEfeito] ||
    distancia(pMeioAntes.x, pMeioAntes.y, pEfeitoAntes.x, pEfeitoAntes.y);

  const solucao = resolverIkDoisOssos(
    pRaiz,
    { x: alvoX, y: alvoY },
    len1,
    len2,
    pMeioAntes
  );

  // Offset dos filhos do meio (exceto o efeito) e filhos do efeito.
  const deltaMeioX = solucao.meio.x - pMeioAntes.x;
  const deltaMeioY = solucao.meio.y - pMeioAntes.y;
  pose[meio].x = solucao.meio.x;
  pose[meio].y = solucao.meio.y;

  for (const filho of FILHOS_DE[meio] || []) {
    if (filho === chaveEfeito) continue;
    const desc = [filho, ...listarDescendentes(filho)];
    for (const k of desc) {
      pose[k].x += deltaMeioX;
      pose[k].y += deltaMeioY;
    }
  }

  const deltaEfX = solucao.efeito.x - pEfeitoAntes.x;
  const deltaEfY = solucao.efeito.y - pEfeitoAntes.y;
  pose[chaveEfeito].x = solucao.efeito.x;
  pose[chaveEfeito].y = solucao.efeito.y;

  for (const filho of listarDescendentes(chaveEfeito)) {
    pose[filho].x += deltaEfX;
    pose[filho].y += deltaEfY;
  }
}

/**
 * Arrasta o meio da cadeia (cotovelo/joelho) com efeito fixo em comprimento:
 * orbita o meio em torno da raiz mantendo len1, e reposiciona o efeito
 * mantendo len2 na direção preferida (ou IK re-solve com efeito preso).
 *
 * UX padrão: arrastar joelho gira o plano da perna (pole vector).
 */
export function arrastarMeioCadeia(pose, comprimentos, chaveMeio, alvoX, alvoY) {
  const cadeia = CADEIAS_IK[chaveMeio];
  if (!cadeia?.efeito) {
    arrastarArticulacaoFk(pose, comprimentos, chaveMeio, alvoX, alvoY);
    return;
  }

  const { raiz, efeito } = cadeia;
  const pRaiz = pose[raiz];
  const len1 = comprimentos[chaveMeio] || distancia(pRaiz.x, pRaiz.y, pose[chaveMeio].x, pose[chaveMeio].y);
  const len2 =
    comprimentos[efeito] ||
    distancia(pose[chaveMeio].x, pose[chaveMeio].y, pose[efeito].x, pose[efeito].y);

  // Meio orbitando a raiz na direção do cursor.
  const ang = anguloDe(pRaiz.x, pRaiz.y, alvoX, alvoY);
  const novoMeio = pontoPolar(pRaiz.x, pRaiz.y, ang, len1);

  // Efeito: mantém distância à raiz se possível; senão projeta.
  const efeitoAtual = pose[efeito];
  const distRaizEfeito = distancia(pRaiz.x, pRaiz.y, efeitoAtual.x, efeitoAtual.y);
  const alcanceMax = len1 + len2;
  const alcanceMin = Math.abs(len1 - len2);
  let alvoEfeito = { x: efeitoAtual.x, y: efeitoAtual.y };
  if (distRaizEfeito > alcanceMax || distRaizEfeito < alcanceMin) {
    const angEf = anguloDe(pRaiz.x, pRaiz.y, efeitoAtual.x, efeitoAtual.y);
    const d = clampar(distRaizEfeito, alcanceMin, alcanceMax);
    alvoEfeito = pontoPolar(pRaiz.x, pRaiz.y, angEf, d);
  }

  // Resolve com preferência = novo meio (força o lado).
  const solucao = resolverIkDoisOssos(pRaiz, alvoEfeito, len1, len2, novoMeio);

  // Preferência forte: coloca o meio no anel e re-ancora o efeito.
  pose[chaveMeio].x = novoMeio.x;
  pose[chaveMeio].y = novoMeio.y;

  const ang2 = anguloDe(novoMeio.x, novoMeio.y, alvoEfeito.x, alvoEfeito.y);
  const novoEfeito = pontoPolar(novoMeio.x, novoMeio.y, ang2, len2);
  // Se o efeito ficou fora do alcance da raiz, usa a solução IK.
  const dCheck = distancia(pRaiz.x, pRaiz.y, novoEfeito.x, novoEfeito.y);
  if (dCheck > alcanceMax + 0.5 || dCheck < alcanceMin - 0.5) {
    pose[chaveMeio].x = solucao.meio.x;
    pose[chaveMeio].y = solucao.meio.y;
    pose[efeito].x = solucao.efeito.x;
    pose[efeito].y = solucao.efeito.y;
  } else {
    pose[efeito].x = novoEfeito.x;
    pose[efeito].y = novoEfeito.y;
  }
}

export function aplicarArrasteArticulacao(pose, comprimentos, chave, alvoX, alvoY, modoIk) {
  if (modoIk && EFEITOS_IK.has(chave)) {
    arrastarEfeitoIk(pose, comprimentos, chave, alvoX, alvoY);
    return;
  }
  if (modoIk && CADEIAS_IK[chave]?.efeito) {
    arrastarMeioCadeia(pose, comprimentos, chave, alvoX, alvoY);
    return;
  }
  arrastarArticulacaoFk(pose, comprimentos, chave, alvoX, alvoY);
}
