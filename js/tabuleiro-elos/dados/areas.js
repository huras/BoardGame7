/**
 * Nove biomas (um por anel) + área neutra das pontes.
 * Imagens: `board-test-2` por prefixo; faltantes viram provisórias.
 */

import { agruparImagensPorPrefixo } from "../../compartilhado/imagens-board-test-2.js";

const ANEIS_FIXOS = Object.freeze([
  { prefixo: "green_plains", nome: "Planície verde", cor: 0x5f9a45 },
  { prefixo: "forest", nome: "Floresta", cor: 0x2f6b3f },
  { prefixo: "desert", nome: "Deserto", cor: 0xc9a35a },
  { prefixo: null, nome: "Pedra cinza", cor: 0x7d8594 },
  { prefixo: null, nome: "Lagoa", cor: 0x5b93c4 },
  { prefixo: null, nome: "Argila", cor: 0xb5533c },
  { prefixo: null, nome: "Lavanda", cor: 0x8a5fb0 },
  { prefixo: null, nome: "Oásis", cor: 0x4fa59b },
  { prefixo: null, nome: "Florada", cor: 0xc4709a },
]);

const CAMINHO = Object.freeze({
  id: "caminho",
  prefixo: null,
  nome: "Caminho",
  cor: 0x9a8f7a,
});

function finalizarArea(area, imagens) {
  const lista = imagens ?? [];
  return Object.freeze({
    id: area.id ?? area.prefixo ?? area.nome.toLowerCase().replaceAll(" ", "-"),
    prefixo: area.prefixo,
    nome: area.nome,
    cor: area.cor,
    imagens: lista,
    provisoria: lista.length === 0,
  });
}

/**
 * @returns {{ aneis: readonly object[], caminho: object }}
 */
export function carregarAreas() {
  const grupos = agruparImagensPorPrefixo();
  const usados = new Set();
  const extras = [...grupos.keys()].sort();

  const aneis = ANEIS_FIXOS.map((fixo, indice) => {
    let prefixo = fixo.prefixo;
    let imagens = prefixo ? (grupos.get(prefixo) ?? []) : [];

    if (imagens.length === 0) {
      const candidato = extras.find((p) => !usados.has(p) && p !== fixo.prefixo);
      if (candidato) {
        prefixo = candidato;
        imagens = grupos.get(candidato) ?? [];
        usados.add(candidato);
      }
    } else if (prefixo) {
      usados.add(prefixo);
    }

    return finalizarArea(
      {
        ...fixo,
        prefixo,
        id: prefixo ?? `anel-${indice}`,
      },
      imagens,
    );
  });

  return Object.freeze({
    aneis: Object.freeze(aneis),
    caminho: finalizarArea(CAMINHO, []),
  });
}
