import { distancia, grausParaRadianos } from "./utilitarios.js";

const COMPRIMENTO_MIN_FRAC = 0.22;
const GORDURA_MAX = 2.6;

/**
 * Contato / compressão pênis ↔ buceta.
 *
 * - Círculo da buceta (raioBuceta): colisão / engate / snap lateral.
 * - Pivô de profundidade: só limita quão fundo a ponta pode ir (sem colisão).
 *
 * Penetrado: ponta no máximo no pivô de profundidade; empurrar mais comprime.
 */
export function calcularContatoEstocada({
  baseX,
  baseY,
  alvoX,
  alvoY,
  comprimentoNatural,
  larguraNatural,
  raioBuceta,
  rotacaoGraus = 0,
  alinhado = false,
  penetrado = false,
  profundidadeX = null,
  profundidadeY = null,
}) {
  const L = Math.max(8, comprimentoNatural);
  const W = Math.max(4, larguraNatural);
  const R = Math.max(4, raioBuceta);
  const Lmin = Math.max(10, L * COMPRIMENTO_MIN_FRAC);

  const ang = grausParaRadianos(rotacaoGraus);
  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang);

  const fx = alvoX - baseX;
  const fy = alvoY - baseY;
  const D = Math.hypot(fx, fy);
  const distAteBuceta = fx * dirX + fy * dirY;
  const distPerp = Math.sqrt(
    Math.max(0, D * D - distAteBuceta * distAteBuceta)
  );

  const temProfundidade =
    Number.isFinite(profundidadeX) && Number.isFinite(profundidadeY);
  const distAteProfundidade = temProfundidade
    ? (profundidadeX - baseX) * dirX + (profundidadeY - baseY) * dirY
    : distAteBuceta;

  const pontaNatX = baseX + dirX * L;
  const pontaNatY = baseY + dirY * L;
  const distPontaNaturalAoCentro = distancia(
    pontaNatX,
    pontaNatY,
    alvoX,
    alvoY
  );

  const emRangeParaEntrar =
    D > 0.5 &&
    distAteBuceta > 0 &&
    (distPontaNaturalAoCentro <= R + 0.5 ||
      (distAteBuceta <= L && distAteBuceta * distAteBuceta + R * R >= D * D));

  const ultrapassaBuceta = L > distAteBuceta + 0.5 && distAteBuceta > 0;

  const podeEngatar =
    Boolean(alinhado) &&
    emRangeParaEntrar &&
    distAteBuceta > 0 &&
    distAteBuceta <= L + R * 0.35;

  const foraLateral = distPerp > R + 1.5;
  const puxouFora = distAteBuceta > L + R * 0.9 || distAteBuceta <= 0;
  const esmagouDemais = distAteBuceta < Lmin * 0.75;
  const deveSnap =
    Boolean(penetrado) &&
    (!alinhado || foraLateral || puxouFora || esmagouDemais);

  let comprimentoContato = L;
  let aoAlcance = false;
  let zonaLivre = false;

  if (penetrado && !deveSnap) {
    // Ponta no máximo no pivô de profundidade (não no círculo da buceta).
    const comprimentoMax = Math.max(1, distAteProfundidade);
    if (L <= comprimentoMax + 0.5) {
      comprimentoContato = L;
      zonaLivre = true;
      aoAlcance = false;
    } else {
      comprimentoContato = Math.min(L, comprimentoMax);
      aoAlcance = comprimentoContato < L - 0.5;
    }
  } else if (!penetrado) {
    const podeComprimir =
      Boolean(alinhado) && emRangeParaEntrar && ultrapassaBuceta;
    if (podeComprimir) {
      // Abordagem: colide com o círculo da cintura (não com o pivô).
      comprimentoContato = Math.max(
        1,
        Math.min(L, Math.max(0, distAteBuceta))
      );
      aoAlcance = comprimentoContato < L - 0.5;
    }
  }

  const comprimento = Math.min(L, comprimentoContato);
  const gordura = aoAlcance
    ? Math.min(GORDURA_MAX, L / Math.max(comprimento, Lmin))
    : 1;
  const largura = W * gordura;

  return {
    comprimento,
    largura,
    comprimentoContato,
    comprimentoNatural: L,
    espacoPump: 0,
    pumpAtual: 0,
    aoAlcance,
    comprimido: aoAlcance && comprimento < L - 0.5,
    zonaLivre,
    penetrado: Boolean(penetrado) && !deveSnap,
    podeEngatar,
    deveSnap,
    emRangeParaEntrar,
    pontaNaturalForaDaBuceta: distPontaNaturalAoCentro > R + 0.5,
    limiarCompressao: Math.max(1, distAteProfundidade),
    dirX,
    dirY,
    pontaX: baseX + dirX * comprimento,
    pontaY: baseY + dirY * comprimento,
    bordaX: baseX + dirX * Math.min(L, Math.max(0, distAteBuceta)),
    bordaY: baseY + dirY * Math.min(L, Math.max(0, distAteBuceta)),
    profundidadeX: temProfundidade ? profundidadeX : null,
    profundidadeY: temProfundidade ? profundidadeY : null,
    raioBuceta: R,
    distAteBuceta,
    distAteProfundidade,
    distPerp,
  };
}
