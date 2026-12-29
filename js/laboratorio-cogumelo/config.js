/** Tunables do laboratório — valores em unidades de mundo (px CSS) / graus. */
export const CONFIG = {
  passoFixoSeg: 1 / 120,
  maxPassosPorFrame: 8,
  dtMaxSeg: 0.05,

  velocidadeMax: 440,
  aceleracao: 2800,
  friccao: 8,
  raioCogumelo: 28,
  hpMax: 10,
  /** Dano quando o coração vermelho encaixa no chapéu. */
  danoPorEncaixe: 1,
  /** 1 coração rosa a cada N vermelhos spawnados. */
  rosaACadaVermelhos: 10,
  /** Cura quando o coração rosa encaixa. */
  curaPorCoracaoRosa: 5,
  spMax: 10,
  /** SP ganho quando o coração rebate fora do cone. */
  spPorRebote: 1,

  rebound: false,
  restituicao: 0.55,
  trilhaEsporos: true,

  margemCaixa: 48,
  razaoCaixa: 1.15,
  larguraMaxCaixa: 520,
  alturaMaxCaixa: 440,
  espessuraBorda: 8,

  poolEsporos: 96,
  taxaEsporos: 48,
  vidaEsporoSeg: 0.55,

  coracoesAtivos: true,
  poolCoracoes: 32,
  coracaoIntervaloMin: 0.45,
  coracaoIntervaloMax: 1.05,
  coracaoVelocidadeMin: 220,
  coracaoVelocidadeMax: 440,
  /** Grande o bastante para o cogumelo entrar na fenda. */
  coracaoTamanhoMin: 68,
  coracaoTamanhoMax: 92,
  /** Corações colidem entre si (círculo aproximado). */
  coracaoColisaoEntreSi: true,
  /** Raio de colisão = tamanho * fator. */
  coracaoColisaoFatorRaio: 0.56,
  /** Rebote leve entre si — não deve ejetar/matar. */
  coracaoCoracaoRestituicao: 0.38,
  /** Massa ∝ tamanho^expoente (maior empurra menor). */
  coracaoColisaoMassaExpoente: 3,
  /** Limite de |vx| após choque entre corações. */
  coracaoColisaoVxMax: 180,
  /** Passes de resolução por passo (estabilidade). */
  coracaoColisaoIteracoes: 3,

  /**
   * Meia-abertura do cone de encaixe (graus a partir do topo).
   * 0 = só perfeito no eixo; molhado amplia.
   */
  encaixeLenienciaGraus: 16,
  /** Extra de graus com chapéu 100% molhado. */
  lenienciaBonusMaxMolhadoGraus: 20,
  /** Janela vertical de contato (px). */
  encaixeJanelaY: 84,
  /** Só busca horizontal perto do cogumelo (não do topo da caixa). */
  ajusteHorizontalAccel: 840,
  ajusteHorizontalVxMax: 140,
  ajusteHorizontalFriccao: 4.2,
  /** Distância vertical acima do chapéu em que o seek liga. */
  ajusteHorizontalAlcanceY: 116,
  /** Distância horizontal máxima do seek. */
  ajusteHorizontalAlcanceX: 96,
  encaixeVelPenetracao: 1.55,
  /** Fração do tamanho: quanto o coração desce sobre o cogumelo. */
  encaixeProfundidade: 0.1,

  /** Rebote estilo ingrediente que errou o pão. */
  reboteImpulsoLateral: 280,
  reboteImpulsoVertical: 110,
  reboteSpin: 5.5,
  reboteIgnoraSeg: 0.28,
  /** Queda extra após rebote (px/s²). */
  reboteGravidade: 440,

  /** Raspão molha o chapéu e amplia o cone (graus). */
  molhadoPorRaspão: 0.28,
  molhadoMax: 1,
  molhadoDecayPorSeg: 0.07,
  cooldownMolharSeg: 0.12,

  colisaoPixel: true,
  limiarAlfaColisao: 16,
  invencivelAposHitSeg: 0.2,
  particulasPorHit: 12,

  debugHitboxes: true,

  hudIntervaloMs: 120,
};

/**
 * @param {typeof CONFIG} alvo
 * @param {Partial<typeof CONFIG>} parcial
 */
export function aplicarConfig(alvo, parcial) {
  Object.assign(alvo, parcial);
}
