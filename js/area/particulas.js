/**
 * Ambient particle system — dust motes, fireflies, drifting leaves.
 * Designed to run cheaply: fixed pool, no heap allocations in the hot path.
 */

const MAX_PARTICULAS = 60;

/**
 * @typedef {{
 *   x: number, y: number,  // world-space cell position
 *   vx: number, vy: number,
 *   vida: number,   // remaining life [0, 1]
 *   decaimento: number,
 *   tamanho: number,
 *   tipo: "po" | "vagalume" | "folha",
 *   fase: number,   // oscillation phase offset
 * }} Particula
 */

export class SistemaParticulas {
  /**
   * @param {number} colunas
   * @param {number} linhas
   */
  constructor(colunas, linhas) {
    this.colunas = colunas;
    this.linhas = linhas;
    /** @type {Particula[]} */
    this._pool = Array.from({ length: MAX_PARTICULAS }, () => ({
      x: 0, y: 0, vx: 0, vy: 0, vida: 0, decaimento: 0,
      tamanho: 1, tipo: "po", fase: 0,
    }));
    this._tempo = 0;
    this._emissaoAcum = 0;
  }

  /**
   * Update all particles.
   * @param {number} dt
   * @param {number} hora - normalised hour [0, 1] where 0.5 = noon
   */
  atualizar(dt, hora) {
    this._tempo += dt;
    const ehNoite = hora < 0.25 || hora > 0.75;
    const txEmissao = ehNoite ? 6 : 4;

    this._emissaoAcum += txEmissao * dt;
    while (this._emissaoAcum >= 1) {
      this._emissaoAcum -= 1;
      this._emitir(ehNoite);
    }

    for (const p of this._pool) {
      if (p.vida <= 0) continue;
      p.x   += p.vx * dt;
      p.y   += p.vy * dt;
      p.vida -= p.decaimento * dt;
      if (p.vida < 0) p.vida = 0;
    }
  }

  _emitir(ehNoite) {
    const morta = this._pool.find((p) => p.vida <= 0);
    if (!morta) return;

    morta.x = Math.random() * this.colunas;
    morta.y = Math.random() * this.linhas;
    morta.fase = Math.random() * Math.PI * 2;

    if (ehNoite && Math.random() < 0.4) {
      morta.tipo = "vagalume";
      morta.vx = (Math.random() - 0.5) * 0.4;
      morta.vy = (Math.random() - 0.5) * 0.3;
      morta.tamanho = 1.5 + Math.random() * 1.5;
      morta.decaimento = 0.08 + Math.random() * 0.06;
    } else if (Math.random() < 0.3) {
      morta.tipo = "folha";
      morta.vx = (Math.random() - 0.5) * 0.8;
      morta.vy = 0.2 + Math.random() * 0.4;
      morta.tamanho = 1.5 + Math.random() * 2;
      morta.decaimento = 0.05 + Math.random() * 0.05;
    } else {
      morta.tipo = "po";
      morta.vx = (Math.random() - 0.5) * 0.5;
      morta.vy = -0.1 - Math.random() * 0.25;
      morta.tamanho = 1 + Math.random() * 1.5;
      morta.decaimento = 0.1 + Math.random() * 0.1;
    }
    morta.vida = 1;
  }

  /**
   * Draw all live particles.
   * @param {CanvasRenderingContext2D} ctx
   * @param {GradeArea} grade
   * @param {number} tempo - total elapsed time
   */
  desenhar(ctx, grade, tempo) {
    const tc = grade.tamanhoCelula;

    ctx.save();
    for (const p of this._pool) {
      if (p.vida <= 0) continue;
      const alpha = p.vida;
      const sx = grade.paraTelaX(p.x);
      const sy = grade.paraTelaY(p.y);

      if (p.tipo === "vagalume") {
        const brilho = 0.4 + 0.6 * Math.sin(tempo * 3 + p.fase);
        ctx.globalAlpha = alpha * brilho;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, tc * p.tamanho * 0.3);
        g.addColorStop(0, "#d4f060");
        g.addColorStop(1, "rgba(180,240,60,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, tc * p.tamanho * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.tipo === "po") {
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = "#c8b87a";
        ctx.beginPath();
        ctx.arc(sx, sy, tc * p.tamanho * 0.06, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // folha
        ctx.save();
        ctx.globalAlpha = alpha * 0.6;
        ctx.fillStyle = "#5a8030";
        const rot = tempo * 2 + p.fase;
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.fillRect(-tc * 0.06, -tc * 0.04, tc * 0.12, tc * 0.07);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
