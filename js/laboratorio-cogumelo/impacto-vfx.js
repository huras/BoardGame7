/**
 * Burst de partículas no ponto de colisão — pool fixo.
 */
export class ImpactoVfx {
  /**
   * @param {number} capacidade
   */
  constructor(capacidade = 64) {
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
  }

  limpar() {
    for (const p of this.itens) p.ativa = false;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} [qtd]
   */
  explodir(x, y, qtd = 10) {
    for (let i = 0; i < qtd; i++) {
      const p = this.#livre();
      if (!p) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      p.ativa = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.vidaMax = 0.25 + Math.random() * 0.35;
      p.vida = p.vidaMax;
      p.raio = 1.2 + Math.random() * 2.4;
      p.tom = Math.random();
    }
  }

  /** @param {number} dt */
  atualizar(dt) {
    for (const p of this.itens) {
      if (!p.ativa) continue;
      p.vida -= dt;
      if (p.vida <= 0) {
        p.ativa = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.5 * dt);
      p.vy *= Math.exp(-3.5 * dt);
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  desenhar(ctx) {
    for (const p of this.itens) {
      if (!p.ativa) continue;
      const t = p.vida / p.vidaMax;
      const a = t * t;
      ctx.fillStyle =
        p.tom > 0.5
          ? `rgba(255, 220, 120, ${a})`
          : `rgba(255, 90, 110, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.raio * (0.4 + t), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  #livre() {
    const n = this.capacidade;
    for (let i = 0; i < n; i++) {
      const idx = (this.cursor + i) % n;
      const p = this.itens[idx];
      if (p.ativa) continue;
      this.cursor = (idx + 1) % n;
      return p;
    }
    return null;
  }
}
