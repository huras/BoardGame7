/**
 * Estado de teclas WASD + setas.
 * Batalha: pan de câmera. Exploração: locomoção do herói (relativo ao yaw).
 * Hot path sem alloc: vetor reutilizado.
 */
export function criarTecladoCamera() {
  /** @type {Set<string>} */
  const pressionadas = new Set();
  const eixos = { frente: 0, lado: 0 };

  function normalizarCodigo(codigo) {
    switch (codigo) {
      case "KeyW":
      case "ArrowUp":
        return "frente+";
      case "KeyS":
      case "ArrowDown":
        return "frente-";
      case "KeyD":
      case "ArrowRight":
        return "lado+";
      case "KeyA":
      case "ArrowLeft":
        return "lado-";
      default:
        return null;
    }
  }

  function ehTeclaPan(codigo) {
    return normalizarCodigo(codigo) != null;
  }

  /**
   * @param {KeyboardEvent} ev
   * @param {{ ativo?: boolean }} [opcoes]
   */
  function emKeyDown(ev, opcoes = {}) {
    if (!opcoes.ativo) return false;
    if (ev.repeat) return ehTeclaPan(ev.code);
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return false;
    const alvo = /** @type {HTMLElement | null} */ (ev.target);
    if (
      alvo &&
      (alvo.tagName === "INPUT" ||
        alvo.tagName === "TEXTAREA" ||
        alvo.isContentEditable)
    ) {
      return false;
    }
    const eixo = normalizarCodigo(ev.code);
    if (!eixo) return false;
    pressionadas.add(eixo);
    ev.preventDefault();
    return true;
  }

  /**
   * @param {KeyboardEvent} ev
   */
  function emKeyUp(ev) {
    const eixo = normalizarCodigo(ev.code);
    if (!eixo) return false;
    pressionadas.delete(eixo);
    return true;
  }

  function limpar() {
    pressionadas.clear();
  }

  /**
   * @returns {{ frente: number, lado: number }}
   */
  function lerEixos() {
    eixos.frente =
      (pressionadas.has("frente+") ? 1 : 0) -
      (pressionadas.has("frente-") ? 1 : 0);
    eixos.lado =
      (pressionadas.has("lado+") ? 1 : 0) - (pressionadas.has("lado-") ? 1 : 0);
    return eixos;
  }

  function temMovimento() {
    const e = lerEixos();
    return e.frente !== 0 || e.lado !== 0;
  }

  return {
    emKeyDown,
    emKeyUp,
    limpar,
    lerEixos,
    temMovimento,
    ehTeclaPan,
  };
}
