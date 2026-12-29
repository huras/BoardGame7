/**
 * Áreas do tabuleiro, do anel externo para o central.
 *
 * As imagens vêm da pasta `board-test-2`, nomeadas `<prefixo>_<numero>.jpg`.
 * Os três primeiros anéis têm prefixo fixo. Prefixos novos que aparecerem na
 * pasta viram os próximos anéis (em ordem alfabética); se faltar área para um
 * tabuleiro maior, o anel recebe uma área provisória sem imagens.
 */

import { agruparImagensPorPrefixo } from "../../compartilhado/imagens-board-test-2.js";

const AREAS_FIXAS = Object.freeze([
  { prefixo: "green_plains", nome: "Planície verde", cor: 0x5f9a45 },
  { prefixo: "forest", nome: "Floresta", cor: 0x2f6b3f },
  { prefixo: "desert", nome: "Deserto", cor: 0xc9a35a },
]);

const CORES_EXTRAS = Object.freeze([
  0x7d8594, 0x5b93c4, 0xb5533c, 0x8a5fb0, 0x4fa59b, 0xc4709a, 0x9c8f3f, 0x6b6f3a,
]);

function nomeLegivel(prefixo) {
  const texto = prefixo.replaceAll("_", " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function montarCatalogo() {
  const grupos = agruparImagensPorPrefixo();
  const fixos = new Set(AREAS_FIXAS.map((area) => area.prefixo));
  const extras = [...grupos.keys()].filter((prefixo) => !fixos.has(prefixo)).sort();

  const catalogo = AREAS_FIXAS.map((area) => ({ ...area }));
  extras.forEach((prefixo, indice) => {
    catalogo.push({
      prefixo,
      nome: nomeLegivel(prefixo),
      cor: CORES_EXTRAS[indice % CORES_EXTRAS.length],
    });
  });

  return catalogo.map((area) => ({
    ...area,
    imagens: grupos.get(area.prefixo) ?? [],
  }));
}

const CATALOGO = Object.freeze(montarCatalogo());

/**
 * Área de cada anel (índice 0 = anel externo). Anéis além do catálogo
 * recebem uma área provisória, sem imagens.
 */
export function areasPorAnel(quantidade) {
  return Array.from({ length: quantidade }, (_, anel) => {
    const area = CATALOGO[anel];
    if (area) return { id: area.prefixo, ...area, provisoria: area.imagens.length === 0 };

    const extra = anel - CATALOGO.length;
    return {
      id: `nova-area-${anel + 1}`,
      prefixo: null,
      nome: `Nova área ${anel + 1}`,
      cor: CORES_EXTRAS[(CATALOGO.length + extra) % CORES_EXTRAS.length],
      imagens: [],
      provisoria: true,
    };
  });
}
