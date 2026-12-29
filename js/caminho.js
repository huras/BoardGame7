import { lerCoordenadas } from "./peca-jogador.js";

const DIRECOES = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function obterVizinhos(idEspaco, existeId) {
  const coord = lerCoordenadas(idEspaco);
  if (!coord) return [];
  return DIRECOES.map(
    ([dl, dc]) => `L${coord.linha + dl}-C${coord.coluna + dc}`
  ).filter((id) => existeId(id));
}

/** @returns {Map<string, number>} */
export function obterDistancias(origemId, maxPassos, existeId) {
  const distancias = new Map();
  if (!origemId || maxPassos < 0 || !existeId(origemId)) return distancias;

  const fila = [origemId];
  distancias.set(origemId, 0);

  while (fila.length > 0) {
    const atual = fila.shift();
    const dist = distancias.get(atual);
    if (dist >= maxPassos) continue;

    for (const vizinho of obterVizinhos(atual, existeId)) {
      if (distancias.has(vizinho)) continue;
      distancias.set(vizinho, dist + 1);
      fila.push(vizinho);
    }
  }

  return distancias;
}

export function obterIdsAlcancaveis(origemId, maxPassos, existeId) {
  const distancias = obterDistancias(origemId, maxPassos, existeId);
  distancias.delete(origemId);
  return [...distancias.keys()];
}

/** Shortest path steps from origin to destination (destination included). */
export function obterCaminho(origemId, destinoId, maxPassos, existeId) {
  if (!origemId || !destinoId || origemId === destinoId) return [];

  const pais = new Map();
  const distancias = new Map([[origemId, 0]]);
  const fila = [origemId];

  while (fila.length > 0) {
    const atual = fila.shift();
    const dist = distancias.get(atual);
    if (atual === destinoId) break;
    if (dist >= maxPassos) continue;

    for (const vizinho of obterVizinhos(atual, existeId)) {
      if (distancias.has(vizinho)) continue;
      distancias.set(vizinho, dist + 1);
      pais.set(vizinho, atual);
      fila.push(vizinho);
    }
  }

  if (!distancias.has(destinoId)) return [];

  const caminho = [];
  for (let cursor = destinoId; cursor !== origemId; cursor = pais.get(cursor)) {
    if (!cursor) return [];
    caminho.push(cursor);
  }
  caminho.reverse();
  return caminho;
}
