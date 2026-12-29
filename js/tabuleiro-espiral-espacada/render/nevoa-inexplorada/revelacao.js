/**
 * Parâmetros da dissolve mágica (névoa → textura descoberta).
 * Valores pensados para ~1.2s de queima irregular com borda emissiva.
 */

/** Duração base sugerida (ms) — espelhada em parametros.nevoaRevelacaoMs. */
export const REVELACAO_MS_ALVO = 1280;

/** Largura da frente de queima no espaço da máscara de ruído (0–1). */
export const LARGURA_BORDA_QUEIMA = 0.14;

/** Intensidade do brilho na frente (ember + arcano). */
export const INTENSIDADE_BORDA_MAGICA = 1.55;

/** Quanto a textura descoberta “acende” logo após a frente passar. */
export const POS_QUEIMA_CLARAO = 0.22;

/**
 * Ganho na textura sob a queima — aproxima MeshStandard iluminado
 * (hemisfério + chave do tabuleiro). A textura SRGB já chega linear no sample.
 */
export const GANHO_MAPA_DESCOBERTO = 1.38;
