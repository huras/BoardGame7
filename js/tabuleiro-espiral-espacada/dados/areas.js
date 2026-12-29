import { agruparImagensPorPrefixo } from "../../compartilhado/imagens-board-test-2.js";

const BASES = Object.freeze([
  { prefixo: "green_plains", nome: "Planície", cor: 0x5f9a45 },
  { prefixo: "forest", nome: "Floresta", cor: 0x2f6b3f },
  { prefixo: "desert", nome: "Deserto", cor: 0xc9a35a },
  { prefixo: null, nome: "Pedra", cor: 0x7d8594 },
  { prefixo: null, nome: "Lagoa", cor: 0x5b93c4 },
  { prefixo: null, nome: "Argila", cor: 0xb5533c },
]);

const ESPECIAIS = Object.freeze({
  caverna: Object.freeze({
    id: "caverna",
    nome: "Caverna",
    cor: 0x4a3a55,
    prefixo: null,
  }),
  vila: Object.freeze({
    id: "vila",
    nome: "Vila",
    cor: 0xb8864a,
    prefixo: null,
  }),
  dungeon: Object.freeze({
    id: "dungeon",
    nome: "Subsolo",
    cor: 0x3d4a5c,
    prefixo: null,
  }),
  savannah: Object.freeze({
    id: "savannah",
    nome: "Savannah",
    cor: 0xc4a35a,
    prefixo: "savanna",
  }),
});

function finalizar(area, imagens) {
  const lista = imagens ?? [];
  return Object.freeze({
    id: area.id ?? area.prefixo ?? area.nome.toLowerCase(),
    prefixo: area.prefixo ?? null,
    nome: area.nome,
    cor: area.cor,
    imagens: lista,
    provisoria: lista.length === 0,
  });
}

export function carregarAreas() {
  const grupos = agruparImagensPorPrefixo();
  const extras = [...grupos.keys()].sort();
  /** Reserva savanna para as 8 primeiras casas — não entra no rodízio dos anéis. */
  const usados = new Set(["savanna"]);
  const imgsSavanna = grupos.get("savanna") ?? [];

  const aneis = Object.freeze(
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

  return Object.freeze({
    aneis,
    caverna: finalizar(ESPECIAIS.caverna, []),
    vila: finalizar(ESPECIAIS.vila, []),
    dungeon: finalizar(ESPECIAIS.dungeon, []),
    savannah: finalizar(ESPECIAIS.savannah, imgsSavanna),
  });
}

export function areaDoAnel(areas, anel) {
  return areas.aneis[anel % areas.aneis.length];
}

/**
 * @param {*} areas
 * @param {number} savannahIndice 1..4
 */
export function imagemSavannah(areas, savannahIndice) {
  const lista = areas.savannah?.imagens ?? [];
  const i = Math.max(1, Math.round(savannahIndice)) - 1;
  return lista[i] ?? lista[0] ?? null;
}
