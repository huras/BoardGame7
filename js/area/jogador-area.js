/**
 * JogadorArea — free-movement player body inside an area.
 * Acceleration + friction physics. Collision resolved by the caller.
 *
 * All positions in cell-space.
 */
export class JogadorArea {
  /**
   * @param {{ aceleracao: number, friccao: number, velocidadeMax: number, raio: number }} cfg
   */
  constructor(cfg = {}) {
    this.aceleracao = cfg.aceleracao ?? 28;
    this.friccao    = cfg.friccao    ?? 12;
    this.velMax     = cfg.velocidadeMax ?? 5.5;
    this.raio       = cfg.raio      ?? 0.38;

    this.x  = 0;
    this.y  = 0;
    this.vx = 0;
    this.vy = 0;

    /** Direction the sprite faces: 0 = south, 1 = west, 2 = east, 3 = north */
    this.direcao = 0;
    /** Walk animation step accumulator */
    this.animTempo = 0;
    this.animFrame = 0;

    /** Combat: remaining invulnerability seconds */
    this.invulnRestante = 0;
    /** Combat: remaining attack swing seconds */
    this.ataqueRestante = 0;
    /** Combat: cooldown before next attack */
    this.ataqueCooldown = 0;
    /** Visual flash after taking damage */
    this.flashDano = 0;
  }

  /**
   * Integrate velocity for dt seconds.
   * @param {number} dt - delta time in seconds
   * @param {{ x: number, y: number }} intencao - normalised direction intent
   */
  atualizar(dt, intencao) {
    if (this.invulnRestante > 0) {
      this.invulnRestante = Math.max(0, this.invulnRestante - dt);
    }
    if (this.ataqueRestante > 0) {
      this.ataqueRestante = Math.max(0, this.ataqueRestante - dt);
    }
    if (this.ataqueCooldown > 0) {
      this.ataqueCooldown = Math.max(0, this.ataqueCooldown - dt);
    }
    if (this.flashDano > 0) {
      this.flashDano = Math.max(0, this.flashDano - dt);
    }

    // Apply acceleration in intent direction.
    this.vx += intencao.x * this.aceleracao * dt;
    this.vy += intencao.y * this.aceleracao * dt;

    // Clamp to max speed.
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed > this.velMax) {
      const s = this.velMax / speed;
      this.vx *= s;
      this.vy *= s;
    }

    // Friction when no input.
    const friccaoFator = Math.pow(1 - Math.min(1, this.friccao * dt), 1);
    if (intencao.x === 0) this.vx *= friccaoFator;
    if (intencao.y === 0) this.vy *= friccaoFator;

    if (Math.abs(this.vx) < 0.001) this.vx = 0;
    if (Math.abs(this.vy) < 0.001) this.vy = 0;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Update facing direction.
    const moverX = Math.abs(this.vx) > 0.1;
    const moverY = Math.abs(this.vy) > 0.1;
    if (moverX || moverY) {
      if (Math.abs(this.vy) >= Math.abs(this.vx)) {
        this.direcao = this.vy > 0 ? 0 : 3;
      } else {
        this.direcao = this.vx > 0 ? 2 : 1;
      }
    }

    // Animate.
    if (moverX || moverY) {
      this.animTempo += dt;
      if (this.animTempo > 0.18) {
        this.animTempo = 0;
        this.animFrame = (this.animFrame + 1) % 4;
      }
    } else {
      this.animFrame = 0;
      this.animTempo = 0;
    }
  }

  /** Foot Y position (used for depth sorting). */
  get footY() {
    return this.y + this.raio;
  }

  /** True if moving fast enough to be considered walking. */
  get emMovimento() {
    return Math.abs(this.vx) > 0.05 || Math.abs(this.vy) > 0.05;
  }
}
