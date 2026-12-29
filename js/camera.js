const ZOOM_MIN = 0.75;
const ZOOM_MAX = 2.75;
const ZOOM_PASSO = 0.18;
const ZOOM_RODA = 0.0014;

export class Camera {
  #viewport;
  #cena;
  #x = 0;
  #y = 0;
  #zoom = 1;
  #arrastando = false;
  #ponteiroId = null;
  #ultimoX = 0;
  #ultimoY = 0;
  #ponteiros = new Map();
  #pinça = null;
  #framePendente = 0;

  constructor(viewport, cena) {
    this.#viewport = viewport;
    this.#cena = cena;
  }

  iniciar() {
    this.#vincularEventos();
    this.#aplicarTransformacao();
  }

  destruir() {
    if (this.#framePendente) {
      cancelAnimationFrame(this.#framePendente);
    }
    this.#ponteiros.clear();
  }

  ampliar() {
    this.#ajustarZoom(this.#zoom + ZOOM_PASSO);
  }

  reduzir() {
    this.#ajustarZoom(this.#zoom - ZOOM_PASSO);
  }

  reiniciar() {
    this.#x = 0;
    this.#y = 0;
    this.#zoom = 1;
    this.#agendarAtualizacao();
  }

  serializar() {
    return { x: this.#x, y: this.#y, zoom: this.#zoom };
  }

  restaurarEstado({ x = 0, y = 0, zoom = 1 } = {}) {
    this.#x = Number(x) || 0;
    this.#y = Number(y) || 0;
    const z = Number(zoom);
    this.#zoom = Number.isFinite(z) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) : 1;
    this.#agendarAtualizacao();
  }

  #vincularEventos() {
    const el = this.#viewport;

    el.addEventListener("pointerdown", this.#aoPonteiroBaixo);
    el.addEventListener("pointermove", this.#aoPonteiroMove);
    el.addEventListener("pointerup", this.#aoPonteiroSobe);
    el.addEventListener("pointercancel", this.#aoPonteiroSobe);
    el.addEventListener("lostpointercapture", this.#aoPonteiroSobe);
    el.addEventListener("wheel", this.#aoRoda, { passive: false });
    el.addEventListener("dblclick", this.#aoDuploClique);
  }

  #aoPonteiroBaixo = (evento) => {
    if (
      evento.target.closest(
        ".espaco, .controle, .hud, .mao, .revelacao, .batalha, .escolha-batalha, .dialogo, .log-dialogo, .revisao-baralho, .acampamento, .confirmacao-viagem, .saida-zona, .toasts, .saves"
      )
    ) {
      return;
    }

    this.#ponteiros.set(evento.pointerId, {
      x: evento.clientX,
      y: evento.clientY,
    });

    try {
      this.#viewport.setPointerCapture(evento.pointerId);
    } catch {
      /* capture pode falhar em alguns navegadores */
    }

    if (this.#ponteiros.size === 2) {
      this.#arrastando = false;
      this.#pinça = this.#criarPinça();
      this.#viewport.classList.remove("esta-arrastando");
      return;
    }

    this.#arrastando = true;
    this.#ponteiroId = evento.pointerId;
    this.#ultimoX = evento.clientX;
    this.#ultimoY = evento.clientY;
    this.#viewport.classList.add("esta-arrastando");
  };

  #aoPonteiroMove = (evento) => {
    if (!this.#ponteiros.has(evento.pointerId)) return;

    this.#ponteiros.set(evento.pointerId, {
      x: evento.clientX,
      y: evento.clientY,
    });

    if (this.#ponteiros.size === 2) {
      this.#processarPinça();
      return;
    }

    if (!this.#arrastando || evento.pointerId !== this.#ponteiroId) return;

    const dx = evento.clientX - this.#ultimoX;
    const dy = evento.clientY - this.#ultimoY;
    this.#ultimoX = evento.clientX;
    this.#ultimoY = evento.clientY;
    this.#x += dx;
    this.#y += dy;
    this.#agendarAtualizacao();
  };

  #aoPonteiroSobe = (evento) => {
    if (!this.#ponteiros.has(evento.pointerId)) return;

    this.#ponteiros.delete(evento.pointerId);

    if (this.#ponteiros.size < 2) {
      this.#pinça = null;
    }

    if (this.#ponteiros.size === 1) {
      const restante = this.#ponteiros.entries().next().value;
      this.#arrastando = true;
      this.#ponteiroId = restante[0];
      this.#ultimoX = restante[1].x;
      this.#ultimoY = restante[1].y;
      this.#viewport.classList.add("esta-arrastando");
      return;
    }

    if (evento.pointerId === this.#ponteiroId || this.#ponteiros.size === 0) {
      this.#arrastando = false;
      this.#ponteiroId = null;
      this.#viewport.classList.remove("esta-arrastando");
    }
  };

  #aoRoda = (evento) => {
    evento.preventDefault();
    const fator = Math.exp(-evento.deltaY * ZOOM_RODA);
    this.#ajustarZoom(this.#zoom * fator, evento.clientX, evento.clientY);
  };

  #aoDuploClique = (evento) => {
    if (
      evento.target.closest(
        ".espaco, .controle, .hud, .mao, .revelacao, .batalha, .escolha-batalha, .dialogo, .log-dialogo, .revisao-baralho, .acampamento, .confirmacao-viagem, .saida-zona, .toasts, .saves"
      )
    ) {
      return;
    }
    if (this.#zoom > 1.15) {
      this.reiniciar();
    } else {
      this.#ajustarZoom(1.8, evento.clientX, evento.clientY);
    }
  };

  #criarPinça() {
    const pontos = [...this.#ponteiros.values()];
    const [a, b] = pontos;
    return {
      distancia: Math.hypot(a.x - b.x, a.y - b.y),
      zoomInicial: this.#zoom,
    };
  }

  #processarPinça() {
    if (!this.#pinça || this.#ponteiros.size !== 2) return;

    const pontos = [...this.#ponteiros.values()];
    const [a, b] = pontos;
    const distancia = Math.hypot(a.x - b.x, a.y - b.y);
    if (distancia < 1 || this.#pinça.distancia < 1) return;

    const centroX = (a.x + b.x) / 2;
    const centroY = (a.y + b.y) / 2;
    const novoZoom = this.#pinça.zoomInicial * (distancia / this.#pinça.distancia);
    this.#ajustarZoom(novoZoom, centroX, centroY);
  }

  #ajustarZoom(valor, ancoraX, ancoraY) {
    const anterior = this.#zoom;
    const proximo = this.#limitar(valor, ZOOM_MIN, ZOOM_MAX);
    if (proximo === anterior) return;

    if (ancoraX != null && ancoraY != null) {
      const ret = this.#viewport.getBoundingClientRect();
      const cx = ancoraX - ret.left - ret.width / 2;
      const cy = ancoraY - ret.top - ret.height / 2;
      const razao = proximo / anterior;
      this.#x = cx - (cx - this.#x) * razao;
      this.#y = cy - (cy - this.#y) * razao;
    }

    this.#zoom = proximo;
    this.#agendarAtualizacao();
  }

  #agendarAtualizacao() {
    if (this.#framePendente) return;
    this.#framePendente = requestAnimationFrame(() => {
      this.#framePendente = 0;
      this.#aplicarTransformacao();
    });
  }

  #aplicarTransformacao() {
    this.#cena.style.transform = `translate3d(${this.#x}px, ${this.#y}px, 0) scale(${this.#zoom})`;
    this.#cena.style.setProperty("--zoom", String(this.#zoom));
  }

  #limitar(valor, min, max) {
    return Math.min(max, Math.max(min, valor));
  }
}
