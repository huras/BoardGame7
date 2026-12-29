/** Tecla de interagir por dispositivo. */
const TECLA = { teclado: "E", controle: "Y" };

/**
 * Aviso de interação embaixo da mira: "[E] Hackear painel". Bloqueado (falta a capacidade),
 * mostra o motivo sem a tecla. Só escreve no DOM quando muda.
 * @param {HTMLElement | null} pai
 */
export function criarHudInteracao(pai) {
  const elemento = document.createElement("div");
  elemento.className = "terceira-pessoa__interacao";
  elemento.hidden = true;
  elemento.setAttribute("role", "status");
  const tecla = document.createElement("kbd");
  tecla.className = "terceira-pessoa__interacao-tecla";
  const texto = document.createElement("span");
  texto.className = "terceira-pessoa__interacao-texto";
  elemento.append(tecla, texto);
  pai?.append(elemento);

  let chave = null;

  /**
   * @param {import("./campo-interacao.js").Escolha | null} escolha
   * @param {"teclado" | "controle"} dispositivo
   */
  function atualizar(escolha, dispositivo) {
    const nova = escolha ? `${escolha.item.id}|${escolha.bloqueado}|${escolha.item.rotulo}|${dispositivo}` : null;
    if (nova === chave) return;
    chave = nova;
    elemento.hidden = !escolha;
    if (!escolha) return;
    elemento.toggleAttribute("data-bloqueado", escolha.bloqueado);
    tecla.hidden = escolha.bloqueado;
    tecla.textContent = TECLA[dispositivo] ?? TECLA.teclado;
    texto.textContent = escolha.bloqueado ? escolha.motivo : escolha.item.rotulo;
  }

  return {
    atualizar,
    esconder() {
      atualizar(null, "teclado");
    },
    liberar() {
      elemento.remove();
    },
  };
}
