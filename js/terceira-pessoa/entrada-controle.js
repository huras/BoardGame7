/** Mouse travado (radianos por pixel) e arrasto com o mouse livre. */
const SENSIBILIDADE_TRAVADO = 0.0024;
const SENSIBILIDADE_ARRASTO = 0.006;
/** Analógico direito: velocidade máxima de giro (radianos por segundo). */
const GIRO_ANALOGICO = { x: 3.2, y: 2.2 };
const ZONA_MORTA = { esquerdo: 0.16, direito: 0.12, gatilho: 0.4 };
/** Direcional para baixo: toque curto agacha; segurado mais que isso (s), afasta o zoom. */
const TOQUE_BAIXO = 0.3;
/** Expoente da curva de resposta: mais precisão perto do centro, velocidade total na borda. */
const CURVA = { esquerdo: 1.35, direito: 1.8 };
/** Mapeamento "standard" da Gamepad API. */
const BOTAO = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VOLTAR: 8, INICIO: 9, L3: 10, R3: 11, CIMA: 12, BAIXO: 13, ESQUERDA: 14, DIREITA: 15 };
/** Teclas de arma direta (código físico, independe do layout) e de ciclo. */
const TECLAS_ARMA = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
  Numpad1: 0,
  Numpad2: 1,
  Numpad3: 2,
  Numpad4: 3,
  Numpad5: 4,
};
/** Q avança a arma (o E é de interagir). */
const CICLO_ARMA = { q: 1 };
/** Ações de borda do teclado (código físico): interagir, varredura e lanterna do drone, cancelar. */
const TECLAS_ACAO = { KeyE: "interagir", KeyT: "escanear", KeyV: "lanterna", KeyI: "alternarInventario", KeyM: "alternarMapa", Escape: "cancelar", Enter: "confirmar" };
/**
 * Teclas do jogo que, com o Alt esquerdo (dash) segurado, virariam atalho do navegador
 * (Alt+D, Alt+E, Alt+F, Alt+setas...).
 */
const TECLAS_DO_JOGO = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "KeyF", "KeyR", "KeyC", "KeyN", "KeyT", "KeyV", "KeyI", "KeyM", "Space",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "ShiftLeft", "ShiftRight", ...Object.keys(TECLAS_ARMA),
]);
const EIXO = { LX: 0, LY: 1, RX: 2, RY: 3 };

const TECLAS_MOVER = {
  w: [0, 1],
  arrowup: [0, 1],
  s: [0, -1],
  arrowdown: [0, -1],
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
};

/**
 * Zona morta radial com reescala: abaixo do raio é zero e, acima, volta a ir de 0 a 1
 * sem degrau, na mesma direção. A curva só mexe no módulo, então diagonais continuam retas.
 */
export function aplicarZonaMorta(x, y, raio, curva = 1) {
  const modulo = Math.hypot(x, y);
  if (modulo <= raio) return { x: 0, y: 0 };
  const util = Math.min(1, (modulo - raio) / (1 - raio));
  const escala = util ** curva / modulo;
  return { x: x * escala, y: y * escala };
}

/** Maior repouso aceito para um gatilho gasto e folga para soltar sem piscar. */
const GATILHO = { repousoMaximo: 0.5, folga: 0.1 };

/**
 * Gatilho calibrado pelo repouso: um gatilho que fica parcialmente apertado sozinho só conta
 * quando passa bem desse ponto.
 */
export function criarGatilho() {
  let repouso = GATILHO.repousoMaximo;
  let apertado = false;
  return (valor) => {
    repouso = Math.min(repouso, Math.max(0, valor));
    const curso = (valor - repouso) / (1 - repouso);
    apertado = curso > (apertado ? ZONA_MORTA.gatilho - GATILHO.folga : ZONA_MORTA.gatilho);
    return apertado;
  };
}

/** Apaga tudo o que o corpo e a câmera fariam neste quadro: um painel ficou com a entrada. */
export function neutralizarEntrada(e) {
  e.mover.x = e.mover.y = 0;
  e.olhar.x = e.olhar.y = 0;
  e.direcional.x = e.direcional.y = 0;
  e.zoom = 0;
  e.arma = -1;
  e.trocarArma = 0;
  for (const nome of ACOES_NEUTRAS) e[nome] = false;
}

const ACOES_NEUTRAS = [
  "correr", "pular", "pularSegurando", "dash", "mirar", "atirar", "descer", "agachar", "zerarPlacar", "detonar",
  "interagir", "escanear", "lanterna", "cancelar", "confirmar", "alternarEspectador", "alternarInventario", "alternarMapa",
];

/**
 * Teclado, mouse e gamepad juntos num retrato por quadro:
 * `{ mover:{x,y} (0..1, y para a frente), correr, pular, pularSegurando, mirar, atirar, olhar:{x,y} (radianos), zoom, dispositivo, zerarPlacar, arma, trocarArma, detonar, alternarEspectador, descer }`.
 * `alternarEspectador`: N (só no quadro em que apertou) · `descer`: C ou LB segurado (voo do espectador e da nave).
 * `agachar`: C ou toque no direcional para baixo (só no quadro em que apertou; alterna a postura).
 * `correr`: Shift esquerdo segurado, L3 ou RB.
 * `dash`: Alt esquerdo ou X (só no quadro em que apertou; só age em corpos com perfil de dash).
 * `atirar` fica ligado enquanto o botão está apertado (clique esquerdo com o mouse travado ou RT).
 * `arma`: índice pedido pelas teclas 1–4 (−1 sem pedido) · `trocarArma`: −1/0/+1 (Q, direcional ←/→)
 * · `detonar`: F, clique do meio ou B (só no quadro em que apertou).
 * Bordas do drone e da interação: `interagir` (E / Y), `escanear` (T / LB), `lanterna` (V / R3),
 * `cancelar` (Esc / B) e `confirmar` (Enter, Espaço / A). `alternarInventario`: I. `alternarMapa`: M ou Start. `direcional`: setas do controle cruas
 * (−1..1), para menus que andam por célula.
 * Movimentos de mouse e o "apertou pular" acumulam até `lerEntrada(dt)` consumir.
 * @param {HTMLCanvasElement} canvas
 */
export function criarEntradaControle(canvas) {
  const teclas = new Set();
  const acumulado = { olharX: 0, olharY: 0, zoom: 0, pular: false, dash: false };
  const retrato = {
    mover: { x: 0, y: 0 },
    correr: false,
    pular: false,
    dash: false,
    pularSegurando: false,
    mirar: false,
    atirar: false,
    olhar: { x: 0, y: 0 },
    zoom: 0,
    dispositivo: "teclado",
    alternarDepuracao: false,
    alternarEspectador: false,
    descer: false,
    agachar: false,
    zerarPlacar: false,
    arma: -1,
    trocarArma: 0,
    detonar: false,
    interagir: false,
    escanear: false,
    lanterna: false,
    cancelar: false,
    confirmar: false,
    alternarInventario: false,
    alternarMapa: false,
    direcional: { x: 0, y: 0 },
  };
  /** Ações de borda pedidas pelo teclado desde a última leitura. */
  const acoesPedidas = { interagir: false, escanear: false, lanterna: false, cancelar: false, confirmar: false, alternarInventario: false, alternarMapa: false };
  /** Com um menu aberto, clicar no canvas só arrasta a câmera. */
  let menuAberto = false;
  let zerarPedido = false;
  let voltarAntes = false;
  let inicioAntes = false;
  let armaPedida = -1;
  let cicloPedido = 0;
  let detonarPedido = false;
  let agacharPedido = false;
  /** Há quanto tempo (s) o direcional para baixo está apertado (−1 solto). */
  let tempoBaixo = -1;
  /** Bordas do controle: B, direcional ← e →. */
  const antesControle = { b: false, x: false, y: false, lb: false, r3: false, esquerda: false, direita: false };
  let mirandoMouse = false;
  let atirandoMouse = false;
  let arrastando = false;
  let ultimoX = 0;
  let ultimoY = 0;
  let depuracaoPedida = false;
  let espectadorPedido = false;
  let pularControleAntes = false;
  let correrAlternado = false;
  let l3Antes = false;
  let indiceControle = null;

  const travado = () => document.pointerLockElement === canvas;

  function travarMouse() {
    if (menuAberto || travado() || !canvas.requestPointerLock) return;
    try {
      const promessa = canvas.requestPointerLock();
      promessa?.catch?.(() => {});
    } catch {
      /* sem gesto do usuário: o próximo clique trava */
    }
  }

  /**
   * Botões pela máscara `buttons`: com um botão já apertado, o segundo (mirar e depois atirar)
   * não gera pointerdown, só pointermove/pointerup com a máscara mudada.
   */
  let botoes = 0;
  function atualizarBotoes(ev, noCanvas) {
    const antes = botoes;
    // Sem o mouse travado, aperto fora do canvas é da interface (seletor de corpo etc.).
    const apertou = noCanvas || travado() ? ev.buttons & ~antes : 0;
    const soltou = antes & ~ev.buttons;
    botoes = (antes & ~soltou) | apertou;
    if (apertou) retrato.dispositivo = "teclado";
    if (apertou & 2) mirandoMouse = true;
    if (soltou & 2) mirandoMouse = false;
    if (apertou & 1) {
      if (travado()) atirandoMouse = true;
      else {
        arrastando = true;
        ultimoX = ev.clientX;
        ultimoY = ev.clientY;
        travarMouse();
      }
    }
    if (soltou & 1) {
      arrastando = false;
      atirandoMouse = false;
    }
    if (apertou & 4) detonarPedido = true;
  }

  canvas.addEventListener("pointerdown", (ev) => {
    // Direito: menu de contexto · meio: rolagem automática do navegador.
    if (ev.button === 2 || ev.button === 1) ev.preventDefault();
    atualizarBotoes(ev, true);
  });
  canvas.addEventListener("mousedown", (ev) => {
    if (ev.button === 1) ev.preventDefault();
  });
  window.addEventListener("pointerup", (ev) => atualizarBotoes(ev, false));
  document.addEventListener("pointerlockchange", () => {
    if (!travado()) atirandoMouse = false;
  });
  canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());
  window.addEventListener("pointermove", (ev) => {
    if (ev.buttons !== botoes) atualizarBotoes(ev, ev.target === canvas);
    if (travado()) {
      acumulado.olharX += ev.movementX * SENSIBILIDADE_TRAVADO;
      acumulado.olharY += ev.movementY * SENSIBILIDADE_TRAVADO;
    } else if (arrastando) {
      acumulado.olharX += (ev.clientX - ultimoX) * SENSIBILIDADE_ARRASTO;
      acumulado.olharY += (ev.clientY - ultimoY) * SENSIBILIDADE_ARRASTO * 0.85;
      ultimoX = ev.clientX;
      ultimoY = ev.clientY;
    }
  });
  canvas.addEventListener(
    "wheel",
    (ev) => {
      ev.preventDefault();
      acumulado.zoom += Math.sign(ev.deltaY);
    },
    { passive: false },
  );

  window.addEventListener("keydown", (ev) => {
    const k = ev.key.toLowerCase();
    if (k === "f1") {
      ev.preventDefault();
      if (!ev.repeat) depuracaoPedida = true;
      return;
    }
    if (ev.target instanceof HTMLElement && ev.target.closest("input, select, textarea")) return;
    retrato.dispositivo = "teclado";
    if (ev.code === "AltLeft") {
      ev.preventDefault();
      teclas.add("alt");
      if (!ev.repeat) acumulado.dash = true;
      return;
    }
    if (ev.code === "ShiftLeft") {
      teclas.add("shift");
      return;
    }
    if (!ev.shiftKey) teclas.delete("shift");
    if (teclas.has("alt") && TECLAS_DO_JOGO.has(ev.code)) ev.preventDefault();
    if (k === " ") {
      ev.preventDefault();
      if (!ev.repeat) acumulado.pular = true;
    }
    if (!ev.repeat) {
      if (k === "r") zerarPedido = true;
      if (k === "f") detonarPedido = true;
      if (ev.code === "KeyN") espectadorPedido = true;
      if (ev.code === "KeyC") agacharPedido = true;
      if (ev.code in TECLAS_ARMA) armaPedida = TECLAS_ARMA[ev.code];
      if (k in CICLO_ARMA) cicloPedido += CICLO_ARMA[k];
      if (ev.code in TECLAS_ACAO) acoesPedidas[TECLAS_ACAO[ev.code]] = true;
    }
    if (k !== "alt" && k !== "shift") teclas.add(k);
  });
  window.addEventListener("keyup", (ev) => {
    if (ev.code === "AltLeft") {
      /* Soltar o Alt sem bloquear leva o foco para o menu do navegador. */
      if (teclas.delete("alt")) ev.preventDefault();
      return;
    }
    if (ev.code === "ShiftLeft" || !ev.shiftKey) teclas.delete("shift");
    const k = ev.key.toLowerCase();
    if (k !== "alt" && k !== "shift") teclas.delete(k);
  });
  window.addEventListener("blur", () => {
    teclas.clear();
    botoes = 0;
    mirandoMouse = false;
    atirandoMouse = false;
    arrastando = false;
  });
  window.addEventListener("gamepadconnected", (ev) => {
    indiceControle ??= ev.gamepad.index;
  });
  window.addEventListener("gamepaddisconnected", (ev) => {
    if (ev.gamepad.index === indiceControle) indiceControle = null;
  });

  const gatilhos = new Map();
  function gatilhosDe(controle) {
    const chave = `${controle.index}:${controle.id}`;
    if (!gatilhos.has(chave)) gatilhos.set(chave, { mirar: criarGatilho(), atirar: criarGatilho() });
    return gatilhos.get(chave);
  }

  /** Controle em uso: analógico mexido ou botão apertado (gatilhos gastos ficam de fora). */
  const emUso = (c) => c.axes.some((v) => Math.abs(v) > 0.5) || c.buttons.some((b, i) => i !== BOTAO.LT && i !== BOTAO.RT && b.pressed);

  function lerControle() {
    const lista = Array.from(navigator.getGamepads?.() ?? []).filter((c) => c?.connected && c.mapping === "standard");
    const atual = lista.find((c) => c.index === indiceControle) ?? lista[0] ?? null;
    const achado = atual && !emUso(atual) ? (lista.find(emUso) ?? atual) : atual;
    indiceControle = achado?.index ?? null;
    return achado;
  }

  function moverTeclado() {
    let x = 0;
    let y = 0;
    for (const [tecla, [dx, dy]] of Object.entries(TECLAS_MOVER)) {
      if (!teclas.has(tecla)) continue;
      x += dx;
      y += dy;
    }
    const modulo = Math.hypot(x, y);
    return modulo > 0 ? { x: x / modulo, y: y / modulo } : { x: 0, y: 0 };
  }

  /** @param {number} dt segundos do quadro (o analógico direito gira por tempo, o mouse por pixel) */
  function lerEntrada(dt) {
    const teclado = moverTeclado();
    let mover = teclado;
    let correr = teclas.has("shift");
    let pular = acumulado.pular;
    let dash = acumulado.dash;
    let pularSegurando = teclas.has(" ");
    let mirar = mirandoMouse;
    let atirar = atirandoMouse;
    let olharX = acumulado.olharX;
    let olharY = acumulado.olharY;
    let zoom = acumulado.zoom;
    for (const nome of Object.keys(acoesPedidas)) {
      retrato[nome] = acoesPedidas[nome];
      acoesPedidas[nome] = false;
    }
    retrato.direcional.x = 0;
    retrato.direcional.y = 0;
    let descerControle = false;

    const controle = lerControle();
    if (controle) {
      const eixo = (i) => controle.axes[i] ?? 0;
      const botao = (i) => controle.buttons[i] ?? { pressed: false, value: 0 };
      const esquerdo = aplicarZonaMorta(eixo(EIXO.LX), -eixo(EIXO.LY), ZONA_MORTA.esquerdo, CURVA.esquerdo);
      const direito = aplicarZonaMorta(eixo(EIXO.RX), eixo(EIXO.RY), ZONA_MORTA.direito, CURVA.direito);
      const gatilho = gatilhosDe(controle);
      const mirarControle = gatilho.mirar(botao(BOTAO.LT).value);
      const atirarControle = gatilho.atirar(botao(BOTAO.RT).value);
      const pularControle = botao(BOTAO.A).pressed;
      const l3 = botao(BOTAO.L3).pressed;
      if (l3 && !l3Antes) correrAlternado = !correrAlternado;
      l3Antes = l3;

      const usouControle =
        esquerdo.x || esquerdo.y || direito.x || direito.y || mirarControle || atirarControle || pularControle || l3;
      if (usouControle) retrato.dispositivo = "controle";

      if (Math.hypot(esquerdo.x, esquerdo.y) > Math.hypot(mover.x, mover.y)) mover = esquerdo;
      if (Math.hypot(esquerdo.x, esquerdo.y) < 0.2) correrAlternado = false;
      correr ||= correrAlternado || botao(BOTAO.RB).pressed;
      pular ||= pularControle && !pularControleAntes;
      pularSegurando ||= pularControle;
      pularControleAntes = pularControle;
      mirar ||= mirarControle;
      atirar ||= atirarControle;
      olharX += direito.x * GIRO_ANALOGICO.x * dt;
      olharY += direito.y * GIRO_ANALOGICO.y * dt;
      if (botao(BOTAO.CIMA).pressed) zoom -= 6 * dt;
      if (botao(BOTAO.BAIXO).pressed) {
        tempoBaixo = Math.max(0, tempoBaixo) + dt;
        if (tempoBaixo > TOQUE_BAIXO) zoom += 6 * dt;
      } else {
        if (tempoBaixo >= 0 && tempoBaixo <= TOQUE_BAIXO) agacharPedido = true;
        tempoBaixo = -1;
      }
      const voltar = botao(BOTAO.VOLTAR).pressed;
      if (voltar && !voltarAntes) zerarPedido = true;
      voltarAntes = voltar;
      const inicio = botao(BOTAO.INICIO).pressed;
      if (inicio && !inicioAntes) {
        retrato.alternarMapa = true;
        retrato.dispositivo = "controle";
      }
      inicioAntes = inicio;

      const b = botao(BOTAO.B).pressed;
      const x = botao(BOTAO.X).pressed;
      const y = botao(BOTAO.Y).pressed;
      const lb = botao(BOTAO.LB).pressed;
      const r3 = botao(BOTAO.R3).pressed;
      const esquerda = botao(BOTAO.ESQUERDA).pressed;
      const direita = botao(BOTAO.DIREITA).pressed;
      if (b && !antesControle.b) {
        detonarPedido = true;
        retrato.cancelar = true;
      }
      if (x && !antesControle.x) dash = true;
      if (y && !antesControle.y) retrato.interagir = true;
      if (lb && !antesControle.lb) retrato.escanear = true;
      descerControle = lb;
      if (r3 && !antesControle.r3) retrato.lanterna = true;
      if (esquerda && !antesControle.esquerda) cicloPedido -= 1;
      if (direita && !antesControle.direita) cicloPedido += 1;
      retrato.direcional.x = (direita ? 1 : 0) - (esquerda ? 1 : 0);
      retrato.direcional.y = (botao(BOTAO.CIMA).pressed ? 1 : 0) - (botao(BOTAO.BAIXO).pressed ? 1 : 0);
      if (b || x || y || lb || r3 || esquerda || direita) retrato.dispositivo = "controle";
      antesControle.b = b;
      antesControle.x = x;
      antesControle.y = y;
      antesControle.lb = lb;
      antesControle.r3 = r3;
      antesControle.esquerda = esquerda;
      antesControle.direita = direita;
    }

    retrato.confirmar ||= pular;
    retrato.mover.x = mover.x;
    retrato.mover.y = mover.y;
    retrato.correr = correr;
    retrato.pular = pular;
    retrato.dash = dash;
    retrato.pularSegurando = pularSegurando;
    retrato.mirar = mirar;
    retrato.atirar = atirar;
    retrato.olhar.x = olharX;
    retrato.olhar.y = olharY;
    retrato.zoom = zoom;
    retrato.alternarDepuracao = depuracaoPedida;
    retrato.alternarEspectador = espectadorPedido;
    retrato.descer = teclas.has("c") || descerControle;
    retrato.agachar = agacharPedido;
    agacharPedido = false;
    retrato.zerarPlacar = zerarPedido;
    retrato.arma = armaPedida;
    retrato.trocarArma = Math.sign(cicloPedido);
    retrato.detonar = detonarPedido;
    zerarPedido = false;
    armaPedida = -1;
    cicloPedido = 0;
    detonarPedido = false;

    acumulado.olharX = 0;
    acumulado.olharY = 0;
    acumulado.zoom = 0;
    acumulado.pular = false;
    acumulado.dash = false;
    depuracaoPedida = false;
    espectadorPedido = false;
    return retrato;
  }

  return {
    lerEntrada,
    travarMouse,
    definirMenuAberto(aberto) {
      menuAberto = aberto;
      botoes = 0;
      mirandoMouse = false;
      atirandoMouse = false;
      arrastando = false;
      if (aberto && travado()) document.exitPointerLock?.();
    },
    get travado() {
      return travado();
    },
    get temControle() {
      return lerControle() !== null;
    },
  };
}
