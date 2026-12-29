/** Preferências do menu, validadas na leitura e gravadas a cada mudança. */

export const CHAVE_OPCOES = "terceira-pessoa:menu:opcoes";

export const NIVEIS_QUALIDADE = ["baixa", "media", "alta"];

export const OPCOES_PADRAO = Object.freeze({
  qualidade: "alta",
  volume: 0.7,
  movimentoCamera: true,
  movimentoReduzido: false,
});

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

/** Devolve um objeto completo, trocando qualquer campo inválido pelo padrão. */
export function normalizarOpcoes(bruto) {
  const o = bruto && typeof bruto === "object" ? bruto : {};
  const bool = (k) => (typeof o[k] === "boolean" ? o[k] : OPCOES_PADRAO[k]);
  return {
    qualidade: NIVEIS_QUALIDADE.includes(o.qualidade) ? o.qualidade : OPCOES_PADRAO.qualidade,
    volume: Number.isFinite(o.volume) ? Math.round(limitar(o.volume, 0, 1) * 10) / 10 : OPCOES_PADRAO.volume,
    movimentoCamera: bool("movimentoCamera"),
    movimentoReduzido: bool("movimentoReduzido"),
  };
}

/**
 * @param {Pick<Storage, "getItem" | "setItem"> | null} armazenamento
 */
export function criarOpcoes(armazenamento) {
  let atuais;
  try {
    atuais = normalizarOpcoes(JSON.parse(armazenamento?.getItem(CHAVE_OPCOES) ?? "null"));
  } catch {
    atuais = normalizarOpcoes(null);
  }
  const ouvintes = new Set();

  return {
    get valores() {
      return atuais;
    },
    definir(chave, valor) {
      const proximas = normalizarOpcoes({ ...atuais, [chave]: valor });
      if (proximas[chave] === atuais[chave]) return;
      atuais = proximas;
      try {
        armazenamento?.setItem(CHAVE_OPCOES, JSON.stringify(atuais));
      } catch {
        // Armazenamento bloqueado: a preferência vale só nesta sessão.
      }
      for (const f of ouvintes) f(atuais, chave);
    },
    ouvir(f) {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
  };
}
