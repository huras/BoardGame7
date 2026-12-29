/** Sensibilidade do mouse travado (radianos por pixel) e do arrasto com o mouse livre. */
const SENSIBILIDADE_TRAVADO = 0.0024;
const SENSIBILIDADE_ARRASTO = 0.006;
/** Depois que o navegador solta o mouse, o mesmo Esc não deve tirar o jogador do corpo. */
const JANELA_ESC_MS = 300;

/**
 * Entrada do jogador em terceira pessoa: mouse travado (pointer lock) para
 * olhar sem segurar o clique, botões de combate (esquerdo golpeia, direito
 * defende, meio trava o alvo), roda e teclas de ação (F liga e desliga o
 * voo). Com o mouse livre, o
 * esquerdo arrasta a câmera e escolhe pessoas; direito e meio continuam
 * valendo. Eventos de um clique só ficam na fila até `lerEntrada()` consumi-los.
 */
export function criarEntradaJogador(canvas) {
  const estado = {
    giroX: 0,
    giroY: 0,
    roda: 0,
    golpe: false,
    defesa: false,
    travar: false,
    interagir: false,
    largar: false,
    largarEscudo: false,
    esquiva: false,
    voar: false,
  };
  const retrato = { ...estado };
  let habilitada = false;
  let arrastando = false;
  let ultimoX = 0;
  let ultimoY = 0;
  let soltouEm = -Infinity;
  const ouvintesTrava = new Set();

  function travado() {
    return document.pointerLockElement === canvas;
  }

  function travarMouse() {
    if (!habilitada || travado() || !canvas.requestPointerLock) return;
    try {
      const promessa = canvas.requestPointerLock();
      if (promessa && promessa.catch) promessa.catch(() => {});
    } catch {
      /* sem gesto do usuário: o próximo clique trava */
    }
  }

  function soltarMouse() {
    if (travado()) document.exitPointerLock?.();
  }

  document.addEventListener("pointerlockchange", () => {
    if (!travado()) {
      soltouEm = performance.now();
      estado.defesa = false;
    }
    for (const f of ouvintesTrava) f(travado());
  });

  canvas.addEventListener("pointerdown", (ev) => {
    if (!habilitada) return;
    if (!travado() && ev.button === 0) {
      arrastando = true;
      ultimoX = ev.clientX;
      ultimoY = ev.clientY;
      return;
    }
    ev.preventDefault();
    if (ev.button === 0) estado.golpe = true;
    else if (ev.button === 2) estado.defesa = true;
    else if (ev.button === 1) estado.travar = true;
  });
  window.addEventListener("pointerup", (ev) => {
    arrastando = false;
    if (ev.button === 2) estado.defesa = false;
  });
  canvas.addEventListener("mousedown", (ev) => {
    if (ev.button === 1 && habilitada) ev.preventDefault();
  });
  canvas.addEventListener("contextmenu", (ev) => {
    if (habilitada) ev.preventDefault();
  });
  window.addEventListener("pointermove", (ev) => {
    if (!habilitada) return;
    if (travado()) {
      estado.giroX += ev.movementX * SENSIBILIDADE_TRAVADO;
      estado.giroY += ev.movementY * SENSIBILIDADE_TRAVADO;
    } else if (arrastando) {
      estado.giroX += (ev.clientX - ultimoX) * SENSIBILIDADE_ARRASTO;
      estado.giroY += (ev.clientY - ultimoY) * SENSIBILIDADE_ARRASTO * 0.85;
      ultimoX = ev.clientX;
      ultimoY = ev.clientY;
    }
  });
  canvas.addEventListener(
    "wheel",
    (ev) => {
      if (!habilitada) return;
      ev.preventDefault();
      estado.roda += ev.deltaY;
    },
    { passive: false },
  );
  window.addEventListener("keydown", (ev) => {
    if (!habilitada || ev.repeat) return;
    const k = ev.key.toLowerCase();
    if (k === "e") estado.interagir = true;
    else if (k === "f") estado.voar = true;
    else if (k === "g") {
      if (ev.shiftKey) estado.largarEscudo = true;
      else estado.largar = true;
    } else if (k === " ") {
      estado.esquiva = true;
      ev.preventDefault();
    }
  });
  window.addEventListener("blur", () => {
    estado.defesa = false;
    arrastando = false;
  });

  /** Retrato do quadro: movimentos acumulados e eventos de clique; zera o que é de um quadro só. */
  function lerEntrada() {
    Object.assign(retrato, estado);
    estado.giroX = 0;
    estado.giroY = 0;
    estado.roda = 0;
    estado.golpe = false;
    estado.travar = false;
    estado.interagir = false;
    estado.largar = false;
    estado.largarEscudo = false;
    estado.esquiva = false;
    estado.voar = false;
    return retrato;
  }

  function habilitar(ativa) {
    habilitada = ativa;
    if (!ativa) {
      soltarMouse();
      arrastando = false;
      lerEntrada();
      estado.defesa = false;
    }
  }

  return {
    lerEntrada,
    habilitar,
    travarMouse,
    soltarMouse,
    get travado() {
      return travado();
    },
    /** Verdadeiro logo depois de o navegador soltar o mouse (o Esc que soltou não conta). */
    soltouAgora: () => performance.now() - soltouEm < JANELA_ESC_MS,
    aoMudarTrava: (f) => ouvintesTrava.add(f),
  };
}
