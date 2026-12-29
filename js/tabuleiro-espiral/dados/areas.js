/**
 * Áreas por anel da espiral (ciclo de biomas do board-test-2).
 */

import { agruparImagensPorPrefixo } from "../../compartilhado/imagens-board-test-2.js";

const BASES = Object.freeze([
  { prefixo: "green_plains", nome: "Planície", cor: 0x5f9a45 },
  { prefixo: "forest", nome: "Floresta", cor: 0x2f6b3f },
  { prefixo: "desert", nome: "Deserto", cor: 0xc9a35a },
  { prefixo: null, nome: "Pedra", cor: 0x7d8594 },
  { prefixo: null, nome: "Lagoa", cor: 0x5b93c4 },
  { prefixo: null, nome: "Argila", cor: 0xb5533c },
]);

function finalizar(area, imagens) {
  const lista = imagens ?? [];
  return Object.freeze({
    id: area.prefixo ?? area.nome.toLowerCase(),
    prefixo: area.prefixo,
    nome: area.nome,
    cor: area.cor,
    imagens: lista,
    provisoria: lista.length === 0,
  });
}

/**
 * @returns {readonly object[]}
 */
export function carregarAreas() {
  const grupos = agruparImagensPorPrefixo();
  const extras = [...grupos.keys()].sort();
  const usados = new Set();

  return Object.freeze(
    BASES.map((base, indice) => {
      let prefixo = base.prefixo;
      let imagens = prefixo ? (grupos.get(prefixo) ?? []) : [];
      if (imagens.length === 0) {
        const candidato = extras.find((p) => !usados.has(p));
        if (candidato) {
          prefixo = candidato;
          imagens = grupos.get(candidato) ?? [];
          usados.add(candidato);
        }
      } else if (prefixo) {
        usados.add(prefixo);
      }
      return finalizar({ ...base, prefixo, id: prefixo ?? `anel-${indice}` }, imagens);
    }),
  );
}

/**
 * @param {readonly object[]} areas
 * @param {number} anel
 */
export function areaDoAnel(areas, anel) {
  return areas[anel % areas.length];
}
