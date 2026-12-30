import { gerarPersonagem, transferiveis } from "./gerar-personagem.js";

self.onmessage = ({ data: { nome, opcoes } }) => {
  try {
    const dados = gerarPersonagem(nome, opcoes);
    self.postMessage({ dados }, transferiveis(dados));
  } catch (erro) {
    self.postMessage({ erro: String(erro?.stack ?? erro) });
  }
};
