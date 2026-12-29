export const COLUNAS_PADRAO = 12;
export const LINHAS_PADRAO = 10;
export const INTERVALO_SNAPSHOT = 8;
export const LERP_MOVIMENTO = 0.28;
export const MARGEM_PAN_BORDA = 48;
/**
 * Mínimo de tiles decorativos além do mapa andável (hinterland / zoom out).
 * Alinhado à floresta externa da aldeia goblin (estágio 6).
 */
export const MARGEM_MAPA_VISUAL_MIN = 12;
export const VELOCIDADE_PAN = 0.18;
/** Pan teclado (tiles/s) na batalha — WASD / setas. */
export const VELOCIDADE_PAN_TECLADO = 7.5;
/** Locomoção do herói na exploração (tiles/s) — WASD relativo à câmera. */
export const VELOCIDADE_WASD_EXPLORACAO = 3.6;
/** Suavização do foco da câmera atrás do herói (s). */
export const LAG_SEGUIR_JOGADOR_S = 0.12;
/** Órbita com botão do meio (rad / px). */
export const ORBITA_YAW_POR_PX = 0.0055;
export const ORBITA_PITCH_POR_PX = 0.0042;
/** Limites de pitch na exploração (graus) — terceira pessoa, sem top-down. */
export const PITCH_ORBITA_MIN_GRAUS = 8;
export const PITCH_ORBITA_MAX_GRAUS = 38;
/** Pitch default over-shoulder (quase nas costas, leve inclinada). */
export const PITCH_EXPLORACAO_GRAUS = 14;
export const CELULAS_POR_TELA = 11;
export const RAIO_UNIDADE = 0.36;
export const ZOOM_MIN = 0.55;
export const ZOOM_MAX = 2.6;
/**
 * Zoom exploração (dist ≈ 18/zoom):
 * min alto = não afasta muito; max = costas / cintura pra cima (RE4).
 */
export const ZOOM_MIN_EXPLORACAO = 3.2;
export const ZOOM_MAX_EXPLORACAO = 6.8;
/** Zoom ao entrar na aventura (atrás do herói, enquadra torso). */
export const ZOOM_INICIAL_EXPLORACAO = 5.4;
/** Altura do look-at na aventura (cintura/peito do billboard ~0.7). */
export const ALVO_Y_AVENTURA = 0.48;
/** Escala das peças na exploração (1 = batalha). */
export const ESCALA_UNIDADE_EXPLORACAO = 0.72;
export const ZOOM_FATOR_RODA = 1.12;
export const CHANCE_CRITICO_BASE = 5;
export const MULTIPLICADOR_CRITICO = 1.5;
export const DANO_MINIMO = 1;

/**
 * XP base por “faixa” de nível.
 * Precisa de XP_POR_NIVEL * nivelAtual para subir (1 slime = 100 XP).
 * 1→2: 1 slime, 2→3: 2, 3→4: 3…
 */
export const XP_POR_NIVEL = 100;

/**
 * Aura do Isekai Yuusha (j1): não-hostis a até N tiles recebem esta
 * fração do XP dele. Lore: sem marca da Rainha Demônio, só sobe de nível
 * perto de um Yuusha (ou ser superior); senão, só equipamento.
 */
export const RAIO_AURA_XP_PROTAGONISTA = 3;
export const FRACAO_AURA_XP_PROTAGONISTA = 0.25;

/** Captura desbloqueia no Nv.3 com 2 slots de criatura. */
export const NIVEL_DESBLOQUEIO_CAPTURA = 3;
export const SLOTS_CRIATURA_BASE = 2;

/** Slime Girl invoca +1 slime a cada N turnos desde o início (inimiga ou capturada). */
export const TURNOS_ENTRE_SPAWN_SLIME_GIRL = 3;
/** Máximo de slimes vivos invocados por cada slime girl. */
export const MAX_SLIMES_POR_SLIME_GIRL = 2;

/** Inventário por unidade (armas + consumíveis). */
export const SLOTS_ITEM_MAX = 4;

/** Tempos de apresentação (ms) */
export const MS_POR_CELULA = 115;
/** Andar livre na exploração — mais lento que o passo de combate. */
export const MS_POR_CELULA_EXPLORACAO = 210;
/** Espaçamento contínuo (em tiles) entre membros da fila na exploração. */
export const ESPACAMENTO_FILA_EXPLORACAO = 0.62;
export const MS_ATAQUE_AVANCO = 160;
export const MS_ATAQUE_RETORNO = 140;
/** Golpe de apoio (aliado ortogonal): mais curto, em sequência. */
export const MS_ATAQUE_APOIO_AVANCO = 110;
export const MS_ATAQUE_APOIO_RETORNO = 95;
export const MS_FLASH_HIT = 220;
export const MS_NUMERO_DANO = 720;
export const MS_MORTE = 420;
export const MS_XP = 640;
export const MS_NIVEL = 1100;
export const MS_CAPTURA = 720;
export const MS_FASE_BANNER = 1520;
export const MS_ESPERAR_PULSO = 220;
export const MS_PAUSA_ENTRE_ACOES = 90;
/** Câmera cinemática em diálogos / cutscenes */
export const MS_CAMERA_CENA_MIN = 480;
export const MS_CAMERA_CENA_MAX = 980;
export const MS_CAMERA_CENA_POR_TILE = 160;
/** Foco ao selecionar peça do jogador */
export const MS_CAMERA_SELECAO_MIN = 340;
export const MS_CAMERA_SELECAO_MAX = 560;
export const MS_CAMERA_SELECAO_POR_TILE = 95;
/** Foco no movimento inimigo (mais rápido que seleção) */
export const MS_CAMERA_INIMIGO_MIN = 200;
export const MS_CAMERA_INIMIGO_MAX = 360;
export const MS_CAMERA_INIMIGO_POR_TILE = 70;
/** Recentrar após mover / cancelar movimento do jogador */
export const MS_CAMERA_POS_MOV_MIN = 140;
export const MS_CAMERA_POS_MOV_MAX = 260;
export const MS_CAMERA_POS_MOV_POR_TILE = 50;
/** Beat só na 1ª revelação do tooltip cinemático */
export const MS_TOOLTIP_CENA_BEAT = 280;
/** Fração vertical da tela onde a unidade fica durante diálogo (0=topo, 1=base) */
export const FRACAO_Y_FOCO_DIALOGO = 0.36;
/** Entrada de unidade (fade + passo de tile adjacente) */
export const MS_ENTRADA_UNIDADE = 640;
/** Zoom cinemático (ex.: emboscada) */
export const MS_ZOOM_CENA = 720;
export const ZOOM_CENA_EMBOSCADA = 2;
/** Zoom ao focar o falante no diálogo (200%). */
export const ZOOM_CENA_DIALOGO = 2;

/** Cena de abertura — portal spit (estágio 1) */
export const MS_PORTAL_CAMERA = 720;
export const MS_PORTAL_NASCER = 900;
export const MS_PORTAL_ABERTO = 380;
export const MS_PORTAL_CUSPIR = 780;
export const MS_PORTAL_IMPACTO = 420;
export const MS_PORTAL_COLAPSAR = 700;
export const MS_PORTAL_JOELHOS = 520;
export const MS_PORTAL_ERGUER = 480;
export const ZOOM_CENA_PORTAL = 1.85;
/** Voltas completas durante o spit (herói / espada). */
export const PORTAL_GIROS_HEROI = 2.35;
export const PORTAL_GIROS_ESPADA = 3.6;
export const PORTAL_TILE = Object.freeze({ x: 3, y: 5 });
export const PORTAL_POUSO = Object.freeze({ x: 1, y: 5 });
export const PORTAL_ESPADA = Object.freeze({ x: 4, y: 5 });
