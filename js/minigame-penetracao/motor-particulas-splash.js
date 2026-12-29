import { grausParaRadianos } from "./utilitarios.js";

const MAX_PARTICULAS = 140;
/** Profundidade mínima (0–1) pra começar a emitir splash / layer “molhada”. */
export const LIMIAR_PROFUNDIDADE_PARTICULAS = 0.18;
const LIMIAR_PICO = LIMIAR_PROFUNDIDADE_PARTICULAS;
const HISTERESE_RECUO = 0.035;

/**
 * Splash / fluido saindo da buceta, atrás da layer da mulher.
 * Intensidade baseada no pico de profundidade de cada estocada.
 */
export function criarSistemaSplashBuceta() {
  /** @type {Array<{
   *   x: number, y: number, vx: number, vy: number,
   *   vida: number, idade: number, raio: number,
   *   rot: number, vRot: number, alfa: number, tom: number
   * }>} */
  const particulas = [];

  const estado = {
    profundidadeAnterior: 0,
    picoEstocada: 0,
    acumuladorGoteira: 0,
  };

  function limpar() {
    particulas.length = 0;
    estado.profundidadeAnterior = 0;
    estado.picoEstocada = 0;
    estado.acumuladorGoteira = 0;
  }

  function empurrarParticula(p) {
    if (particulas.length >= MAX_PARTICULAS) {
      particulas.shift();
    }
    particulas.push(p);
  }

  /**
   * @param {object} opts
   * @param {number} opts.cx
   * @param {number} opts.cy
   * @param {number} opts.entradaGraus direção pra dentro
   * @param {number} opts.forca 0–1+
   * @param {number} [opts.raioBuceta]
   * @param {number} [opts.quantidade]
   */
  function emitirRajada({
    cx,
    cy,
    entradaGraus,
    forca,
    raioBuceta = 40,
    quantidade = null,
  }) {
    const f = Math.min(1.6, Math.max(0, forca));
    if (f < 0.04) return;

    const n =
      quantidade != null
        ? quantidade
        : Math.round(4 + f * f * 22 + Math.random() * 4);
    const angFora = grausParaRadianos(entradaGraus + 180);
    const spread = 0.55 + f * 0.85;
    const R = Math.max(8, raioBuceta);

    for (let i = 0; i < n; i += 1) {
      const t = (Math.random() - 0.5) * spread;
      const ang = angFora + t;
      const impuls = (90 + f * 420) * (0.45 + Math.random() * 0.7);
      const lateral = (Math.random() - 0.5) * (40 + f * 90);
      const ox = Math.cos(angFora + Math.PI * 0.5) * lateral * 0.15;
      const oy = Math.sin(angFora + Math.PI * 0.5) * lateral * 0.15;

      empurrarParticula({
        x: cx + Math.cos(ang) * R * 0.15 + ox,
        y: cy + Math.sin(ang) * R * 0.15 + oy,
        vx: Math.cos(ang) * impuls + lateral * 0.35,
        vy: Math.sin(ang) * impuls - 20 * f + Math.random() * 40,
        vida: 0.35 + Math.random() * (0.35 + f * 0.45),
        idade: 0,
        raio: 1.6 + Math.random() * (2.2 + f * 3.5),
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
        alfa: 0.35 + Math.random() * 0.45,
        tom: Math.random(),
      });
    }
  }

  /**
   * @param {number} dt
   * @param {{
   *   penetrado: boolean,
   *   profundidadeNorm: number,
   *   cx: number,
   *   cy: number,
   *   entradaGraus: number,
   *   raioBuceta?: number,
   *   ativo?: boolean,
   * }} ctxSplash
   */
  function atualizar(dt, ctxSplash) {
    const dtClamped = Math.min(0.05, Math.max(0, dt || 0));
    const ativo = ctxSplash?.ativo !== false;
    const penetrado = Boolean(ctxSplash?.penetrado) && ativo;
    const profundidade = penetrado
      ? Math.min(1.15, Math.max(0, Number(ctxSplash.profundidadeNorm) || 0))
      : 0;

    if (profundidade > estado.picoEstocada) {
      estado.picoEstocada = profundidade;
    }

    const recuando =
      penetrado &&
      profundidade < estado.profundidadeAnterior - HISTERESE_RECUO;

    if (recuando && estado.picoEstocada >= LIMIAR_PICO) {
      const forca = estado.picoEstocada * estado.picoEstocada;
      emitirRajada({
        cx: ctxSplash.cx,
        cy: ctxSplash.cy,
        entradaGraus: ctxSplash.entradaGraus,
        forca,
        raioBuceta: ctxSplash.raioBuceta,
      });
      // Consome parte do pico pra não spammar a cada frame do recuo.
      estado.picoEstocada *= 0.35;
    }

    if (!penetrado && estado.picoEstocada >= LIMIAR_PICO * 1.2) {
      // Saída completa: splash final proporcional ao pico da sessão.
      emitirRajada({
        cx: ctxSplash.cx,
        cy: ctxSplash.cy,
        entradaGraus: ctxSplash.entradaGraus ?? -90,
        forca: estado.picoEstocada,
        raioBuceta: ctxSplash.raioBuceta,
        quantidade: Math.round(8 + estado.picoEstocada * 28),
      });
      estado.picoEstocada = 0;
    }

    if (penetrado && profundidade > 0.45) {
      estado.acumuladorGoteira +=
        dtClamped * (0.8 + profundidade * profundidade * 14);
      while (estado.acumuladorGoteira >= 1) {
        estado.acumuladorGoteira -= 1;
        emitirRajada({
          cx: ctxSplash.cx,
          cy: ctxSplash.cy,
          entradaGraus: ctxSplash.entradaGraus,
          forca: profundidade * 0.35,
          raioBuceta: ctxSplash.raioBuceta,
          quantidade: 1 + Math.floor(profundidade * 2),
        });
      }
    } else {
      estado.acumuladorGoteira = Math.max(
        0,
        estado.acumuladorGoteira - dtClamped * 2
      );
    }

    if (!penetrado) {
      estado.picoEstocada = Math.max(0, estado.picoEstocada - dtClamped * 0.8);
    }

    estado.profundidadeAnterior = profundidade;

    const gravidade = 980;
    for (let i = particulas.length - 1; i >= 0; i -= 1) {
      const p = particulas[i];
      p.idade += dtClamped;
      if (p.idade >= p.vida) {
        particulas.splice(i, 1);
        continue;
      }
      p.vy += gravidade * dtClamped * 0.55;
      p.vx *= 1 - 1.6 * dtClamped;
      p.vy *= 1 - 0.35 * dtClamped;
      p.x += p.vx * dtClamped;
      p.y += p.vy * dtClamped;
      p.rot += p.vRot * dtClamped;
      p.raio *= 1 - 0.15 * dtClamped;
    }
  }

  /** Desenha no espaço de design (câmera já aplicada no ctx). */
  function desenhar(ctx) {
    if (particulas.length === 0) return;
    for (const p of particulas) {
      const t = p.idade / Math.max(1e-4, p.vida);
      const fade = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      const a = Math.max(0, p.alfa * fade);
      if (a < 0.02) continue;

      const r = Math.max(0.7, p.raio * (1 - t * 0.2));
      const rosa = 220 + Math.floor(p.tom * 30);
      const g = 185 + Math.floor(p.tom * 35);
      const b = 200 + Math.floor((1 - p.tom) * 25);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = `rgb(${rosa},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.4, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = "rgb(255,248,252)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.15, r * 0.45, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return {
    limpar,
    atualizar,
    desenhar,
    emitirRajada,
    get quantidade() {
      return particulas.length;
    },
  };
}

/**
 * Profundidade normalizada 0–1: quanto a ponta passou da buceta
 * em direção ao pivô de profundidade.
 */
export function medirProfundidadeNormContato(contato) {
  if (!contato?.penetrado) return 0;
  const distBuceta = Number(contato.distAteBuceta);
  const distProf = Number(contato.distAteProfundidade);
  const comprimento = Number(contato.comprimento);
  if (
    !Number.isFinite(distBuceta) ||
    !Number.isFinite(comprimento) ||
    comprimento <= distBuceta
  ) {
    return 0;
  }
  const dentro = comprimento - distBuceta;
  const maxDentro = Math.max(
    8,
    Number.isFinite(distProf) ? distProf - distBuceta : contato.comprimentoNatural * 0.35
  );
  return Math.min(1.15, Math.max(0, dentro / maxDentro));
}
