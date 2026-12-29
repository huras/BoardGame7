/**
 * Eixo de movimento unificado (teclado + stick).
 * Mantém estado bruto; o motor normaliza diagonal e deadzone.
 */
export class EntradaLab {
  constructor() {
    /** @type {{ x: number, y: number }} */
    this.eixo = { x: 0, y: 0 };
    /** @type {Record<string, boolean>} */
    this.teclas = {
      cima: false,
      baixo: false,
      esquerda: false,
      direita: false,
    };
    this.stickX = 0;
    this.stickY = 0;
    this.pedirReinicio = false;
    this.#ligado = false;

    this.#aoKeyDown = (e) => this.#tratarTecla(e, true);
    this.#aoKeyUp = (e) => this.#tratarTecla(e, false);
    this.#aoBlur = () => this.#limparTeclas();
  }

  #ligado;
  #aoKeyDown;
  #aoKeyUp;
  #aoBlur;

  ligar() {
    if (this.#ligado) return;
    window.addEventListener("keydown", this.#aoKeyDown);
    window.addEventListener("keyup", this.#aoKeyUp);
    window.addEventListener("blur", this.#aoBlur);
    this.#ligado = true;
  }

  desligar() {
    if (!this.#ligado) return;
    window.removeEventListener("keydown", this.#aoKeyDown);
    window.removeEventListener("keyup", this.#aoKeyUp);
    window.removeEventListener("blur", this.#aoBlur);
    this.#ligado = false;
    this.#limparTeclas();
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  definirStick(x, y) {
    this.stickX = Math.max(-1, Math.min(1, x));
    this.stickY = Math.max(-1, Math.min(1, y));
  }

  /** Consome pedido de reinício (edge). */
  consumirReinicio() {
    const v = this.pedirReinicio;
    this.pedirReinicio = false;
    return v;
  }

  /**
   * Atualiza eixo composto a partir de teclado + stick.
   * @returns {{ x: number, y: number }}
   */
  obterEixo() {
    let x = this.stickX;
    let y = this.stickY;
    if (this.teclas.esquerda) x -= 1;
    if (this.teclas.direita) x += 1;
    if (this.teclas.cima) y -= 1;
    if (this.teclas.baixo) y += 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    } else if (len < 0.08) {
      x = 0;
      y = 0;
    }

    this.eixo.x = x;
    this.eixo.y = y;
    return this.eixo;
  }

  /**
   * @param {KeyboardEvent} e
   * @param {boolean} down
   */
  #tratarTecla(e, down) {
    const alvo = e.target;
    if (
      alvo instanceof HTMLElement &&
      (alvo.tagName === "INPUT" ||
        alvo.tagName === "TEXTAREA" ||
        alvo.isContentEditable)
    ) {
      return;
    }

    const mapa = {
      ArrowUp: "cima",
      KeyW: "cima",
      ArrowDown: "baixo",
      KeyS: "baixo",
      ArrowLeft: "esquerda",
      KeyA: "esquerda",
      ArrowRight: "direita",
      KeyD: "direita",
    };

    const dir = mapa[e.code];
    if (dir) {
      e.preventDefault();
      this.teclas[dir] = down;
      return;
    }

    if (down && (e.code === "Escape" || e.code === "KeyR")) {
      e.preventDefault();
      this.pedirReinicio = true;
    }
  }

  #limparTeclas() {
    for (const k of Object.keys(this.teclas)) this.teclas[k] = false;
    this.stickX = 0;
    this.stickY = 0;
  }
}

/**
 * Stick virtual com pointer capture.
 * @param {HTMLElement} baseEl
 * @param {HTMLElement} knobEl
 * @param {(x: number, y: number) => void} aoMover
 */
export function ligarStickVirtual(baseEl, knobEl, aoMover) {
  let ponteiroId = null;
  const raioMax = () => Math.min(baseEl.clientWidth, baseEl.clientHeight) * 0.34;

  const atualizarKnob = (nx, ny) => {
    const r = raioMax();
    knobEl.style.transform = `translate(${nx * r}px, ${ny * r}px)`;
  };

  const liberar = () => {
    ponteiroId = null;
    aoMover(0, 0);
    atualizarKnob(0, 0);
  };

  baseEl.addEventListener("pointerdown", (e) => {
    if (ponteiroId != null) return;
    ponteiroId = e.pointerId;
    baseEl.setPointerCapture(e.pointerId);
    mover(e);
  });

  baseEl.addEventListener("pointermove", (e) => {
    if (e.pointerId !== ponteiroId) return;
    mover(e);
  });

  baseEl.addEventListener("pointerup", (e) => {
    if (e.pointerId !== ponteiroId) return;
    liberar();
  });
  baseEl.addEventListener("pointercancel", (e) => {
    if (e.pointerId !== ponteiroId) return;
    liberar();
  });

  /**
   * @param {PointerEvent} e
   */
  function mover(e) {
    const rect = baseEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (e.clientX - cx) / raioMax();
    let dy = (e.clientY - cy) / raioMax();
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    aoMover(dx, dy);
    atualizarKnob(dx, dy);
  }

  const fino = window.matchMedia("(pointer: fine)");
  const syncVisivel = () => {
    baseEl.hidden = fino.matches;
  };
  syncVisivel();
  fino.addEventListener?.("change", syncVisivel);

  return { liberar, syncVisivel };
}
