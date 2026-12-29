/**
 * InputManager — keyboard + gamepad + touch state for the area engine.
 * Maintains a clean intent vector so the physics loop only reads one object.
 *
 * Mount on document; unmount when leaving the area to avoid leaks.
 */
export class GerenciadorInput {
  constructor() {
    /** @type {Set<string>} */
    this._teclas = new Set();
    this._montado = false;
    this._onKeyDown = this._aoTeclaBaixo.bind(this);
    this._onKeyUp = this._aoTeclaSobe.bind(this);
    /** One-shot interact flag — cleared after read. */
    this.interagiu = false;
    /** One-shot exit flag — cleared after read. */
    this.saiu = false;
    /** One-shot attack flag — cleared after read. */
    this.atacou = false;
    /** Analogue joystick input (from touch overlay). */
    this.joystickX = 0;
    this.joystickY = 0;
    this._botaoAtaqueEl = null;
    this._onAtaquePointer = null;
  }

  montar() {
    if (this._montado) return;
    document.addEventListener("keydown", this._onKeyDown);
    document.addEventListener("keyup", this._onKeyUp);
    this._montarJoystick();
    this._montarBotaoAtaque();
    this._montado = true;
  }

  desmontar() {
    document.removeEventListener("keydown", this._onKeyDown);
    document.removeEventListener("keyup", this._onKeyUp);
    this._desmontarJoystick();
    this._desmontarBotaoAtaque();
    this._teclas.clear();
    this._montado = false;
    this.interagiu = false;
    this.saiu = false;
    this.atacou = false;
    this.joystickX = 0;
    this.joystickY = 0;
  }

  _montarJoystick() {
    const el = document.getElementById("area-joystick");
    if (!el) return;
    this._joystickEl = el;
    this._joystickKnob = document.getElementById("area-joystick-knob");
    this._joystickAtivo = false;
    this._joystickToqueId = null;
    this._jsRect = null;

    this._onTouchStart = (e) => {
      const t = e.changedTouches[0];
      this._jsRect = el.getBoundingClientRect();
      this._joystickAtivo = true;
      this._joystickToqueId = t.identifier;
      this._atualizarJoystick(t.clientX, t.clientY);
    };
    this._onTouchMove = (e) => {
      if (!this._joystickAtivo) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this._joystickToqueId) {
          this._atualizarJoystick(t.clientX, t.clientY);
        }
      }
    };
    this._onTouchEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._joystickToqueId) {
          this._joystickAtivo = false;
          this.joystickX = 0;
          this.joystickY = 0;
          if (this._joystickKnob) {
            this._joystickKnob.style.transform = "translate(-50%, -50%)";
          }
        }
      }
    };

    el.addEventListener("touchstart", this._onTouchStart, { passive: true });
    el.addEventListener("touchmove", this._onTouchMove, { passive: true });
    el.addEventListener("touchend", this._onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", this._onTouchEnd, { passive: true });
  }

  _desmontarJoystick() {
    const el = this._joystickEl;
    if (!el) return;
    el.removeEventListener("touchstart", this._onTouchStart);
    el.removeEventListener("touchmove", this._onTouchMove);
    el.removeEventListener("touchend", this._onTouchEnd);
    el.removeEventListener("touchcancel", this._onTouchEnd);
    this._joystickEl = null;
  }

  _montarBotaoAtaque() {
    const el = document.getElementById("area-ataque");
    if (!el) return;
    this._botaoAtaqueEl = el;
    this._onAtaquePointer = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.atacou = true;
    };
    el.addEventListener("pointerdown", this._onAtaquePointer);
  }

  _desmontarBotaoAtaque() {
    const el = this._botaoAtaqueEl;
    if (el && this._onAtaquePointer) {
      el.removeEventListener("pointerdown", this._onAtaquePointer);
    }
    this._botaoAtaqueEl = null;
    this._onAtaquePointer = null;
  }

  _atualizarJoystick(cx, cy) {
    const rect = this._jsRect;
    if (!rect) return;
    const centroX = rect.left + rect.width  / 2;
    const centroY = rect.top  + rect.height / 2;
    const raio = rect.width / 2;
    let dx = cx - centroX;
    let dy = cy - centroY;
    const len = Math.sqrt(dx * dx + dy * dy);
    const maxR = raio * 0.65;
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    this.joystickX = dx / maxR;
    this.joystickY = dy / maxR;
    if (this._joystickKnob) {
      this._joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }
  }

  _aoTeclaBaixo(evento) {
    this._teclas.add(evento.code);
    if (evento.code === "KeyE" || evento.code === "Space") {
      this.interagiu = true;
    }
    if (evento.code === "KeyZ" || evento.code === "KeyJ") {
      this.atacou = true;
      evento.preventDefault();
    }
    if (evento.code === "Escape") {
      this.saiu = true;
      evento.preventDefault();
    }
  }

  _aoTeclaSobe(evento) {
    this._teclas.delete(evento.code);
  }

  /**
   * Returns a normalised movement intent {x, y} in [-1, 1].
   * Keyboard inputs are snapped; joystick is passed through.
   */
  obterIntencao() {
    let x = 0;
    let y = 0;

    if (this._teclas.has("ArrowLeft")  || this._teclas.has("KeyA")) x -= 1;
    if (this._teclas.has("ArrowRight") || this._teclas.has("KeyD")) x += 1;
    if (this._teclas.has("ArrowUp")    || this._teclas.has("KeyW")) y -= 1;
    if (this._teclas.has("ArrowDown")  || this._teclas.has("KeyS")) y += 1;

    x += this.joystickX;
    y += this.joystickY;

    const len = Math.sqrt(x * x + y * y);
    if (len > 1) { x /= len; y /= len; }

    return { x, y };
  }

  /** Consume and reset the interact flag. */
  consumirInteragir() {
    const v = this.interagiu;
    this.interagiu = false;
    return v;
  }

  /** Consume and reset the exit flag. */
  consumirSair() {
    const v = this.saiu;
    this.saiu = false;
    return v;
  }

  /** Consume and reset the attack flag. */
  consumirAtaque() {
    const v = this.atacou;
    this.atacou = false;
    return v;
  }
}
