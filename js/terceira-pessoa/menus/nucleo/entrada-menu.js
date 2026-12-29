import { criarRepetidor } from "./repetidor.js";

const TECLAS = {
  ArrowUp: "cima",
  KeyW: "cima",
  ArrowDown: "baixo",
  KeyS: "baixo",
  ArrowLeft: "esquerda",
  KeyA: "esquerda",
  ArrowRight: "direita",
  KeyD: "direita",
  Enter: "confirmar",
  NumpadEnter: "confirmar",
  Space: "confirmar",
  Escape: "voltar",
  Backspace: "voltar",
};
const DIRECOES = new Set(["cima", "baixo", "esquerda", "direita"]);

/**
 * Teclado e controle traduzidos em comandos do menu. O ponteiro é tratado pela interface.
 * @param {(comando: string) => void} aoComando
 */
export function criarEntradaMenu(aoComando) {
  const repetidor = criarRepetidor();
  const seguradas = [];
  let botoesAntes = [];

  const aoDescer = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Controles de formulário fora do menu cuidam das próprias teclas.
    if (e.target instanceof HTMLSelectElement) return;
    const comando = TECLAS[e.code];
    if (comando) e.preventDefault();
    if (e.repeat) return;
    if (comando && DIRECOES.has(comando)) {
      seguradas.push(comando);
      const disparo = repetidor.atualizar(comando, 0);
      if (disparo) aoComando(disparo);
      return;
    }
    aoComando(comando ?? "qualquer");
  };
  const aoSubir = (e) => {
    const i = seguradas.indexOf(TECLAS[e.code]);
    if (i >= 0) seguradas.splice(i, 1);
  };
  const aoPerderFoco = () => {
    seguradas.length = 0;
  };
  window.addEventListener("keydown", aoDescer);
  window.addEventListener("keyup", aoSubir);
  window.addEventListener("blur", aoPerderFoco);

  function lerControle() {
    const pads = navigator.getGamepads?.() ?? [];
    const pad = [...pads].find((p) => p?.connected);
    if (!pad) return null;
    const b = pad.buttons.map((x) => x.pressed);
    const apertou = (i) => b[i] && !botoesAntes[i];
    if (apertou(0) || apertou(9)) aoComando("confirmar");
    else if (apertou(1) || apertou(8)) aoComando("voltar");
    else if (b.some((v, i) => v && !botoesAntes[i] && (i < 12 || i > 15))) aoComando("qualquer");
    botoesAntes = b;
    const [x = 0, y = 0] = pad.axes;
    if (b[12] || y < -0.55) return "cima";
    if (b[13] || y > 0.55) return "baixo";
    if (b[14] || x < -0.55) return "esquerda";
    if (b[15] || x > 0.55) return "direita";
    return null;
  }

  return {
    atualizar(dt) {
      const direcao = lerControle() ?? seguradas[seguradas.length - 1] ?? null;
      const disparo = repetidor.atualizar(direcao, dt);
      if (disparo) aoComando(disparo);
    },
    liberar() {
      window.removeEventListener("keydown", aoDescer);
      window.removeEventListener("keyup", aoSubir);
      window.removeEventListener("blur", aoPerderFoco);
    },
  };
}
