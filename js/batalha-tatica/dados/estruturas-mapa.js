import { criarUnidade } from "./unidades.js";

/**
 * Uma unidade-estrutura por tile de muro (paliçada atacável).
 * @param {{ celulas: { x: number, y: number, terrenoId: string }[] }} mapa
 * @returns {object[]}
 */
export function criarUnidadesPalicada(mapa) {
  const unidades = [];
  let i = 0;
  for (const cel of mapa.celulas || []) {
    if (cel.terrenoId !== "muro") continue;
    unidades.push(
      criarUnidade({
        id: `estrutura-palicada-${i++}`,
        nome: "Paliçada",
        equipe: "aliado",
        classe: "palicada",
        x: cel.x,
        y: cel.y,
        estrutura: true,
        capturavel: false,
        sprite: null,
      }),
    );
  }
  return unidades;
}
