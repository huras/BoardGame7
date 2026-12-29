const PASTA_CENARIOS = "assets/fire-emblem/cat-womans/board-test-2";

const ARQUIVOS_CENARIOS = [
  "grok-image-0de8d794-367a-4642-9f61-f13688103805.jpg",
  "grok-image-3ee78dcd-f5c0-4653-ab34-ca10d5559bcc.jpg",
  "grok-image-4a08ed71-affe-4fbb-a903-a6a3c9d6d05f.jpg",
  "grok-image-54ad6fe6-08f3-4a34-8d76-3945632594de.jpg",
  "grok-image-5d8b52da-de81-4827-82a0-a8597405355a.jpg",
  "grok-image-64bce63b-7d95-4aab-9c00-bb328e6fb4db.jpg",
  "grok-image-bb641217-8f35-4827-a5a0-c7f0ac206205.jpg",
  "grok-image-d2f23efb-3ddc-4626-b466-4de3f5223599.jpg",
];

/** Cenários disponíveis, na ordem fixa dos arquivos (o sorteio é feito depois). */
export const CENARIOS = Object.freeze(
  ARQUIVOS_CENARIOS.map((arquivo, indice) =>
    Object.freeze({
      id: `cenario-${indice + 1}`,
      numero: indice + 1,
      descricao: `Cenário ${indice + 1}`,
      url: `${PASTA_CENARIOS}/${encodeURIComponent(arquivo)}`,
    })
  )
);
