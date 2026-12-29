import { MARGEM_PAN_BORDA, VELOCIDADE_PAN } from "../params.js";

/**
 * Pointer capture: drag de unidades + pan / órbita + zoom na roda.
 * Botão do meio: órbita. Exploração = yaw+pitch; batalha = só yaw (eixo vertical).
 */
export function criarEntrada({
  canvas,
  renderizador,
  obterEstado,
  podeInteragir,
  /** @returns {"batalha" | "exploracao"} */
  obterCamadaCamera,
  /** Pan LMB livre: batalha e vila. False na exploração terceira pessoa. */
  permitePanLivre,
  aoTocarCelula,
  aoCliqueDireito,
  aoInicioArraste,
  aoMoverArraste,
  aoFimArraste,
  aoHoverCelula,
  aoZoomMudou,
}) {
  /** Canvas ativo (pode ser trocado 2D↔3D). */
  let canvasAtivo = canvas;
  let pointerId = null;
  let modo = null; // "arraste" | "pan" | "orbita"
  let inicioX = 0;
  let inicioY = 0;
  let ultimoX = 0;
  let ultimoY = 0;
  let unidadeArraste = null;
  let moveu = false;
  /** Botão que iniciou o gesto (0 esquerdo, 1 meio). */
  let botaoAtivo = 0;

  function ehMouseFino(evento) {
    if (evento.pointerType && evento.pointerType !== "mouse") return false;
    return window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches !== false;
  }

  function definirCursorPan(ativo) {
    canvasAtivo.parentElement?.classList.toggle("esta-pan", ativo);
  }

  function definirCursorOrbita(ativo) {
    canvasAtivo.parentElement?.classList.toggle("esta-orbita", ativo);
  }

  function ehExploracao() {
    return obterCamadaCamera?.() === "exploracao";
  }

  function panLivreAtivo() {
    if (typeof permitePanLivre === "function") return Boolean(permitePanLivre());
    // Default legado: pan livre fora da exploração terceira pessoa.
    return !ehExploracao();
  }

  function anexarListeners(alvo) {
    alvo.addEventListener("pointerdown", emPointerDown);
    alvo.addEventListener("pointermove", emPointerMove);
    alvo.addEventListener("pointerup", emPointerUp);
    alvo.addEventListener("pointercancel", emPointerCancel);
    alvo.addEventListener("pointerleave", emPointerLeave);
    alvo.addEventListener("wheel", emWheel, { passive: false });
    alvo.addEventListener("auxclick", emAuxClick);
    alvo.addEventListener("contextmenu", emContextMenu);
  }

  function removerListeners(alvo) {
    alvo.removeEventListener("pointerdown", emPointerDown);
    alvo.removeEventListener("pointermove", emPointerMove);
    alvo.removeEventListener("pointerup", emPointerUp);
    alvo.removeEventListener("pointercancel", emPointerCancel);
    alvo.removeEventListener("pointerleave", emPointerLeave);
    alvo.removeEventListener("wheel", emWheel);
    alvo.removeEventListener("auxclick", emAuxClick);
    alvo.removeEventListener("contextmenu", emContextMenu);
  }

  /** Reatacha gestos após trocar o elemento canvas (2D ↔ WebGL). */
  function reatacharCanvas(novoCanvas) {
    if (!novoCanvas || novoCanvas === canvasAtivo) return;
    removerListeners(canvasAtivo);
    canvasAtivo = novoCanvas;
    anexarListeners(canvasAtivo);
  }

  function emitirHover(evento) {
    if (!aoHoverCelula) return;
    if (!ehMouseFino(evento)) {
      aoHoverCelula(null);
      return;
    }
    if (pointerId != null) {
      aoHoverCelula(null);
      return;
    }
    const cel = renderizador.telaParaCelula(evento.clientX, evento.clientY);
    const ret = canvasAtivo.getBoundingClientRect();
    aoHoverCelula(cel, {
      lx: evento.clientX - ret.left,
      ly: evento.clientY - ret.top,
      clientX: evento.clientX,
      clientY: evento.clientY,
    });
  }

  function iniciarPan(evento) {
    pointerId = evento.pointerId;
    botaoAtivo = evento.button ?? 1;
    canvasAtivo.setPointerCapture?.(pointerId);
    inicioX = evento.clientX;
    inicioY = evento.clientY;
    ultimoX = evento.clientX;
    ultimoY = evento.clientY;
    moveu = false;
    modo = "pan";
    unidadeArraste = null;
    definirCursorPan(true);
    aoHoverCelula?.(null);
    evento.preventDefault();
  }

  function iniciarOrbita(evento) {
    pointerId = evento.pointerId;
    botaoAtivo = 1;
    canvasAtivo.setPointerCapture?.(pointerId);
    inicioX = evento.clientX;
    inicioY = evento.clientY;
    ultimoX = evento.clientX;
    ultimoY = evento.clientY;
    moveu = false;
    modo = "orbita";
    unidadeArraste = null;
    definirCursorOrbita(true);
    aoHoverCelula?.(null);
    evento.preventDefault();
  }

  function emContextMenu(evento) {
    evento.preventDefault();
  }

  function emPointerDown(evento) {
    // Botão do meio (scroll): órbita (batalha = só yaw)
    if (evento.button === 1) {
      iniciarOrbita(evento);
      return;
    }

    // Botão direito: desselecionar (sem pan / arraste)
    if (evento.button === 2) {
      evento.preventDefault();
      if (!podeInteragir()) return;
      aoCliqueDireito?.();
      return;
    }

    if (evento.button != null && evento.button !== 0) return;
    if (!podeInteragir()) return;

    aoHoverCelula?.(null);

    const estado = obterEstado();
    const cel = renderizador.telaParaCelula(evento.clientX, evento.clientY);
    pointerId = evento.pointerId;
    botaoAtivo = 0;
    canvasAtivo.setPointerCapture?.(pointerId);
    inicioX = evento.clientX;
    inicioY = evento.clientY;
    ultimoX = evento.clientX;
    ultimoY = evento.clientY;
    moveu = false;

    const inicio = aoInicioArraste?.(cel, estado);
    if (inicio?.unidade) {
      modo = "arraste";
      unidadeArraste = inicio.unidade;
      canvasAtivo.parentElement?.classList.add("esta-arrastando");
    } else if (panLivreAtivo()) {
      modo = "pan";
      unidadeArraste = null;
      definirCursorPan(true);
    } else {
      // Aventura terceira pessoa: LMB só clique (interagir).
      modo = "clique";
      unidadeArraste = null;
    }
    evento.preventDefault();
  }

  function emPointerMove(evento) {
    if (pointerId == null) {
      emitirHover(evento);
      return;
    }
    if (evento.pointerId !== pointerId) return;
    const dx = evento.clientX - ultimoX;
    const dy = evento.clientY - ultimoY;
    ultimoX = evento.clientX;
    ultimoY = evento.clientY;

    if (Math.abs(evento.clientX - inicioX) + Math.abs(evento.clientY - inicioY) > 6) {
      moveu = true;
    }

    if (modo === "pan") {
      renderizador.pan(dx, dy);
      return;
    }

    if (modo === "orbita") {
      // Batalha: só gira no eixo vertical (yaw); exploração libera pitch também.
      renderizador.orbitar?.(dx, ehExploracao() ? dy : 0);
      return;
    }

    if (modo === "arraste" && unidadeArraste) {
      const cel = renderizador.telaParaCelula(evento.clientX, evento.clientY);
      const ret = canvasAtivo.getBoundingClientRect();
      const lx = evento.clientX - ret.left;
      const ly = evento.clientY - ret.top;

      // Pan de borda
      let panX = 0;
      let panY = 0;
      if (lx < MARGEM_PAN_BORDA) panX = (MARGEM_PAN_BORDA - lx) * VELOCIDADE_PAN;
      else if (lx > ret.width - MARGEM_PAN_BORDA) {
        panX = -(lx - (ret.width - MARGEM_PAN_BORDA)) * VELOCIDADE_PAN;
      }
      if (ly < MARGEM_PAN_BORDA) panY = (MARGEM_PAN_BORDA - ly) * VELOCIDADE_PAN;
      else if (ly > ret.height - MARGEM_PAN_BORDA) {
        panY = -(ly - (ret.height - MARGEM_PAN_BORDA)) * VELOCIDADE_PAN;
      }
      if (panX || panY) renderizador.pan(panX, panY);

      aoMoverArraste?.(unidadeArraste, cel, {
        lx,
        ly,
        clientX: evento.clientX,
        clientY: evento.clientY,
      });
    }
  }

  function emPointerLeave() {
    aoHoverCelula?.(null);
  }

  function emWheel(evento) {
    evento.preventDefault();
    const antes = renderizador.zoom;
    renderizador.zoomPorRoda?.(evento.deltaY, evento.clientX, evento.clientY);
    if (renderizador.zoom !== antes) {
      aoZoomMudou?.(renderizador.zoom);
    }
  }

  function limparGesto() {
    canvasAtivo.releasePointerCapture?.(pointerId);
    canvasAtivo.parentElement?.classList.remove("esta-arrastando");
    definirCursorPan(false);
    definirCursorOrbita(false);
    pointerId = null;
    modo = null;
    unidadeArraste = null;
    botaoAtivo = 0;
  }

  function emPointerUp(evento) {
    if (pointerId == null || evento.pointerId !== pointerId) return;
    const cel = renderizador.telaParaCelula(evento.clientX, evento.clientY);
    const eraArraste = modo === "arraste";
    const eraPan = modo === "pan";
    const eraOrbita = modo === "orbita";
    const unidade = unidadeArraste;
    const foiMeio = botaoAtivo === 1;
    const deslocou = moveu;

    limparGesto();

    if (eraArraste && unidade) {
      aoFimArraste?.(unidade, cel, { moveu: deslocou });
      return;
    }

    // Meio / órbita / pan com deslocamento = não trata como clique de tile
    if (foiMeio || eraOrbita || (eraPan && deslocou)) return;

    // Clique sem arrastar (tile vazio / inimigo) = seleção / mover / atacar
    aoTocarCelula?.(cel);
  }

  function emPointerCancel(evento) {
    if (pointerId == null || evento.pointerId !== pointerId) return;
    if (unidadeArraste) {
      aoFimArraste?.(unidadeArraste, null, { moveu: true, cancelado: true });
    }
    limparGesto();
  }

  /** Evita colar / autoscroll nativo do botão do meio. */
  function emAuxClick(evento) {
    if (evento.button === 1) evento.preventDefault();
  }

  anexarListeners(canvasAtivo);

  return {
    reatacharCanvas,
    destruir() {
      removerListeners(canvasAtivo);
    },
  };
}
