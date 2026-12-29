/**
 * Encaixe estilo pão de hambúrguer:
 * - Leniência em graus (cone a partir do topo do cogumelo)
 * - Dentro do cone → penetra e some
 * - Fora do cone no impacto → rebate e cai pro lado
 * - Depois de entrar na arena: só ajuste horizontal rumo ao pão
 */

/** @typedef {'caindo' | 'penetrando' | 'rebatido'} FaseEncaixe */

/**
 * Ângulo do coração em relação ao eixo vertical do cogumelo (graus).
 * 0 = exatamente acima. Canvas: Y cresce pra baixo.
 * @param {{ x: number, y: number }} coracao
 * @param {{ x: number, y: number, bob?: number }} cogumelo
 */
export function obterAnguloEncaixeGraus(coracao, cogumelo) {
  const cy = cogumelo.y + (cogumelo.bob ?? 0) * 0.35;
  const dx = coracao.x - cogumelo.x;
  const dy = coracao.y - cy;
  // Vetor do cogumelo → coração; 0° = para cima (−Y)
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

/**
 * @param {object} coracao
 * @param {object} cogumelo
 * @param {{
 *   lenienciaGraus: number,
 *   janelaY: number,
 * }} cfg
 */
export function podeIniciarEncaixe(coracao, cogumelo, cfg) {
  if (!coracao.ativa) return false;
  if (coracao.faseEncaixe && coracao.faseEncaixe !== "caindo") return false;
  if ((coracao.reboteIgnoradoSeg ?? 0) > 0) return false;

  const cy = cogumelo.y + (cogumelo.bob ?? 0) * 0.35;
  const dy = coracao.y - cy;
  // Precisa estar acima / chegando pelo topo
  if (dy < -cfg.janelaY || dy > cfg.janelaY * 0.25) return false;
  if (coracao.vy < -20) return false;

  const ang = Math.abs(obterAnguloEncaixeGraus(coracao, cogumelo));
  if (ang > cfg.lenienciaGraus) return false;

  return true;
}

/**
 * Ajuste só no eixo X quando já está perto do chapéu — sem magnetismo de longe.
 * @param {object} coracao
 * @param {object} cogumelo
 * @param {number} dt
 * @param {{
 *   accel: number,
 *   vxMax: number,
 *   friccao: number,
 *   alcanceY?: number,
 *   alcanceX?: number,
 * }} cfg
 */
export function aplicarAjusteHorizontal(coracao, cogumelo, dt, cfg) {
  if (!coracao.ativa) return;
  if (coracao.faseEncaixe !== "caindo") return;
  if ((coracao.reboteIgnoradoSeg ?? 0) > 0) return;

  const cy = cogumelo.y + (cogumelo.bob ?? 0) * 0.35;
  const acima = cy - coracao.y;
  const alcanceY = cfg.alcanceY ?? 58;
  const alcanceX = cfg.alcanceX ?? 48;
  // Só acima e perto do chapéu
  if (acima < -4 || acima > alcanceY) return;

  const dx = cogumelo.x - coracao.x;
  if (Math.abs(dx) > alcanceX) return;

  if (Math.abs(dx) < 0.4) {
    coracao.vx *= Math.exp(-(cfg.friccao + 4) * dt);
    return;
  }

  const ax = Math.sign(dx) * Math.min(Math.abs(dx) * 5.2, cfg.accel);
  coracao.vx += ax * dt;
  coracao.vx *= Math.exp(-cfg.friccao * dt);
  if (Math.abs(coracao.vx) > cfg.vxMax) {
    coracao.vx = Math.sign(coracao.vx) * cfg.vxMax;
  }
}

/**
 * @param {object} coracao
 * @param {object} cogumelo
 */
export function iniciarEncaixe(coracao, cogumelo) {
  coracao.faseEncaixe = "penetrando";
  coracao.progressoEncaixe = 0;
  coracao.vx = 0;
  coracao.vy = 0;
  coracao.spin = 0;
  coracao.bobAmp = 0;
  coracao.xTravado = coracao.x;
  coracao.yInicioEncaixe = coracao.y;
  coracao.offsetX = coracao.x - cogumelo.x;
  coracao.offsetY =
    coracao.y - (cogumelo.y + (cogumelo.bob ?? 0) * 0.35);
  coracao.rotacao = Math.PI;
}

/**
 * Impacto fora do cone: rebate lateralmente e continua caindo.
 * @param {object} coracao
 * @param {object} cogumelo
 * @param {{
 *   impulsoLateral: number,
 *   impulsoVertical: number,
 *   spin: number,
 *   ignoraSeg: number,
 * }} cfg
 */
export function rebaterProLado(coracao, cogumelo, cfg) {
  const dx = coracao.x - cogumelo.x;
  const lado = dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx);
  const extras = 0.75 + Math.random() * 0.55;

  coracao.faseEncaixe = "rebatido";
  coracao.vx = lado * cfg.impulsoLateral * extras;
  coracao.vy = Math.max(coracao.vy * 0.35, cfg.impulsoVertical);
  coracao.spin = lado * cfg.spin * (0.8 + Math.random() * 0.5);
  coracao.bobAmp = 0;
  coracao.reboteIgnoradoSeg = cfg.ignoraSeg;
  coracao.squashEncaixe = 1.12;
}

/**
 * @param {object} coracao
 * @param {object} cogumelo
 * @param {number} dt
 * @param {{
 *   velocidadePenetracao: number,
 *   profundidade: number,
 * }} cfg
 * @returns {'continuar' | 'concluiu'}
 */
export function atualizarEncaixe(coracao, cogumelo, dt, cfg) {
  if (!coracao.ativa) return "continuar";
  const fase = coracao.faseEncaixe;
  if (!fase || fase === "caindo" || fase === "rebatido") return "continuar";

  const cy = cogumelo.y + (cogumelo.bob ?? 0) * 0.35;
  coracao.rotacao = Math.PI;

  if (fase === "penetrando") {
    // X da queda permanece; Y só aprofunda no chapéu
    const yInicio = coracao.yInicioEncaixe ?? coracao.y;
    const yFim = cy + coracao.tamanho * cfg.profundidade - cogumelo.raio * 0.1;

    coracao.progressoEncaixe = Math.min(
      1,
      coracao.progressoEncaixe + cfg.velocidadePenetracao * dt,
    );
    const t = suavizar(coracao.progressoEncaixe);
    coracao.x = coracao.xTravado ?? coracao.x;
    coracao.y = yInicio + (yFim - yInicio) * t;
    coracao.yBase = coracao.y;
    coracao.squashEncaixe = 1 + Math.sin(t * Math.PI) * 0.08;

    if (coracao.progressoEncaixe >= 1) {
      // Encaixe conta e some — não acumula no cogumelo
      coracao.ativa = false;
      coracao.faseEncaixe = "caindo";
      coracao.squashEncaixe = 1;
      return "concluiu";
    }
  }

  return "continuar";
}

/** @param {number} t */
function suavizar(t) {
  return t * t * (3 - 2 * t);
}
