/** Movimento no grafo: 1d3 e destinos à distância exata. */

/**
 * @returns {1|2|3}
 */
export function rolar1d3() {
  return /** @type {1|2|3} */ (1 + Math.floor(Math.random() * 3));
}

/**
 * Casas alcançáveis em exatamente `passos` passos (BFS).
 * @param {*} mapa
 * @param {number} origem
 * @param {number} passos
 * @returns {number[]}
 */
export function destinosADistancia(mapa, origem, passos) {
  if (passos <= 0) return [];

  const dist = new Int16Array(mapa.casas.length).fill(-1);
  /** @type {number[]} */
  const fila = [origem];
  dist[origem] = 0;
  /** @type {number[]} */
  const achados = [];

  let inicio = 0;
  while (inicio < fila.length) {
    const atual = fila[inicio++];
    const d = dist[atual];
    if (d === passos) {
      achados.push(atual);
      continue;
    }
    if (d > passos) continue;

    for (const viz of mapa.vizinhos[atual]) {
      if (dist[viz] !== -1) continue;
      dist[viz] = d + 1;
      if (d + 1 <= passos) fila.push(viz);
    }
  }

  return achados;
}

/**
 * Caminho mais curto (BFS) de origem → destino. Inclui as duas pontas.
 * @param {*} mapa
 * @param {number} origem
 * @param {number} destino
 * @returns {number[]}
 */
export function caminhoMaisCurto(mapa, origem, destino) {
  if (origem === destino) return [origem];

  const anterior = new Int32Array(mapa.casas.length).fill(-1);
  const fila = [origem];
  anterior[origem] = origem;
  let inicio = 0;

  while (inicio < fila.length) {
    const atual = fila[inicio++];
    if (atual === destino) break;
    for (const viz of mapa.vizinhos[atual]) {
      if (anterior[viz] !== -1) continue;
      anterior[viz] = atual;
      fila.push(viz);
    }
  }

  if (anterior[destino] === -1) return [];

  /** @type {number[]} */
  const caminho = [];
  let cursor = destino;
  while (cursor !== origem) {
    caminho.push(cursor);
    cursor = anterior[cursor];
  }
  caminho.push(origem);
  caminho.reverse();
  return caminho;
}

/**
 * @param {*} mapa
 * @param {number} id
 */
export function descricaoCasa(mapa, id) {
  const casa = mapa.casas[id];
  if (casa.tipo === "ponte") {
    const [a, b] = casa.aneisLigados;
    return `caminho entre anéis ${a + 1} e ${b + 1}`;
  }
  return `anel ${casa.anel + 1}, célula (${casa.x}, ${casa.z})`;
}
