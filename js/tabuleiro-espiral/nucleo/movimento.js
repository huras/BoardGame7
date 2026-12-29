/** Movimento no caminho da espiral: 1d3 à frente e/ou atrás. */

/**
 * @returns {1|2|3}
 */
export function rolar1d3() {
  return /** @type {1|2|3} */ (1 + Math.floor(Math.random() * 3));
}

/**
 * Destinos a exatamente `passos` no caminho (frente e trás).
 * @param {number} origem
 * @param {number} passos
 * @param {number} quantidade
 * @returns {{ frente: number | null, tras: number | null, destinos: number[] }}
 */
export function destinosNoCaminho(origem, passos, quantidade) {
  if (passos <= 0 || quantidade <= 1) {
    return { frente: null, tras: null, destinos: [] };
  }

  const frente = origem + passos < quantidade ? origem + passos : null;
  const tras = origem - passos >= 0 ? origem - passos : null;
  /** @type {number[]} */
  const destinos = [];
  if (frente != null) destinos.push(frente);
  if (tras != null && tras !== frente) destinos.push(tras);
  return { frente, tras, destinos };
}

/**
 * Subcaminho inclusivo origem → destino ao longo da espiral.
 * @param {number} origem
 * @param {number} destino
 * @returns {number[]}
 */
export function caminhoMaisCurto(origem, destino) {
  if (origem === destino) return [origem];
  /** @type {number[]} */
  const caminho = [];
  const passo = destino > origem ? 1 : -1;
  for (let i = origem; i !== destino; i += passo) caminho.push(i);
  caminho.push(destino);
  return caminho;
}

/**
 * @param {*} mapa
 * @param {number} id
 */
export function descricaoCasa(mapa, id) {
  const casa = mapa.casas[id];
  return `casa ${id + 1}/${mapa.quantidade} · anel ${casa.anel} · (${casa.x}, ${casa.z})`;
}
