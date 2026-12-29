export function criarEntrada() {
  const estado = {
    esquerda: false,
    direita: false,
  };

  const teclasEsq = new Set(["ArrowLeft", "a", "A", "q", "Q"]);
  const teclasDir = new Set(["ArrowRight", "d", "D", "e", "E"]);

  function emTecla(ev, pressionado) {
    if (teclasEsq.has(ev.key)) {
      estado.esquerda = pressionado;
      ev.preventDefault();
    }
    if (teclasDir.has(ev.key)) {
      estado.direita = pressionado;
      ev.preventDefault();
    }
  }

  function emPointer(ev) {
    const alvo = ev.currentTarget;
    const ret = alvo.getBoundingClientRect();
    const x = (ev.clientX ?? ev.touches?.[0]?.clientX ?? 0) - ret.left;
    const meio = ret.width * 0.5;
    estado.esquerda = x < meio;
    estado.direita = x >= meio;
  }

  function limparPointer() {
    estado.esquerda = false;
    estado.direita = false;
  }

  function anexar(canvas) {
    const onDown = (ev) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      canvas.setPointerCapture?.(ev.pointerId);
      emPointer(ev);
    };
    const onMove = (ev) => {
      if (!estado.esquerda && !estado.direita && ev.buttons === 0) return;
      if (ev.pressure === 0 && ev.pointerType !== "mouse") return;
      if (canvas.hasPointerCapture?.(ev.pointerId) || ev.buttons > 0) {
        emPointer(ev);
      }
    };
    const onUp = () => limparPointer();

    const onKeyDown = (ev) => emTecla(ev, true);
    const onKeyUp = (ev) => emTecla(ev, false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("lostpointercapture", onUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("lostpointercapture", onUp);
      limparPointer();
    };
  }

  return {
    estado,
    anexar,
  };
}
