/**
 * Dados dos props destrutíveis (sem Three.js): forma, massa, vida, material e comportamento.
 * O campo (`campo-destrutiveis.js`) lê só daqui; ajustar o jogo é mexer nesta tabela.
 */

/** Dano por nível de acerto (0 metralhadora, 1 tiro normal, 2 pesado/explosão direta). */
export const DANO_POR_NIVEL = [12, 35, 80];
/** Impulso de um projétil por nível (N·s), na direção do tiro. */
export const IMPULSO_POR_NIVEL = [3.5, 12, 34];
/** Quanto o `poder` (carga do canhão, reforço) amplia dano e impulso. */
const GANHO_PODER = 0.35;

export function danoDoAcerto(nivel, poder = 0) {
  return DANO_POR_NIVEL[nivel] * (1 + GANHO_PODER * poder);
}

export function impulsoDoAcerto(nivel, poder = 0) {
  return IMPULSO_POR_NIVEL[nivel] * (1 + GANHO_PODER * poder);
}

/** Explosão: dano no centro (cai linear até a borda do raio) e impulso radial com viés para cima. */
export const EXPLOSAO = {
  dano: 140,
  impulso: 260,
  /** Teto de velocidade que a explosão dá a um prop (m/s), para caixas leves não sumirem no céu. */
  velocidadeMaxima: 13,
  /** Fração do impulso que vai para cima (o chão rebate a onda). */
  vies: 0.55,
};

/** Tambor de 200 L (medidas de fora, em metros). */
export const TAMBOR = { raio: 0.29, altura: 0.88 };

/** Furo de bala para o vazamento: raio efetivo (m) e coeficiente de descarga do orifício. */
export const FURO_LIQUIDO = { raio: 0.014, descarga: 0.62 };

/** Massa específica dos líquidos (kg/m³) e aparência. */
export const LIQUIDOS = {
  oleo: { densidade: 870, cor: 0x0b0906, corJato: 0x1a140c, inflamavel: true },
  agua: { densidade: 1000, cor: 0x7fa9c4, corJato: 0xb9d6ea, inflamavel: false },
};

/**
 * @typedef {{
 *   forma: "caixa" | "tambor",
 *   corpo: "dinamico" | "fixo",
 *   lado?: number,
 *   densidade?: number,
 *   massa?: number,
 *   vida: number,
 *   atrito: number,
 *   restituicao: number,
 *   furo: "metal" | "madeira" | null,
 *   som: "madeira" | "metalCheio" | "metalOco" | "aco",
 *   faisca: number | null,
 *   quebra?: boolean,
 *   explosivo?: { pavio: number, pavioCurto: number, danoCurto: number, raio: number, forca: number, cor: number },
 *   liquido?: { tipo: keyof typeof LIQUIDOS, nivel: number },
 * }} TipoDestrutivel
 *   lado: aresta padrão das caixas (m); densidade: kg/m³ do volume da caixa (oca, de tábua ou chapa)
 *   massa: tambores (vazio); vida: Infinity = não quebra
 *   faisca: cor das faíscas do impacto (null = sem faísca)
 *   explosivo.pavio: segundos de chama até explodir; pavioCurto: depois de golpe forte ou explosão
 *   liquido.nivel: fração da altura cheia no começo
 */

/** @type {Record<string, TipoDestrutivel>} */
export const TIPOS_DESTRUTIVEL = {
  caixaMadeira: {
    forma: "caixa",
    corpo: "dinamico",
    lado: 1.2,
    densidade: 10.5,
    vida: 90,
    atrito: 0.75,
    restituicao: 0.05,
    furo: "madeira",
    som: "madeira",
    faisca: null,
    quebra: true,
  },
  caixaMetal: {
    forma: "caixa",
    corpo: "dinamico",
    lado: 1.2,
    densidade: 34,
    vida: Infinity,
    atrito: 0.5,
    restituicao: 0.08,
    furo: "metal",
    som: "metalCheio",
    faisca: 0xffc27a,
  },
  caixaAco: {
    forma: "caixa",
    corpo: "fixo",
    lado: 1.3,
    vida: Infinity,
    atrito: 0.6,
    restituicao: 0,
    furo: null,
    som: "aco",
    faisca: 0xffe2b0,
  },
  tamborMetal: {
    forma: "tambor",
    corpo: "dinamico",
    massa: 16,
    vida: Infinity,
    atrito: 0.55,
    restituicao: 0.15,
    furo: "metal",
    som: "metalOco",
    faisca: 0xffc27a,
  },
  tamborExplosivo: {
    forma: "tambor",
    corpo: "dinamico",
    massa: 34,
    vida: 30,
    atrito: 0.55,
    restituicao: 0.12,
    furo: "metal",
    som: "metalOco",
    faisca: 0xffb070,
    explosivo: { pavio: 2.5, pavioCurto: 0.15, danoCurto: 60, raio: 4.8, forca: 1.4, cor: 0xff7a2a },
  },
  tamborOleo: {
    forma: "tambor",
    corpo: "dinamico",
    massa: 16,
    vida: Infinity,
    atrito: 0.5,
    restituicao: 0.05,
    furo: "metal",
    som: "metalCheio",
    faisca: 0xffc27a,
    liquido: { tipo: "oleo", nivel: 0.72 },
  },
  tamborAgua: {
    forma: "tambor",
    corpo: "dinamico",
    massa: 16,
    vida: Infinity,
    atrito: 0.5,
    restituicao: 0.05,
    furo: "metal",
    som: "metalCheio",
    faisca: 0xffc27a,
    liquido: { tipo: "agua", nivel: 0.72 },
  },
};

/** Volume interno do tambor até a fração `nivel` da altura (m³). */
export function volumeTambor(nivel) {
  return Math.PI * TAMBOR.raio * TAMBOR.raio * TAMBOR.altura * nivel;
}
