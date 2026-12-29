/** Esculpe as variantes em paralelo fora da thread principal e guarda o resultado na sessão. */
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
      falha(new Error(e.message || "Falha ao esculpir a personagem."));
    };
    t.postMessage({ nome, opcoes });
  });
}

export function carregarPersonagem(nome, { corpo, cabeca, mao }) {
  const opcoes = { corpo, cabeca, mao };
  const chave = `${nome}:${corpo}:${cabeca}:${mao}`;
  if (!cache.has(chave)) {
    const promessa = emSegundoPlano(nome, opcoes).catch(async (erro) => {
      console.warn(erro);
      const { gerarPersonagem } = await import("./gerar-personagem.js");
      return gerarPersonagem(nome, opcoes);
    });
    promessa.catch(() => cache.delete(chave));
    cache.set(chave, promessa);
  }
  return cache.get(chave);
}
