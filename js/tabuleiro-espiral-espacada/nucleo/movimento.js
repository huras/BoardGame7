/** Movimento no grafo unificado (espiral + portais + dungeons), com quique nas pontas. */

/**
 * Dado de movimento (1dN).
 * @param {number} faces
 * @param {() => number} [aleatorio]
 */
export function rolarMovimento(faces, aleatorio = Math.random) {
  const n = Math.max(1, Math.floor(faces));
  return 1 + Math.min(n - 1, Math.floor(aleatorio() * n));
}

/**
 * Grafo só com as casas aceitas (arestas para fora somem). Serve a
 * `rotasComQuique`: a ponta do subgrafo vira ponta do caminho.
 * @param {{ casas: object[], vizinhos: number[][] }} mapa
 * @param {(casa: object) => boolean} aceita
 * @returns {{ vizinhos: number[][] }}
 */
export function subgrafoDeCasas(mapa, aceita) {
  const dentro = mapa.casas.map((casa) => Boolean(casa) && aceita(casa));
  const vizinhos = mapa.casas.map((_, id) =>
    dentro[id] ? (mapa.vizinhos[id] ?? []).filter((v) => dentro[v]) : [],
  );
  return { vizinhos };
}

/**
 * Andadas de exatamente `passos` escolhendo um lado e quicando nas pontas
 * (quando não há saída além do caminho de volta). Em bifurcação, explora todas as frentes.
 * @param {*} mapa
 * @param {number} origem
 * @param {number} passos
 * @returns {{ destino: number, caminho: number[] }[]}
 */
export function rotasComQuique(mapa, origem, passos) {
  if (passos <= 0) return [];

  /** @type {Map<number, number[]>} */
  const porDestino = new Map();

  /**
   * @param {number} atual
   * @param {number | null} anterior
   * @param {number} restam
   * @param {number[]} caminho
   */
  function andar(atual, anterior, restam, caminho) {
    if (restam === 0) {
      if (!porDestino.has(atual)) {
        porDestino.set(atual, caminho.slice());
      }
      return;
    }

    const viz = mapa.vizinhos[atual] ?? [];
    let frentes = viz.filter((v) => v !== anterior);
    // Ponta do caminho: volta contando o restante dos passos
    if (frentes.length === 0 && anterior != null) {
      frentes = [anterior];
    }

    for (const prox of frentes) {
      caminho.push(prox);
      andar(prox, atual, restam - 1, caminho);
      caminho.pop();
    }
  }

  andar(origem, null, passos, [origem]);

  return [...porDestino.entries()].map(([destino, caminho]) => ({
    destino,
    caminho,
  }));
}

/**
 * Destinos a exatamente `passos`, permitindo ir até a ponta e voltar.
 * @param {*} mapa
 * @param {number} origem
 * @param {number} passos
 * @returns {number[]}
 */
export function destinosADistancia(mapa, origem, passos) {
  return rotasComQuique(mapa, origem, passos).map((r) => r.destino);
}

/**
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
  let i = 0;
  while (i < fila.length) {
    const atual = fila[i++];
    if (atual === destino) break;
    for (const viz of mapa.vizinhos[atual] ?? []) {
      if (anterior[viz] !== -1) continue;
      anterior[viz] = atual;
      fila.push(viz);
    }
  }
  if (anterior[destino] === -1) return [];
  /** @type {number[]} */
  const caminho = [];
  let c = destino;
  while (c !== origem) {
    caminho.push(c);
    c = anterior[c];
  }
  caminho.push(origem);
  caminho.reverse();
  return caminho;
}

/**
 * True se o trecho cruza de xz ↔ yz.
 * @param {*} mapa
 * @param {number} a
 * @param {number} b
 */
export function cruzaPortal(mapa, a, b) {
  const ca = mapa.casas[a];
  const cb = mapa.casas[b];
  if (!ca || !cb) return false;
  return ca.plano !== cb.plano;
}

/**
 * @param {*} mapa
 * @param {number} id
 */
export function descricaoCasa(mapa, id) {
  const casa = mapa.casas[id];
  if (!casa) return `casa ${id}`;
  if (casa.portal) {
    return `portal ${casa.portal} · casa ${casa.indice + 1}`;
  }
  if (casa.plano === "chanfro" || casa.chanfro || casa.botaoEntrada) {
    return `entrada ${casa.dungeonTipo ?? "portal"} (botão)`;
  }
  if (casa.plano !== "xz") {
    return `${casa.dungeonTipo ?? "dungeon"} · degrau ${
      (casa.indiceLocal ?? 0) + 1
    }`;
  }
  if (casa.bioma === "savannah") {
    return `savannah ${casa.savannahIndice} · casa ${casa.indice + 1}/${
      mapa.quantidadePrincipal
    }`;
  }
  return `sobresolo · casa ${casa.indice + 1}/${mapa.quantidadePrincipal}`;
}

/**
 * @param {*} mapa
 * @param {number} id
 */
export function nomePlano(mapa, id) {
  const casa = mapa.casas[id];
  if (!casa) return "Sobresolo";
  if (casa.plano !== "xz") {
    if (casa.dungeonTipo === "vila") return "Vila";
    if (casa.dungeonTipo === "caverna") return "Caverna";
    return "Subsolo";
  }
  if (casa.bioma === "savannah") return "Savannah";
  return "Sobresolo";
}
