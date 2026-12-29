import { PATH_CORACAO } from "./formas.js";
import {
  aplicarAjusteHorizontal,
  atualizarEncaixe,
  iniciarEncaixe,
  podeIniciarEncaixe,
  rebaterProLado,
} from "./encaixe-coracao.js";

/**
 * Fluxo de corações invertidos (ingredientes) caindo no “pão” (cogumelo).
 */

/** Orientação bottom-side-up (ponta pra cima, fenda pra baixo). */
export const ROTACAO_CORACAO = Math.PI;

/**
 * @typedef {{
 *   ativa: boolean,
 *   x: number,
 *   y: number,
 *   vx: number,
 *   vy: number,
 *   tamanho: number,
 *   rotacao: number,
 *   spin: number,
 *   fase: number,
 *   bobAmp: number,
 *   bobFreq: number,
 *   yBase: number,
 *   tom: number,
 *   tipo: 'vermelho' | 'rosa',
 *   faseEncaixe: import('./encaixe-coracao.js').FaseEncaixe | 'caindo',
 *   progressoEncaixe: number,
 *   tempoSelo: number,
 *   xTravado: number,
 *   yInicioEncaixe: number,
 *   offsetX: number,
 *   offsetY: number,
 *   squashEncaixe: number,
 *   reboteIgnoradoSeg: number,
 * }} Coracao
 */

export class FluxoCoracoes {
  /**
   * @param {number} capacidade
   */
  constructor(capacidade = 48) {
    /** @type {Coracao[]} */
    this.itens = Array.from({ length: capacidade }, () => criarCoracao());
    this.capacidade = capacidade;
    this.cursor = 0;
    this.timerSpawn = 0.18;
    this.ativo = true;
    /** Vermelhos spawnados desde o último rosa. */
    this.vermelhosDesdeRosa = 0;
  }

  limpar() {
    for (const c of this.itens) {
      c.ativa = false;
      c.faseEncaixe = "caindo";
      c.reboteIgnoradoSeg = 0;
      c.tipo = "vermelho";
    }
    this.timerSpawn = 0.08;
    this.vermelhosDesdeRosa = 0;
  }

  /**
   * @param {number} dt
   * @param {import('./caixa-arena.js').CaixaArena} caixa
   * @param {object} cogumelo
   * @param {object} cfg
   * @returns {{ encaixesVermelho: number, encaixesRosa: number, rebotes: number }}
   */
  atualizar(dt, caixa, cogumelo, cfg) {
    if (!cfg.ativo) {
      for (const c of this.itens) c.ativa = false;
      return { encaixesVermelho: 0, encaixesRosa: 0, rebotes: 0 };
    }

    this.timerSpawn -= dt;
    while (this.timerSpawn <= 0) {
      this.#spawnar(caixa, cfg);
      this.timerSpawn +=
        cfg.intervaloMin +
        Math.random() * Math.max(0, cfg.intervaloMax - cfg.intervaloMin);
    }

    const margem = 36;
    const limEsq = caixa.x - margem;
    const limDir = caixa.x + caixa.largura + margem;
    const limBase = caixa.y + caixa.altura + margem + (cfg.tamanhoMax || 48);
    let encaixesVermelho = 0;
    let encaixesRosa = 0;

    const lenienciaGraus =
      typeof cogumelo.obterLenienciaEncaixe === "function"
        ? cogumelo.obterLenienciaEncaixe(
            cfg.encaixeLenienciaGraus,
            cfg.lenienciaBonusMaxMolhadoGraus ?? 0,
          )
        : cfg.encaixeLenienciaGraus;

    for (const c of this.itens) {
      if (!c.ativa) continue;

      if (c.reboteIgnoradoSeg > 0) {
        c.reboteIgnoradoSeg = Math.max(0, c.reboteIgnoradoSeg - dt);
      }

      if (c.faseEncaixe === "penetrando") {
        const r = atualizarEncaixe(c, cogumelo, dt, {
          velocidadePenetracao: cfg.encaixeVelPenetracao,
          profundidade: cfg.encaixeProfundidade,
        });
        if (r === "concluiu") {
          if (c.tipo === "rosa") encaixesRosa += 1;
          else encaixesVermelho += 1;
        }
        continue;
      }

      // Queda livre / rebatido
      c.fase += dt;
      if (c.faseEncaixe === "rebatido") {
        c.vy += (cfg.reboteGravidade ?? 220) * dt;
        c.rotacao += c.spin * dt;
        c.squashEncaixe += (1 - c.squashEncaixe) * Math.min(1, 8 * dt);
      } else {
        c.rotacao = ROTACAO_CORACAO;
        aplicarAjusteHorizontal(c, cogumelo, dt, {
          accel: cfg.ajusteHorizontalAccel ?? 420,
          vxMax: cfg.ajusteHorizontalVxMax ?? 70,
          friccao: cfg.ajusteHorizontalFriccao ?? 4.2,
          alcanceY: cfg.ajusteHorizontalAlcanceY ?? 58,
          alcanceX: cfg.ajusteHorizontalAlcanceX ?? 48,
        });
      }

      c.x += c.vx * dt;
      c.yBase += c.vy * dt;
      const bob =
        c.faseEncaixe === "rebatido"
          ? 0
          : Math.sin(c.fase * c.bobFreq) * c.bobAmp;
      c.y = c.yBase + bob;

      if (
        c.faseEncaixe === "caindo" &&
        podeIniciarEncaixe(c, cogumelo, {
          lenienciaGraus,
          janelaY: cfg.encaixeJanelaY,
        })
      ) {
        iniciarEncaixe(c, cogumelo);
        continue;
      }
    }

    if (cfg.colisaoEntreSi !== false) {
      this.#resolverColisoesEntreSi(cfg);
    }

    // Cull só por saída natural — colisão entre si nunca mata
    for (const c of this.itens) {
      if (!c.ativa) continue;
      if (c.faseEncaixe === "penetrando") continue;
      const meio = c.tamanho * 0.55;
      c.x = Math.max(
        caixa.x + meio,
        Math.min(caixa.x + caixa.largura - meio, c.x),
      );
      if (c.y > limBase || c.x < limEsq - 8 || c.x > limDir + 8) {
        c.ativa = false;
        c.faseEncaixe = "caindo";
      }
    }

    return { encaixesVermelho, encaixesRosa, rebotes: 0 };
  }

  /**
   * Empurra corações sobrepostos com resposta sensível à massa (tamanho).
   * Não marca como rebatido e não despawna.
   * @param {object} cfg
   */
  #resolverColisoesEntreSi(cfg) {
    /** @type {Coracao[]} */
    const ativos = [];
    for (const c of this.itens) {
      if (!c.ativa) continue;
      if (c.faseEncaixe === "penetrando") continue;
      ativos.push(c);
    }

    const n = ativos.length;
    if (n < 2) return;

    const fatorRaio = cfg.colisaoFatorRaio ?? 0.56;
    const rest = cfg.colisaoRestituicao ?? 0.38;
    const expoente = cfg.colisaoMassaExpoente ?? 3;
    const vxMax = cfg.colisaoVxMax ?? 90;
    const iteracoes = Math.max(1, cfg.colisaoIteracoes ?? 3);

    for (let pass = 0; pass < iteracoes; pass++) {
      for (let i = 0; i < n; i++) {
        const a = ativos[i];
        const ra = a.tamanho * fatorRaio;
        const ma = Math.max(1, a.tamanho ** expoente);
        for (let j = i + 1; j < n; j++) {
          const b = ativos[j];
          const rb = b.tamanho * fatorRaio;
          const mb = Math.max(1, b.tamanho ** expoente);
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distSq = dx * dx + dy * dy;
          const minDist = ra + rb;

          if (distSq >= minDist * minDist) continue;

          let dist = Math.sqrt(distSq);
          if (dist < 1e-5) {
            dx = (j & 1) === 0 ? 1 : -1;
            dy = 0;
            dist = 1;
          }

          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          const invMassa = 1 / (ma + mb);
          const pushA = overlap * (mb * invMassa);
          const pushB = overlap * (ma * invMassa);

          a.x -= nx * pushA;
          a.y -= ny * pushA;
          a.yBase -= ny * pushA;
          b.x += nx * pushB;
          b.y += ny * pushB;
          b.yBase += ny * pushB;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velN = rvx * nx + rvy * ny;
          if (velN >= 0) continue;

          const impulso =
            (-(1 + rest) * velN) / (1 / ma + 1 / mb);
          const ix = impulso * nx;
          const iy = impulso * ny;
          a.vx -= ix / ma;
          a.vy -= iy / ma;
          b.vx += ix / mb;
          b.vy += iy / mb;

          a.vx = Math.max(-vxMax, Math.min(vxMax, a.vx));
          b.vx = Math.max(-vxMax, Math.min(vxMax, b.vx));
        }
      }
    }
  }

  /**
   * Aplica rebote estilo ingrediente que errou o pão.
   * @param {object} coracao
   * @param {object} cogumelo
   * @param {object} cfg
   */
  rebater(coracao, cogumelo, cfg) {
    rebaterProLado(coracao, cogumelo, {
      impulsoLateral: cfg.reboteImpulsoLateral,
      impulsoVertical: cfg.reboteImpulsoVertical,
      spin: cfg.reboteSpin,
      ignoraSeg: cfg.reboteIgnoraSeg,
    });
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {import('./caixa-arena.js').CaixaArena} caixa
   */
  desenhar(ctx, caixa) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(caixa.x, caixa.y, caixa.largura, caixa.altura);
    ctx.clip();

    for (const c of this.itens) {
      if (!c.ativa) continue;
      desenharCoracaoVisual(ctx, c);
    }

    ctx.restore();
  }

  /**
   * @param {import('./caixa-arena.js').CaixaArena} caixa
   * @param {object} cfg
   */
  #spawnar(caixa, cfg) {
    const c = this.#obterLivre();
    if (!c) return;

    const tamanho =
      cfg.tamanhoMin + Math.random() * (cfg.tamanhoMax - cfg.tamanhoMin);
    const xMin = caixa.x + tamanho * 0.55;
    const xMax = caixa.x + caixa.largura - tamanho * 0.55;
    const x =
      xMin >= xMax
        ? caixa.x + caixa.largura * 0.5
        : xMin + Math.random() * (xMax - xMin);

    const velocidade =
      cfg.velocidadeMin +
      Math.random() * (cfg.velocidadeMax - cfg.velocidadeMin);

    const aCada = Math.max(1, cfg.rosaACadaVermelhos ?? 10);
    /** @type {'vermelho' | 'rosa'} */
    let tipo = "vermelho";
    if (this.vermelhosDesdeRosa >= aCada) {
      tipo = "rosa";
      this.vermelhosDesdeRosa = 0;
    } else {
      this.vermelhosDesdeRosa += 1;
    }

    c.ativa = true;
    c.x = x;
    c.yBase = caixa.y - tamanho * 0.35;
    c.y = c.yBase;
    c.vx = (Math.random() - 0.5) * 16;
    c.vy = velocidade;
    c.tamanho = tamanho;
    c.rotacao = ROTACAO_CORACAO;
    c.spin = 0;
    c.fase = Math.random() * Math.PI * 2;
    c.bobAmp = 1 + Math.random() * 2.5;
    c.bobFreq = 1.6 + Math.random() * 2.2;
    c.tom = Math.random();
    c.tipo = tipo;
    c.faseEncaixe = "caindo";
    c.progressoEncaixe = 0;
    c.tempoSelo = 0;
    c.xTravado = c.x;
    c.yInicioEncaixe = c.y;
    c.offsetX = 0;
    c.offsetY = 0;
    c.squashEncaixe = 1;
    c.reboteIgnoradoSeg = 0;
  }

  /** @returns {Coracao | null} */
  #obterLivre() {
    const n = this.capacidade;
    for (let i = 0; i < n; i++) {
      const idx = (this.cursor + i) % n;
      const c = this.itens[idx];
      // Empilhados ocupam slot até limpar/reiniciar
      if (c.ativa) continue;
      this.cursor = (idx + 1) % n;
      return c;
    }
    return null;
  }
}

/** @returns {Coracao} */
function criarCoracao() {
  return {
    ativa: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    tamanho: 36,
    rotacao: ROTACAO_CORACAO,
    spin: 0,
    fase: 0,
    bobAmp: 0,
    bobFreq: 1,
    yBase: 0,
    tom: 0,
    tipo: "vermelho",
    faseEncaixe: "caindo",
    progressoEncaixe: 0,
    tempoSelo: 0,
    xTravado: 0,
    yInicioEncaixe: 0,
    offsetX: 0,
    offsetY: 0,
    squashEncaixe: 1,
    reboteIgnoradoSeg: 0,
  };
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {Coracao} c
 */
function desenharCoracaoVisual(ctx, c) {
  const s = c.tamanho;
  const squash = c.squashEncaixe || 1;
  const rosa = c.tipo === "rosa";
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rotacao);
  ctx.scale(s * squash, s / squash);

  const g = ctx.createRadialGradient(-0.15, -0.1, 0.05, 0, 0.15, 0.85);
  if (rosa) {
    g.addColorStop(0, "#fff0f8");
    g.addColorStop(0.4, "#ff9ad0");
    g.addColorStop(0.75, "#ff5eb0");
    g.addColorStop(1, "#c02878");
  } else if (c.tom < 0.33) {
    g.addColorStop(0, "#ff8a9a");
    g.addColorStop(0.55, "#e02040");
    g.addColorStop(1, "#7a0818");
  } else if (c.tom < 0.66) {
    g.addColorStop(0, "#ffb0c0");
    g.addColorStop(0.55, "#ff4068");
    g.addColorStop(1, "#901028");
  } else {
    g.addColorStop(0, "#ffa0b8");
    g.addColorStop(0.5, "#d01848");
    g.addColorStop(1, "#680818");
  }

  ctx.fillStyle = g;
  ctx.shadowColor = rosa
    ? "rgba(255, 120, 200, 0.55)"
    : "rgba(255, 60, 90, 0.35)";
  ctx.shadowBlur = (rosa ? 12 : 8) / Math.max(1, s * 0.08);
  ctx.fill(PATH_CORACAO);

  ctx.shadowBlur = 0;
  ctx.fillStyle = rosa
    ? "rgba(255, 255, 255, 0.5)"
    : "rgba(255, 255, 255, 0.32)";
  ctx.beginPath();
  ctx.ellipse(-0.18, 0.05, 0.14, 0.1, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
