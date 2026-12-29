/**
 * Imagens da pasta `board-test-2`, nomeadas `<prefixo>_<numero>.jpg`.
 * Arquivos novos na pasta são detectados pelo Vite sem mudar o código.
 * Variante `<prefixo>_<numero>_VN.jpg` (16:9) vira `fundoVnUrl` da imagem quadrada.
 */

const ARQUIVOS = import.meta.glob(
  "/assets/fire-emblem/cat-womans/board-test-2/*.{jpg,jpeg,png,webp}",
  { eager: true, query: "?url", import: "default" }
);

const PADRAO_ARQUIVO = /\/([^/]+?)_(\d+)\.[a-z]+$/i;
const PADRAO_VN = /\/([^/]+?_\d+)_VN\.[a-z]+$/i;
const PADRAO_CHAVE = /\/([^/]+?_\d+)\.[a-z]+$/i;

/**
 * Chave do arquivo (ex.: "savanna_1") → URL da variante visual novel.
 * Resolvido pelo caminho de origem, nunca pela URL (que ganha hash no build).
 * @returns {Map<string, string>}
 */
function mapearFundosVn() {
  const fundos = new Map();
  for (const [caminho, url] of Object.entries(ARQUIVOS)) {
    const encontrado = PADRAO_VN.exec(caminho);
    if (encontrado) fundos.set(encontrado[1], url);
  }
  return fundos;
}

/** Map prefixo -> lista de { id, url, fundoVnUrl } ordenada pelo número do arquivo. */
export function agruparImagensPorPrefixo() {
  const fundosVn = mapearFundosVn();
  const grupos = new Map();
  for (const [caminho, url] of Object.entries(ARQUIVOS)) {
    const encontrado = PADRAO_ARQUIVO.exec(caminho);
    if (!encontrado) continue;
    const [, prefixo, numero] = encontrado;
    const chave = PADRAO_CHAVE.exec(caminho)?.[1] ?? null;
    if (!grupos.has(prefixo)) grupos.set(prefixo, []);
    grupos.get(prefixo).push({
      numero: Number(numero),
      url,
      fundoVnUrl: (chave && fundosVn.get(chave)) ?? null,
    });
  }
  for (const [prefixo, imagens] of grupos) {
    imagens.sort((a, b) => a.numero - b.numero);
    grupos.set(
      prefixo,
      imagens.map(({ url, fundoVnUrl }) => ({ id: url, url, fundoVnUrl }))
    );
  }
  return grupos;
}
