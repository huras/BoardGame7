/**
 * Builds board spaces from the active scenario size.
 * Uniform tile tint — the board art carries the visual, not banded terrain colors.
 * Optional `forma: "cruz"` keeps only the center row + center column walkable
 * (void corners stay in the grid for layout, marked `ativo: false`).
 */
const TERRENO_PADRAO = {
  id: "planicie",
  nome: "Savannah Plain",
  descricao: "Dry grass and dust under twilight. Easy footing.",
  movimento: 1,
  cobertura: "Open",
};

const TERRENO_SELVA = {
  id: "selva",
  nome: "Trilha da Selva",
  descricao: "Raízes úmidas e névoa sobre o abismo. Passo firme ou queda longa.",
  movimento: 1,
  cobertura: "Dense",
};

export function criarId(linha, coluna) {
  return `L${linha}-C${coluna}`;
}

/** @param {{ forma?: string, linhas: number, colunas: number }} cenario */
export function espacoAtivoNaForma(cenario, linha, coluna) {
  if (cenario?.forma !== "cruz") return true;
  const midL = Math.floor((Number(cenario.linhas) || 1) / 2);
  const midC = Math.floor((Number(cenario.colunas) || 1) / 2);
  return linha === midL || coluna === midC;
}

function terrenoDoCenario(cenario) {
  if (cenario?.bioma === "selva" || cenario?.forma === "cruz") {
    return TERRENO_SELVA;
  }
  return TERRENO_PADRAO;
}

export function montarEspacosDoCenario(cenario) {
  const colunas = cenario.colunas;
  const linhas = cenario.linhas;
  const terreno = terrenoDoCenario(cenario);
  const espacos = [];

  for (let linha = 0; linha < linhas; linha += 1) {
    for (let coluna = 0; coluna < colunas; coluna += 1) {
      const ativo = espacoAtivoNaForma(cenario, linha, coluna);
      espacos.push({
        id: criarId(linha, coluna),
        linha,
        coluna,
        ativo,
        terreno: ativo ? terreno.id : "vazio",
        rotulo: ativo
          ? `${linha + 1}${String.fromCharCode(65 + coluna)}`
          : "",
        nome: ativo ? terreno.nome : "Abismo",
        descricao: ativo
          ? terreno.descricao
          : "Onde a grade some — só névoa e queda.",
        movimento: ativo ? terreno.movimento : 0,
        cobertura: ativo ? terreno.cobertura : "None",
      });
    }
  }

  return espacos;
}

/** @deprecated use montarEspacosDoCenario — kept for soft imports */
export const COLUNAS = 16;
export const LINHAS_TOTAL = 16;

export function obterEspacos() {
  return montarEspacosDoCenario({ colunas: COLUNAS, linhas: LINHAS_TOTAL });
}
