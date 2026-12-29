import { agruparImagensPorPrefixo } from "../../compartilhado/imagens-board-test-2.js";

/**
 * Biomas do mapa. As imagens vêm de `board-test-2/<prefixo>_<n>.jpg`.
 * `relevo` soma à altura da casa (negativo afunda, positivo ergue).
 * `substituto` indica qual bioma empresta as imagens enquanto o próprio
 * ainda não tem nenhuma; sem imagens em toda a cadeia, usa textura provisória.
 */
export const BIOMAS = Object.freeze([
  { id: "mar", prefixo: "sea", nome: "Mar", cor: 0x1f5f8f, agua: true, relevo: -0.1 },
  { id: "lago", prefixo: "lake", nome: "Lago", cor: 0x3f8fbf, agua: true, relevo: -0.06 },
  { id: "costa", prefixo: "coast", nome: "Costa", cor: 0xb8a88a, relevo: 0.0 },
  { id: "planicie", prefixo: "green_plains", nome: "Planície", cor: 0x5f9a45, relevo: 0.02 },
  { id: "floresta", prefixo: "forest", nome: "Floresta", cor: 0x2f6b3f, relevo: 0.04 },
  { id: "deserto", prefixo: "desert", nome: "Deserto", cor: 0xc9a35a, relevo: 0.02 },
  { id: "montanha", prefixo: "mountains", nome: "Montanha", cor: 0x7d8594, relevo: 0.22 },
  { id: "colina", prefixo: "hills", nome: "Colina", cor: 0x8a9a4a, relevo: 0.1, substituto: "planicie" },
  { id: "savana", prefixo: "savanna", nome: "Savana", cor: 0xb59a48, relevo: 0.02, substituto: "planicie" },
  { id: "selva", prefixo: "jungle", nome: "Selva", cor: 0x1f7a4a, relevo: 0.05, substituto: "floresta" },
  { id: "pantano", prefixo: "swamp", nome: "Pântano", cor: 0x4f5f3a, relevo: -0.02, substituto: "floresta" },
  { id: "tundra", prefixo: "tundra", nome: "Tundra", cor: 0x9aa89a, relevo: 0.03, substituto: "montanha" },
  { id: "neve", prefixo: "snow", nome: "Neve", cor: 0xe6eef5, relevo: 0.05, substituto: "montanha" },
]);

const POR_ID = new Map(BIOMAS.map((bioma) => [bioma.id, bioma]));

export function biomaPorId(id) {
  return POR_ID.get(id);
}

/**
 * Catalogo pronto para o mapa: cada bioma com as imagens próprias ou, na falta
 * delas, as do substituto. `emprestado` marca as que usam o substituto e
 * `provisorio` marca as que não têm imagem alguma.
 */
export function montarCatalogoDeBiomas() {
  const grupos = agruparImagensPorPrefixo();

  function resolver(bioma, visitados = new Set()) {
    const proprias = grupos.get(bioma.prefixo) ?? [];
    if (proprias.length > 0) return { imagens: proprias, emprestado: false };
    if (!bioma.substituto || visitados.has(bioma.id)) return { imagens: [], emprestado: false };
    visitados.add(bioma.id);
    const substituto = resolver(POR_ID.get(bioma.substituto), visitados);
    return { imagens: substituto.imagens, emprestado: substituto.imagens.length > 0 };
  }

  return new Map(
    BIOMAS.map((bioma) => {
      const { imagens, emprestado } = resolver(bioma);
      return [bioma.id, { ...bioma, imagens, emprestado, provisorio: imagens.length === 0 }];
    })
  );
}
