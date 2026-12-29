import { InterfaceDialogo } from "./interface-dialogo.js";
import { InterfaceLogDialogo } from "./interface-log-dialogo.js";
import { limparLogDialogo } from "./log-dialogo.js";

const ELENCO = Object.freeze(["isekai-angel"]);

const LINHAS = Object.freeze([
  {
    personagemId: "isekai-angel",
    elenco: ELENCO,
    texto:
      "Essa caixa é a mesma do jogo. O retrato, o nome e o texto estão aqui para a gente ajustar o visual da mensagem.",
  },
  {
    personagemId: "isekai-angel",
    elenco: ELENCO,
    texto:
      "Clique na caixa, ou use Próximo, para avançar. Hide esconde o texto. Log abre o histórico.",
  },
  {
    personagemId: "isekai-angel",
    elenco: ELENCO,
    texto:
      "Por enquanto é só um diálogo de teste, com um personagem. Depois a gente adapta essa mensagem para a visual novel.",
    escolhas: Object.freeze([
      {
        id: "de-novo",
        titulo: "Ver de novo",
        subtitulo: "Recomeça as três falas",
      },
    ]),
  },
]);

const CENARIO = Object.freeze({
  fundo: "assets/cards/land/crystal-threshold/board.jpg",
  local: "Limiar de Cristal",
  dia: 1,
  periodo: "Tarde",
});

const overlay = document.getElementById("dialogo");
const ui = new InterfaceDialogo(overlay);
const log = new InterfaceLogDialogo(document.getElementById("log-dialogo"));

ui.definirAoAbrirLog((aberto) => {
  if (aberto) log.abrir();
});

limparLogDialogo();

async function ciclo() {
  while (true) {
    const resultado = await ui.iniciar(LINHAS, CENARIO);
    if (resultado?.abortado) return;
  }
}

ciclo();
overlay?.focus();
