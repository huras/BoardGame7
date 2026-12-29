/** Cheio e no chão por este tempo (s), o medidor some. */
const ESCONDER_CHEIO = 0.8;

/**
 * Medidor do combustível da flutuação, embaixo da mira. Só existe para corpos com flutuação;
 * aparece ao gastar, acende flutuando, pisca vazio e some cheio no chão.
 * @param {HTMLElement | null} pai
 */
export function criarHudCombustivel(pai) {
  const elemento = document.createElement("div");
  elemento.className = "terceira-pessoa__combustivel";
  elemento.hidden = true;
  elemento.setAttribute("role", "meter");
  elemento.setAttribute("aria-label", "Combustível da flutuação");
  elemento.setAttribute("aria-valuemin", "0");
  elemento.setAttribute("aria-valuemax", "100");
  const nivel = document.createElement("div");
  nivel.className = "terceira-pessoa__combustivel-nivel";
  elemento.append(nivel);
  pai?.append(elemento);

  let cheioHa = Infinity;
  let ultimoValor = -1;
  const estado = { existe: false, ativo: null, vazio: null, visivel: null };

  function marcar(chave, valor, aplicar) {
    if (estado[chave] === valor) return;
    estado[chave] = valor;
    aplicar(valor);
  }

  /** @param {{ flutua: boolean, apoiado: boolean, pulo: { fase: string, combustivel: number } }} mov */
  function atualizar(mov) {
    marcar("existe", mov.flutua, (v) => {
      elemento.hidden = !v;
    });
    if (!mov.flutua) return;
    const valor = Math.round(mov.pulo.combustivel * 100);
    if (valor !== ultimoValor) {
      ultimoValor = valor;
      elemento.style.setProperty("--nivel", String(mov.pulo.combustivel));
      elemento.setAttribute("aria-valuenow", String(valor));
    }
    const cheio = valor >= 100;
    cheioHa = cheio && mov.apoiado ? (cheioHa === Infinity ? performance.now() : cheioHa) : Infinity;
    const visivel = !cheio || !mov.apoiado || performance.now() - cheioHa < ESCONDER_CHEIO * 1000;
    marcar("visivel", visivel, (v) => elemento.toggleAttribute("data-visivel", v));
    marcar("ativo", mov.pulo.fase === "flutuando", (v) => elemento.toggleAttribute("data-ativo", v));
    marcar("vazio", valor <= 0, (v) => elemento.toggleAttribute("data-vazio", v));
  }

  return {
    atualizar,
    liberar() {
      elemento.remove();
    },
  };
}
