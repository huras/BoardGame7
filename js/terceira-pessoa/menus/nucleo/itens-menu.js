import { NIVEIS_QUALIDADE } from "./opcoes.js";

/**
 * Telas do menu descritas como dados. Cada item é uma ação (`acao`) ou um ajuste (`ajuste`).
 * @typedef {{
 *   id: string,
 *   rotulo: string,
 *   acao?: string,
 *   ajuste?: { chave: string, valores: unknown[], textos: string[] },
 * }} ItemMenu
 * @typedef {{ titulo?: string, itens: ItemMenu[], inicial?: number }} TelaMenu
 */

const ROTULOS_QUALIDADE = { baixa: "Baixa", media: "Média", alta: "Alta" };
const VOLUMES = Array.from({ length: 11 }, (_, i) => i / 10);
const simNao = (chave) => ({ chave, valores: [false, true], textos: ["Não", "Sim"] });

/** @type {Record<string, TelaMenu>} */
export const TELAS_PADRAO = {
  principal: {
    itens: [
      { id: "comecar", rotulo: "Começar do início", acao: "comecar" },
      { id: "configuracoes", rotulo: "Configurações", acao: "abrir:configuracoes" },
      { id: "ocultar", rotulo: "Ocultar o menu", acao: "ocultar" },
      { id: "sair", rotulo: "Sair do jogo", acao: "abrir:sair" },
    ],
  },
  configuracoes: {
    titulo: "Configurações",
    itens: [
      {
        id: "qualidade",
        rotulo: "Qualidade gráfica",
        ajuste: { chave: "qualidade", valores: NIVEIS_QUALIDADE, textos: NIVEIS_QUALIDADE.map((n) => ROTULOS_QUALIDADE[n]) },
      },
      {
        id: "volume",
        rotulo: "Volume",
        ajuste: { chave: "volume", valores: VOLUMES, textos: VOLUMES.map((v) => `${Math.round(v * 100)}%`) },
      },
      { id: "movimentoCamera", rotulo: "Movimento da câmera", ajuste: simNao("movimentoCamera") },
      { id: "movimentoReduzido", rotulo: "Movimento reduzido", ajuste: simNao("movimentoReduzido") },
      { id: "voltar", rotulo: "Voltar", acao: "voltar" },
    ],
  },
  sair: {
    titulo: "Sair do jogo?",
    inicial: 1,
    itens: [
      { id: "sim", rotulo: "Sim, sair", acao: "sair" },
      { id: "nao", rotulo: "Cancelar", acao: "voltar" },
    ],
  },
};

/** Próximo valor de um ajuste. `circular` dá a volta ao passar do fim. */
export function proximoAjuste(ajuste, atual, passo, circular = false) {
  const n = ajuste.valores.length;
  const i = Math.max(0, ajuste.valores.indexOf(atual));
  const j = circular ? (i + passo + n) % n : Math.min(n - 1, Math.max(0, i + passo));
  return ajuste.valores[j];
}

export function textoAjuste(ajuste, atual) {
  return ajuste.textos[Math.max(0, ajuste.valores.indexOf(atual))];
}
