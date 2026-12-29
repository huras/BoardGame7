/** Proporção 768×1152 (2∶3) — arte savannah / búfalo. */
export const CARTA_LARGURA_PX = 768;
export const CARTA_ALTURA_PX = 1152;
export const CARTA_PROPORCAO = CARTA_ALTURA_PX / CARTA_LARGURA_PX;

/** Unidades de cena (largura da face ≈ 1). */
export const CARTA_LARGURA = 1;
export const CARTA_ALTURA = CARTA_PROPORCAO;
export const CARTA_ESPESSURA = 0.018;

export const FUNDO_BARALHO_SAVANNAH =
  "assets/fire-emblem/cat-womans/savannah/savannah-adventure-card-background.jpg";

export const DURACAO_COMPRA_MS = 1100;
export const DURACAO_APRESENTACAO_MS = 500;
/** Antes do clique: câmera enquadra o centro do baralho. */
export const DURACAO_FOCO_BARALHO_MS = 520;
/** Após a compra: settle final no centro da carta. */
export const DURACAO_FOCO_CARTA_MS = 420;

/** Cinemática de derrota: carta flutua → investe → impacto → pouso. */
export const DURACAO_GOLPE_SUBIDA_MS = 480;
export const DURACAO_GOLPE_INVESTIDA_MS = 380;
export const DURACAO_GOLPE_IMPACTO_MS = 420;
export const DURACAO_GOLPE_POUSO_MS = 560;
export const DURACAO_HP_GOLPE_MS = 700;

/** Cinemática de vitória: carta surge → peão arma → investe → hit-stop → carta é arremessada. */
export const DURACAO_VITORIA_SURGIR_MS = 380;
export const DURACAO_VITORIA_ANTECIPACAO_MS = 240;
export const DURACAO_VITORIA_INVESTIDA_MS = 150;
export const DURACAO_VITORIA_PAUSA_MS = 85;
export const DURACAO_VITORIA_ARREMESSO_MS = 640;
export const DURACAO_VITORIA_RETORNO_MS = 360;

/** userData.id das malhas clicáveis do baralho no tabuleiro. */
export const ID_CLIQUE_BARALHO = "encontro-baralho";
export const ID_CLIQUE_CARTA = "encontro-carta";
