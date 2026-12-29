import { gerarLeao, transferiveis } from "./gerar-leao.js";

self.onmessage = ({ data: { nome, opcoes } }) => {
  try {
    const dados = gerarLeao(nome, opcoes);
    self.postMessage({ dados }, transferiveis(dados));
  } catch (erro) {
    self.postMessage({ erro: String(erro?.stack ?? erro) });
  }
};
