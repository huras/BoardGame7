/**
 * Perfis de pulo por corpo: só dados. A máquina (`maquina-pulo.js`) interpreta.
 *
 * @typedef {{ aceleracao: number, frenagem: number, arrasto: number }} ControleAr
 *   taxas (1/s) da velocidade horizontal no ar: indo para mais rápido que a atual, freando/virando
 *   e sem comando (arrasto baixo = conserva o embalo)
 *
 * @typedef {{
 *   gravidade: number,
 *   gravidadeSoltou: number,
 *   gravidadeQueda: number,
 *   gravidadeQuedaSolta?: number,
 *   quedaMaxima: number,
 *   alturaPulo: number,
 *   coyote: number,
 *   bufferPulo: number,
 *   ar: ControleAr,
 *   apice: { faixaVy: number, fator: number } | null,
 *   foguete: { duracao: number, fracaoInicial: number } | null,
 *   flutuar: {
 *     combustivel: number,
 *     vyInicio: number,
 *     vyAlvo: number,
 *     resposta: number,
 *     balanco: { amplitude: number, frequencia: number },
 *     ar: ControleAr,
 *   } | null,
 * }} PerfilPulo
 *   gravidade (m/s²) · gravidadeSoltou/gravidadeQueda: multiplicadores ao soltar na subida e na queda
 *   alturaPulo: altura do ápice segurando o botão (m) · coyote/bufferPulo (s)
 *   gravidadeQuedaSolta: multiplicador da queda quando o botão foi solto durante o pulo
 *   apice: perto do topo (|vy| < faixaVy) e segurando, a gravidade cai para `fator` (pairar no ápice)
 *   foguete: a decolagem sai com `fracaoInicial` da velocidade e o resto vem de empuxo por `duracao` s
 *     (soltar o botão antes corta o empuxo: pulo curto)
 *   flutuar: combustível (s) de flutuação; começa com vy ≤ vyInicio, converge para vyAlvo
 *     com a taxa `resposta` e balança em torno dele
 */

/** @type {PerfilPulo} O pulo de sempre dos corpos do jogo. */
export const PULO_PADRAO = Object.freeze({
  gravidade: 25,
  gravidadeSoltou: 2.2,
  gravidadeQueda: 1.05,
  quedaMaxima: 18,
  alturaPulo: 1.2,
  coyote: 0.12,
  bufferPulo: 0.15,
  ar: Object.freeze({ aceleracao: 2.2, frenagem: 2.2, arrasto: 2.2 }),
  apice: null,
  foguete: null,
  flutuar: null,
});

/**
 * Pulo de plataforma da princesa: mais alto que o padrão, com controle firme no ar e um
 * instante de pausa no ápice para acertar o pouso nos telhados.
 * @type {PerfilPulo}
 */
export const PULO_PRINCESA = Object.freeze({
  gravidade: 26,
  gravidadeSoltou: 4,
  gravidadeQueda: 0.9,
  gravidadeQuedaSolta: 2.6,
  quedaMaxima: 20,
  alturaPulo: 1.8,
  coyote: 0.14,
  bufferPulo: 0.16,
  ar: Object.freeze({ aceleracao: 3, frenagem: 8, arrasto: 0.6 }),
  apice: Object.freeze({ faixaVy: 3, fator: 0.45 }),
  foguete: null,
  flutuar: null,
});

/** Movimento do corpo dentro de um mapa: o pulo do mapa só substitui o pulo padrão. */
export function movimentoNoMapa(movimento, puloMapa) {
  if (!puloMapa || (movimento?.pulo && movimento.pulo !== PULO_PADRAO)) return movimento;
  return { ...movimento, pulo: puloMapa };
}

/**
 * Pulo-foguete: decolagem com empuxo das botas, bem mais alto, controle no ar de plataforma
 * (vira rápido, conserva o embalo sem comando), pairar no ápice e flutuação com combustível.
 * @type {PerfilPulo}
 */
export const PULO_FOGUETE = Object.freeze({
  gravidade: 32,
  gravidadeSoltou: 2.6,
  gravidadeQueda: 1.05,
  quedaMaxima: 20,
  alturaPulo: 2.6,
  coyote: 0.12,
  bufferPulo: 0.15,
  ar: Object.freeze({ aceleracao: 7.5, frenagem: 9, arrasto: 0.35 }),
  apice: Object.freeze({ faixaVy: 2.2, fator: 0.5 }),
  foguete: Object.freeze({ duracao: 0.16, fracaoInicial: 0.55 }),
  flutuar: Object.freeze({
    combustivel: 1.5,
    vyInicio: 0.6,
    vyAlvo: 0,
    resposta: 12,
    balanco: Object.freeze({ amplitude: 0.28, frequencia: 2.1 }),
    ar: Object.freeze({ aceleracao: 5.5, frenagem: 6.5, arrasto: 0.6 }),
  }),
});
