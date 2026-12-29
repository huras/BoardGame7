/**
 * Pool fixo de esporos — zero alocação no hot path após aquecimento.
 */
export class PoolEsporos {
  /**
   * @param {number} capacidade
   */
  constructor(capacidade = 96) {
    /** @type {Array<{ ativa: boolean, x: number, y: number, vx: number, vy: number, vida: number, vidaMax: number, raio: number, tom: number }>} */
    this.itens = Array.from({ length: capacidade }, () => ({
      ativa: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      vida: 0,
      vidaMax: 1,
      raio: 2,
      tom: 0,
    }));
    this.capacidade = capacidade;
    this.cursor = 0;
    this.acumuladorEmissao = 0;
  }

  limpar() {
    for (const p of this.itens) p.ativa = false;
    this.acumuladorEmissao = 0;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} vx
   * @param {number} vy
   * @param {number} vidaMax
   */
  emitir(x, y, vx, vy, vidaMax) {
    const n = this.capacidade;
    for (let i = 0; i < n; i++) {
      const idx = (this.cursor + i) % n;
      const p = this.itens[idx];
      if (p.ativa) continue;
      this.cursor = (idx + 1) % n;
      p.ativa = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.vida = vidaMax;
      p.vidaMax = vidaMax;
      p.raio = 1.4 + Math.random() * 2.2;
      p.tom = Math.random();
      return p;
    }
    return null;
  }

  /**
   * @param {number} dt
   * @param {{
   *   x: number,
   *   y: number,
   *   vx: number,
   *   vy: number,
   *   estaMovendo: boolean,
   * }} fonte
   * @param {{ ativa: boolean, taxa: number, vida: number }} cfg
   */
  atualizar(dt, fonte, cfg) {
    if (cfg.ativa && fonte.estaMovendo) {
      this.acumuladorEmissao += cfg.taxa * dt;
      while (this.acumuladorEmissao >= 1) {
        this.acumuladorEmissao -= 1;
        const ang = Math.random() * Math.PI * 2;
        const spread = 18 + Math.random() * 28;
        this.emitir(
          fonte.x + (Math.random() - 0.5) * 6,
          fonte.y + (Math.random() - 0.5) * 6,
          -fonte.vx * 0.15 + Math.cos(ang) * spread,
          -fonte.vy * 0.15 + Math.sin(ang) * spread,
          cfg.vida * (0.7 + Math.random() * 0.5),
        );
      }
    } else {
      this.acumuladorEmissao = Math.max(0, this.acumuladorEmissao - dt * 8);
    }

    for (const p of this.itens) {
      if (!p.ativa) continue;
      p.vida -= dt;
      if (p.vida <= 0) {
        p.ativa = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-1.8 * dt);
      p.vy *= Math.exp(-1.8 * dt);
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  desenhar(ctx) {
    for (const p of this.itens) {
      if (!p.ativa) continue;
      const t = p.vida / p.vidaMax;
      const a = t * t * 0.65;
      const r = p.raio * (0.55 + t * 0.55);
      const warm = p.tom > 0.45;
      ctx.fillStyle = warm
        ? `rgba(255, 170, 90, ${a})`
        : `rgba(230, 120, 140, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
