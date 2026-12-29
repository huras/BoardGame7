/** Gera as variantes em paralelo fora da thread principal e guarda o resultado na sessão. */
const cache = new Map();

function emSegundoPlano(nome, opcoes) {
  return new Promise((ok, falha) => {
    const t = new Worker(new URL("./trabalhador.js", import.meta.url), { type: "module" });
    t.onmessage = ({ data }) => {
      t.terminate();
      if (data.erro) falha(new Error(data.erro));
      else ok(data.dados);
    };
    t.onerror = (e) => {
      t.terminate();
      falha(new Error(e.message || "Falha ao esculpir o leão."));
    };
    t.postMessage({ nome, opcoes });
  });
}

export function carregarLeao(nome, opcoes) {
  const chave = `${nome}:${opcoes.fino}:${opcoes.grosso}:${opcoes.mechas}`;
  if (!cache.has(chave)) {
    const promessa = emSegundoPlano(nome, opcoes).catch(async (erro) => {
      console.warn(erro);
      const { gerarLeao } = await import("./gerar-leao.js");
      return gerarLeao(nome, opcoes);
    });
    promessa.catch(() => cache.delete(chave));
    cache.set(chave, promessa);
  }
  return cache.get(chave);
}
