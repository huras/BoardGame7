import { desenharDebugColisao } from "./debug-colisao.js";

/**
 * Camada de desenho: fundo, caixa, esporos, cogumelo.
 * Tudo em espaço CSS (ctx já escalado pelo DPR no motor).
 */
export class RenderizadorLab {
  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
    this._gradCaixa = null;
    this._chaveGrad = "";
  }

  /**
   * @param {{
   *   caixa: import('./caixa-arena.js').CaixaArena,
   *   vistaW: number,
   *   vistaH: number,
   *   esporos: import('./pool-esporos.js').PoolEsporos,
   *   coracoes: import('./fluxo-coracoes.js').FluxoCoracoes,
   *   impactos: import('./impacto-vfx.js').ImpactoVfx,
   *   cog: ReturnType<import('./cogumelo.js').Cogumelo['criarBufferEstado']> & {
   *     raio: number,
   *     invencivelSeg?: number,
   *     flashHit?: number,
   *     molhado?: number,
   *     hp?: number,
   *     hpMax?: number,
   *     sp?: number,
   *     spMax?: number,
   *   },
   *   agoraSeg: number,
   *   flashTela?: number,
   *   debugHitboxes?: boolean,
   *   lenienciaGraus?: number,
   *   janelaY?: number,
   * }} estado
   */
  desenhar(estado) {
    const {
      caixa,
      vistaW,
      vistaH,
      esporos,
      coracoes,
      impactos,
      cog,
      agoraSeg,
      flashTela = 0,
      debugHitboxes = false,
      lenienciaGraus = 16,
      janelaY = 42,
    } = estado;
    const { ctx } = this;
    ctx.clearRect(0, 0, vistaW, vistaH);

    this.#desenharFundo(vistaW, vistaH, agoraSeg);
    this.#desenharCaixa(caixa, agoraSeg);
    esporos.desenhar(ctx);
    this.#desenharSombra(cog);
    // Cogumelo atrás dos corações = ilusão de penetração na fenda
    this.#desenharCogumelo(cog, agoraSeg);
    coracoes.desenhar(ctx, caixa);
    this.#desenharBarrasStatus(cog, caixa);
    impactos.desenhar(ctx);
    this.#desenharVinheta(vistaW, vistaH);

    if (flashTela > 0.01) {
      ctx.fillStyle = `rgba(255, 70, 90, ${flashTela * 0.22})`;
      ctx.fillRect(caixa.x, caixa.y, caixa.largura, caixa.altura);
    }

    if (debugHitboxes) {
      desenharDebugColisao(ctx, {
        caixa,
        cog,
        coracoes,
        lenienciaGraus,
        janelaY,
      });
    }
  }

  /**
   * @param {number} w
   * @param {number} h
   * @param {number} t
   */
  #desenharFundo(w, h, t) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(
      w * 0.5,
      h * 0.42,
      20,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72,
    );
    g.addColorStop(0, "#1a1410");
    g.addColorStop(0.55, "#0c0a08");
    g.addColorStop(1, "#060504");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.strokeStyle = "#e8c080";
    ctx.lineWidth = 1;
    const step = 28;
    const ox = (t * 6) % step;
    for (let x = -step + ox; x < w + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = -step + ox * 0.5; y < h + step; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * @param {import('./caixa-arena.js').CaixaArena} caixa
   * @param {number} t
   */
  #desenharCaixa(caixa, t) {
    const { ctx } = this;
    const { x, y, largura, altura, espessuraBorda } = caixa;
    const chave = `${x}|${y}|${largura}|${altura}`;
    if (this._chaveGrad !== chave) {
      this._chaveGrad = chave;
      const g = ctx.createLinearGradient(x, y, x, y + altura);
      g.addColorStop(0, "#100c0a");
      g.addColorStop(1, "#080604");
      this._gradCaixa = g;
    }

    ctx.fillStyle = this._gradCaixa;
    ctx.fillRect(x, y, largura, altura);

    const pulso = 0.35 + Math.sin(t * 2.1) * 0.08;
    ctx.save();
    ctx.shadowColor = `rgba(232, 176, 96, ${pulso})`;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = "#e8d0a8";
    ctx.lineWidth = espessuraBorda;
    ctx.strokeRect(x, y, largura, altura);
    ctx.restore();

    ctx.strokeStyle = "rgba(255, 220, 160, 0.18)";
    ctx.lineWidth = 1;
    ctx.strokeRect(
      x + espessuraBorda * 0.5,
      y + espessuraBorda * 0.5,
      largura - espessuraBorda,
      altura - espessuraBorda,
    );

    // cantos em L
    const c = 12;
    ctx.strokeStyle = "rgba(255, 200, 120, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + c);
    ctx.lineTo(x, y);
    ctx.lineTo(x + c, y);
    ctx.moveTo(x + largura - c, y);
    ctx.lineTo(x + largura, y);
    ctx.lineTo(x + largura, y + c);
    ctx.moveTo(x + largura, y + altura - c);
    ctx.lineTo(x + largura, y + altura);
    ctx.lineTo(x + largura - c, y + altura);
    ctx.moveTo(x + c, y + altura);
    ctx.lineTo(x, y + altura);
    ctx.lineTo(x, y + altura - c);
    ctx.stroke();
  }

  /**
   * @param {{
   *   x: number,
   *   y: number,
   *   raio: number,
   *   bob: number,
   *   hp?: number,
   *   hpMax?: number,
   *   sp?: number,
   *   spMax?: number,
   *   flashHit?: number,
   * }} cog
   * @param {import('./caixa-arena.js').CaixaArena} caixa
   */
  #desenharBarrasStatus(cog, caixa) {
    const hpMax = Math.max(1, cog.hpMax ?? 10);
    const hp = Math.max(0, cog.hp ?? hpMax);
    const spMax = Math.max(1, cog.spMax ?? 10);
    const sp = Math.max(0, Math.min(spMax, cog.sp ?? 0));
    const pctHp = hp / hpMax;
    const pctSp = sp / spMax;
    const cy = cog.y + cog.bob * 0.35;
    const largura = Math.max(42, cog.raio * 3.2);
    const altura = 6;
    let x = cog.x - largura * 0.5;
    let y = cy - cog.raio * 1.55 - 18;
    x = Math.max(caixa.x + 4, Math.min(caixa.x + caixa.largura - largura - 4, x));
    y = Math.max(caixa.y + 4, y);

    const { ctx } = this;
    ctx.save();
    ctx.font = "10px Nunito Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    this.#desenharBarra(
      x,
      y,
      largura,
      altura,
      pctHp,
      pctHp > 0.55 ? "#6ecf8a" : pctHp > 0.28 ? "#e0b24a" : "#e06060",
      (cog.flashHit ?? 0) > 0.2 ? "#ffd0d0" : null,
    );
    ctx.fillStyle = "rgba(245, 235, 210, 0.95)";
    ctx.fillText(`HP ${hp}/${hpMax}`, cog.x, y - 2);

    const ySp = y + altura + 14;
    ctx.fillStyle = "rgba(200, 225, 245, 0.95)";
    ctx.fillText(`SP ${sp}/${spMax}`, cog.x, ySp - 2);
    this.#desenharBarra(x, ySp, largura, altura, pctSp, "#5aa8d8", null);
    ctx.restore();
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} largura
   * @param {number} altura
   * @param {number} pct
   * @param {string} cor
   * @param {string | null} corFlash
   */
  #desenharBarra(x, y, largura, altura, pct, cor, corFlash) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(x - 1, y - 1, largura + 2, altura + 2);
    ctx.fillStyle = "rgba(40, 18, 18, 0.9)";
    ctx.fillRect(x, y, largura, altura);
    ctx.fillStyle = corFlash || cor;
    ctx.fillRect(x, y, largura * Math.max(0, Math.min(1, pct)), altura);
    ctx.strokeStyle = "rgba(240, 220, 180, 0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, largura, altura);
  }

  /**
   * @param {{ x: number, y: number, squashX: number, squashY: number, raio: number }} cog
   */
  #desenharSombra(cog) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(
      cog.x,
      cog.y + cog.raio * 0.95,
      cog.raio * 0.85 * cog.squashX,
      cog.raio * 0.28 * cog.squashY,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }

  /**
   * @param {{
   *   x: number,
   *   y: number,
   *   squashX: number,
   *   squashY: number,
   *   olharX: number,
   *   olharY: number,
   *   bob: number,
   *   raio: number,
   *   estaMovendo: boolean,
   *   molhado?: number,
   * }} cog
   * @param {number} t
   */
  #desenharCogumelo(cog, t) {
    const { ctx } = this;
    const r = cog.raio;
    const cy = cog.y + cog.bob * 0.35;
    const inv = cog.invencivelSeg ?? 0;
    const molhado = Math.max(0, Math.min(1, cog.molhado ?? 0));

    ctx.save();
    if (inv > 0) {
      ctx.globalAlpha = 0.45 + Math.sin(t * 40) * 0.25;
    }
    ctx.translate(cog.x, cy);
    ctx.scale(cog.squashX, cog.squashY);

    if ((cog.flashHit ?? 0) > 0.05) {
      ctx.shadowColor = "rgba(255, 120, 140, 0.85)";
      ctx.shadowBlur = 18 * (cog.flashHit ?? 0);
    }

    const hasteW = r * 0.55;
    const hasteH = r * 0.95;
    const gHaste = ctx.createLinearGradient(-hasteW, 0, hasteW, 0);
    gHaste.addColorStop(0, "#6a3a1c");
    gHaste.addColorStop(0.45, "#c4a06a");
    gHaste.addColorStop(1, "#5a3014");
    ctx.fillStyle = gHaste;
    ctx.fillRect(-hasteW * 0.5, -r * 0.05, hasteW, hasteH);

    // chapéu (mais saturado / escuro quando molhado)
    const gCap = ctx.createRadialGradient(
      -r * 0.25,
      -r * 0.55,
      r * 0.1,
      0,
      -r * 0.15,
      r * 1.05,
    );
    gCap.addColorStop(0, molhado > 0.2 ? "#ffb0c0" : "#ff9a7a");
    gCap.addColorStop(0.45, molhado > 0.2 ? "#d03050" : "#e84848");
    gCap.addColorStop(1, "#8a1828");
    ctx.fillStyle = gCap;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.15, r * 1.05, r * 0.85, 0, Math.PI, 0, false);
    ctx.lineTo(r * 1.05, -r * 0.05);
    ctx.quadraticCurveTo(0, r * 0.2, -r * 1.05, -r * 0.05);
    ctx.closePath();
    ctx.fill();

    // brilho molhado no chapéu
    if (molhado > 0.04) {
      ctx.save();
      ctx.globalAlpha = 0.2 + molhado * 0.55;
      ctx.fillStyle = "rgba(210, 240, 255, 0.85)";
      ctx.beginPath();
      ctx.ellipse(
        -r * 0.22,
        -r * 0.48,
        r * (0.22 + molhado * 0.12),
        r * (0.1 + molhado * 0.06),
        -0.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.fillStyle = `rgba(120, 190, 255, ${0.15 + molhado * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(r * 0.2, -r * 0.35, r * 0.12, r * 0.07, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // gotículas
      const gotas = 2 + Math.floor(molhado * 4);
      for (let i = 0; i < gotas; i++) {
        const ang = t * 1.4 + i * 1.7;
        const gx = Math.cos(ang) * r * 0.45;
        const gy = -r * 0.2 + Math.sin(ang * 0.7) * r * 0.15;
        ctx.fillStyle = `rgba(180, 220, 255, ${0.25 + molhado * 0.4})`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 1.4, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // lamelas sob o chapéu
    ctx.fillStyle = "rgba(255, 230, 200, 0.55)";
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.02, r * 0.72, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // manchas
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.18, r * 0.14, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.28, -r * 0.55, r * 0.14, r * 0.11, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.05, -r * 0.28, r * 0.1, r * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();

    // olhos
    const ox = cog.olharX * r * 0.12;
    const oy = cog.olharY * r * 0.1;
    const piscada =
      Math.sin(t * 1.7) > 0.985 ? 0.15 : 1;
    ctx.fillStyle = "#1a100c";
    ctx.beginPath();
    ctx.ellipse(-r * 0.28 + ox, -r * 0.22 + oy, r * 0.11, r * 0.13 * piscada, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.28 + ox, -r * 0.22 + oy, r * 0.11, r * 0.13 * piscada, 0, 0, Math.PI * 2);
    ctx.fill();
    if (piscada > 0.5) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(-r * 0.32 + ox, -r * 0.26 + oy, r * 0.035, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.24 + ox, -r * 0.26 + oy, r * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }

    // brilho de movimento
    if (cog.estaMovendo) {
      ctx.strokeStyle = "rgba(255, 200, 120, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.2, r * 1.15, r * 0.95, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * @param {number} w
   * @param {number} h
   */
  #desenharVinheta(w, h) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.25,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72,
    );
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}
