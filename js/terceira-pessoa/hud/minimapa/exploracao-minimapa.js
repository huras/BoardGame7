/**
 * Névoa do minimapa: salas visitadas e as reveladas (visitadas + vizinhas delas, que aparecem só
 * como sugestão). `versao` sobe a cada mudança: o desenho refaz os caminhos em cache só então.
 * @param {Map<string, Set<string>>} vizinhas
 */
export function criarExploracao(vizinhas) {
  const visitadas = new Set();
  const reveladas = new Set();
  let versao = 0;

  /** Marca a sala como visitada; devolve se era nova. */
  function visitar(id) {
    if (id === null || visitadas.has(id)) return false;
    visitadas.add(id);
    reveladas.add(id);
    for (const v of vizinhas.get(id) ?? []) reveladas.add(v);
    versao += 1;
    return true;
  }

  function reiniciar() {
    visitadas.clear();
    reveladas.clear();
    versao += 1;
  }

  return {
    visitar,
    reiniciar,
    visitadas,
    reveladas,
    get versao() {
      return versao;
    },
  };
}
