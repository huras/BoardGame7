/**
 * Placar do parque de tiro no topo da tela: pontos em destaque e, embaixo, acertos, precisão e
 * sequência. Só aparece em mapa com alvos e só escreve no DOM quando o placar muda.
 * @param {HTMLElement | null} elemento `[data-placar]` com `[data-placar-pontos]` e `[data-placar-detalhe]`
 */
export function criarPlacarAlvos(elemento) {
  const elPontos = elemento?.querySelector("[data-placar-pontos]");
  const elDetalhe = elemento?.querySelector("[data-placar-detalhe]");
  let versao = -1;
  let visivel = null;

  return {
    /** @param {ReturnType<typeof import("./campo-alvos.js").criarCampoAlvos>["placar"] | null} placar */
    atualizar(placar) {
      if (!elemento) return;
      const mostrar = placar !== null;
      if (mostrar !== visivel) {
        visivel = mostrar;
        elemento.hidden = !mostrar;
        versao = -1;
      }
      if (!placar || placar.versao === versao) return;
      versao = placar.versao;
      const precisao = placar.tiros ? `${Math.round((placar.acertos / placar.tiros) * 100)}%` : "—";
      elPontos.textContent = String(placar.pontos);
      elDetalhe.textContent =
        `acertos ${placar.acertos}/${placar.tiros} · precisão ${precisao} · ` +
        `sequência ${placar.sequencia} (melhor ${placar.melhorSequencia})`;
      elPontos.dataset.multiplicador = placar.multiplicador > 1 ? `×${placar.multiplicador}` : "";
    },
  };
}
