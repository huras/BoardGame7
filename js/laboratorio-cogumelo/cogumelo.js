/**
 * Corpo do jogador: integração semi-implícita Euler, sem gravidade.
 * Aceleração + fricção exponencial para sensação AAA de stick analógico.
 */
export class Cogumelo {
  /**
   * @param {import('./caixa-arena.js').CaixaArena} caixa
   * @param {{ raio?: number }} [opcoes]
   */
  constructor(caixa, opcoes = {}) {
    this.caixa = caixa;
    this.raio = opcoes.raio ?? 14;
    this.hpMax = opcoes.hpMax ?? 10;
    this.hp = this.hpMax;
    this.spMax = opcoes.spMax ?? 10;
    this.sp = 0;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.bob = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.olharX = 0;
    this.olharY = 0;
    this.estaMovendo = false;
    this.tempoVivo = 0;
    this.invencivelSeg = 0;
    this.flashHit = 0;
    /** 0..1 — umidade do chapéu (amplia leniência de encaixe). */
    this.molhado = 0;
    this.cooldownMolharSeg = 0;
    this.reiniciar();
  }

  reiniciar() {
    const c = this.caixa.obterCentro();
    this.x = c.x;
    this.y = c.y;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.olharX = 0;
    this.olharY = 0;
    this.estaMovendo = false;
    this.invencivelSeg = 0;
    this.flashHit = 0;
    this.molhado = 0;
    this.cooldownMolharSeg = 0;
    this.hp = this.hpMax;
    this.sp = 0;
  }

  get estaInvencivel() {
    return this.invencivelSeg > 0;
  }

  get estaDerrotado() {
    return this.hp <= 0;
  }

  obterPorcentagemHp() {
    return this.hpMax > 0 ? this.hp / this.hpMax : 0;
  }

  obterPorcentagemSp() {
    return this.spMax > 0 ? this.sp / this.spMax : 0;
  }

  /**
   * @param {number} duracaoSeg
   */
  receberHit(duracaoSeg = 0.55) {
    if (this.estaInvencivel || this.estaDerrotado) return false;
    this.invencivelSeg = duracaoSeg;
    this.flashHit = 1;
    this.squashX = 1.28;
    this.squashY = 0.72;
    return true;
  }

  /**
   * @param {number} [dano]
   * @param {number} [duracaoInvSeg]
   * @param {{ forcar?: boolean }} [opcoes]
   * @returns {'bloqueado' | 'hit' | 'derrota'}
   */
  receberDano(dano = 1, duracaoInvSeg = 0.55, opcoes = {}) {
    if (this.estaDerrotado) return "bloqueado";
    if (opcoes.forcar) {
      this.invencivelSeg = Math.max(this.invencivelSeg, duracaoInvSeg);
      this.flashHit = 1;
      this.squashX = 1.28;
      this.squashY = 0.72;
    } else if (!this.receberHit(duracaoInvSeg)) {
      return "bloqueado";
    }
    this.hp = Math.max(0, this.hp - dano);
    return this.hp <= 0 ? "derrota" : "hit";
  }

  /**
   * Rebote fora do cone enche SP (não tira HP).
   * @param {number} [quantidade]
   * @returns {boolean}
   */
  ganharSp(quantidade = 1) {
    if (quantidade <= 0 || this.sp >= this.spMax) return false;
    this.sp = Math.min(this.spMax, this.sp + quantidade);
    this.flashHit = Math.max(this.flashHit, 0.35);
    return true;
  }

  /**
   * Coração rosa encaixado: cura até o máximo.
   * @param {number} [quantidade]
   * @returns {number} HP realmente recuperado
   */
  receberCura(quantidade = 5) {
    if (quantidade <= 0 || this.hp >= this.hpMax) return 0;
    const antes = this.hp;
    this.hp = Math.min(this.hpMax, this.hp + quantidade);
    this.flashHit = Math.max(this.flashHit, 0.4);
    this.squashX = 0.9;
    this.squashY = 1.12;
    return this.hp - antes;
  }

  /**
   * Raspão que não penetra: molha o chapéu.
   * @param {number} quantidade
   * @param {number} [max]
   * @param {number} [cooldown]
   */
  molharCabeca(quantidade, max = 1, cooldown = 0.12) {
    if (this.cooldownMolharSeg > 0) return false;
    this.molhado = Math.min(max, this.molhado + quantidade);
    this.cooldownMolharSeg = cooldown;
    this.flashHit = Math.max(this.flashHit, 0.45);
    this.squashX = 1.12;
    this.squashY = 0.9;
    return true;
  }

  /**
   * Leniência angular efetiva (graus).
   * @param {number} baseGraus
   * @param {number} bonusMaxGraus
   */
  obterLenienciaEncaixe(baseGraus, bonusMaxGraus) {
    return baseGraus + this.molhado * bonusMaxGraus;
  }

  /**
   * @param {ReturnType<Cogumelo['criarBufferEstado']>} [alvo]
   */
  copiarEstado(alvo) {
    const o = alvo || Cogumelo.criarBufferEstado();
    o.x = this.x;
    o.y = this.y;
    o.vx = this.vx;
    o.vy = this.vy;
    o.squashX = this.squashX;
    o.squashY = this.squashY;
    o.olharX = this.olharX;
    o.olharY = this.olharY;
    o.bob = this.bob;
    o.estaMovendo = this.estaMovendo;
    o.invencivelSeg = this.invencivelSeg;
    o.flashHit = this.flashHit;
    o.molhado = this.molhado;
    o.hp = this.hp;
    o.hpMax = this.hpMax;
    o.sp = this.sp;
    o.spMax = this.spMax;
    return o;
  }

  static criarBufferEstado() {
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      squashX: 1,
      squashY: 1,
      olharX: 0,
      olharY: 0,
      bob: 0,
      estaMovendo: false,
      invencivelSeg: 0,
      flashHit: 0,
      molhado: 0,
      hp: 10,
      hpMax: 10,
      sp: 0,
      spMax: 10,
    };
  }

  /**
   * @param {ReturnType<Cogumelo['criarBufferEstado']>} a
   * @param {ReturnType<Cogumelo['criarBufferEstado']>} b
   * @param {number} alpha
   * @param {ReturnType<Cogumelo['criarBufferEstado']>} [saida]
   */
  static interpolar(a, b, alpha, saida) {
    const o = saida || Cogumelo.criarBufferEstado();
    const t = alpha;
    o.x = a.x + (b.x - a.x) * t;
    o.y = a.y + (b.y - a.y) * t;
    o.vx = a.vx + (b.vx - a.vx) * t;
    o.vy = a.vy + (b.vy - a.vy) * t;
    o.squashX = a.squashX + (b.squashX - a.squashX) * t;
    o.squashY = a.squashY + (b.squashY - a.squashY) * t;
    o.olharX = a.olharX + (b.olharX - a.olharX) * t;
    o.olharY = a.olharY + (b.olharY - a.olharY) * t;
    o.bob = a.bob + (b.bob - a.bob) * t;
    o.estaMovendo = b.estaMovendo;
    o.invencivelSeg = b.invencivelSeg;
    o.flashHit = a.flashHit + (b.flashHit - a.flashHit) * t;
    o.molhado = a.molhado + (b.molhado - a.molhado) * t;
    o.hp = b.hp;
    o.hpMax = b.hpMax;
    o.sp = b.sp;
    o.spMax = b.spMax;
    return o;
  }

  /**
   * @param {number} dt
   * @param {{ x: number, y: number }} eixo
   * @param {{
   *   velocidadeMax: number,
   *   aceleracao: number,
   *   friccao: number,
   *   rebound: boolean,
   *   restituicao: number,
   * }} cfg
   */
  atualizar(dt, eixo, cfg) {
    this.tempoVivo += dt;
    if (this.invencivelSeg > 0) {
      this.invencivelSeg = Math.max(0, this.invencivelSeg - dt);
    }
    if (this.flashHit > 0) {
      this.flashHit = Math.max(0, this.flashHit - dt * 3.2);
    }
    if (this.cooldownMolharSeg > 0) {
      this.cooldownMolharSeg = Math.max(0, this.cooldownMolharSeg - dt);
    }
    const decay = cfg.molhadoDecayPorSeg ?? 0.07;
    if (this.molhado > 0) {
      this.molhado = Math.max(0, this.molhado - decay * dt);
    }
    this.bob = Math.sin(this.tempoVivo * 5.2) * 1.6;

    const deseja = Math.hypot(eixo.x, eixo.y) > 0.01;
    this.estaMovendo = deseja;

    if (deseja) {
      this.ax = eixo.x * cfg.aceleracao;
      this.ay = eixo.y * cfg.aceleracao;
    } else {
      this.ax = 0;
      this.ay = 0;
    }

    this.vx += this.ax * dt;
    this.vy += this.ay * dt;

    if (!deseja) {
      const damp = Math.exp(-cfg.friccao * dt);
      this.vx *= damp;
      this.vy *= damp;
      if (Math.hypot(this.vx, this.vy) < 4) {
        this.vx = 0;
        this.vy = 0;
      }
    } else {
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > cfg.velocidadeMax) {
        const s = cfg.velocidadeMax / speed;
        this.vx *= s;
        this.vy *= s;
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const corpo = {
      x: this.x,
      y: this.y,
      vx: this.vx,
      vy: this.vy,
      raio: this.raio,
    };
    const col = this.caixa.resolverCorpo(corpo, cfg);
    this.x = corpo.x;
    this.y = corpo.y;
    this.vx = corpo.vx;
    this.vy = corpo.vy;

    if (col.bateu) {
      const impacto = Math.min(
        1,
        Math.hypot(this.vx, this.vy) / Math.max(1, cfg.velocidadeMax),
      );
      if (col.normalX !== 0) {
        this.squashX = 1 - 0.22 * impacto;
        this.squashY = 1 + 0.18 * impacto;
      }
      if (col.normalY !== 0) {
        this.squashY = 1 - 0.22 * impacto;
        this.squashX = 1 + 0.18 * impacto;
      }
    }

    const speedN =
      cfg.velocidadeMax > 0
        ? Math.min(1, Math.hypot(this.vx, this.vy) / cfg.velocidadeMax)
        : 0;
    const alvoSx = 1 + speedN * 0.12;
    const alvoSy = 1 - speedN * 0.08;
    const k = Math.min(1, 12 * dt);
    this.squashX += (alvoSx - this.squashX) * k;
    this.squashY += (alvoSy - this.squashY) * k;

    const alvoOlharX = deseja
      ? eixo.x
      : this.vx / Math.max(1, cfg.velocidadeMax);
    const alvoOlharY = deseja
      ? eixo.y
      : this.vy / Math.max(1, cfg.velocidadeMax);
    const kOlhar = Math.min(1, 10 * dt);
    this.olharX += (alvoOlharX - this.olharX) * kOlhar;
    this.olharY += (alvoOlharY - this.olharY) * kOlhar;
  }
}
