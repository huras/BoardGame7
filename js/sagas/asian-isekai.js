import { registrarDialogoNomeado } from "../dialogo/registro-dialogos.js";
import { limparEquipe } from "../equipe.js";

export const ID_SAGA_ASIAN_ISEKAI = "asian-isekai";

const ELENCO_COMITIVA = Object.freeze(["mei", "yuki", "sora", "rin"]);
const ELENCO_COM_KAORI = Object.freeze(["mei", "yuki", "sora", "rin", "kaori"]);
const ELENCO_ACAMPAMENTO = Object.freeze([
  "mei",
  "yuki",
  "sora",
  "rin",
  "kaori",
  "astrid",
  "freya",
  "sigrid",
  "ingrid",
]);
const ELENCO_ADESAO = Object.freeze(["mei", "kaori", "yuki", "sora", "rin"]);

function linhas(elenco, falas) {
  return Object.freeze(
    falas.map((fala) => {
      const [personagemId, texto, extras = {}] = fala;
      return Object.freeze({ personagemId, elenco, texto, ...extras });
    })
  );
}

/** Prólogo · comitiva na fronteira. */
export const DIALOGO_PROLOGO_ABERTURA = linhas(ELENCO_COMITIVA, [
  [null, "Fronteira do Leste."],
  [null, "O vento carrega cheiro de fumaça e terra seca."],
  [
    "mei",
    "Mais um dia andando. E o mapa ainda não bate com o sonho.",
  ],
  [
    "yuki",
    "Alteza… essa região não é segura.",
  ],
  [
    "sora",
    "Os batedores falaram de loiras armadas no vale.",
  ],
  [
    "rin",
    "Devíamos voltar. Pedir reforço.",
  ],
  [
    "mei",
    "Não.",
  ],
  [
    "mei",
    "Eu vi o guerreiro. E vi o dragão.",
  ],
  [
    "yuki",
    "Dragões sumiram há quinhentos anos.",
  ],
  [
    "sora",
    "Mais que isso, talvez.",
  ],
  [
    "mei",
    "Então alguém escondeu o último.",
  ],
  [
    "mei",
    "E eu não volto sem a cabeça dele… nem sem o homem do sonho.",
  ],
  [
    "rin",
    "Isso é teimosia, alteza.",
  ],
  [
    "mei",
    "Isso é destino.",
  ],
]);

/** Kaori chega — achou o acampamento. */
export const DIALOGO_PROLOGO_OUSADA = linhas(ELENCO_COM_KAORI, [
  [null, "Passos rápidos na trilha."],
  [
    "kaori",
    "Achei.",
  ],
  [
    "mei",
    "Kaori. Fala.",
  ],
  [
    "kaori",
    "Acampamento Ambermane. Quatro loiras. Armadas.",
  ],
  [
    "yuki",
    "E aí? A gente evita.",
  ],
  [
    "kaori",
    "Tem um homem com elas.",
  ],
  [
    "kaori",
    "Olhar vazio. Como se o corpo andasse sem dono.",
  ],
  [
    "mei",
    "…o guerreiro.",
  ],
  [
    "sora",
    "Pode ser armadilha.",
  ],
  [
    "kaori",
    "Pode. Mas eu não vim até aqui pra olhar de longe.",
  ],
  [
    "kaori",
    "Preparem-se. A gente entra.",
  ],
  [
    "rin",
    "Kaori…",
  ],
  [
    "mei",
    "Faz o que ela mandou.",
  ],
]);

/** Descoberta do cativo. */
export const DIALOGO_PROLOGO_ACAMPAMENTO = linhas(ELENCO_ACAMPAMENTO, [
  [null, "Fogueiras baixas. Lanças cravadas no chão."],
  [
    "astrid",
    "Visitas. Que fofo.",
  ],
  [
    "freya",
    "Asiáticas perdidas. Querem chá… ou aço?",
  ],
  [
    "ingrid",
    "O brinquedo ainda tá quieto. Não estraguem.",
  ],
  [null, "No meio do círculo, um homem ajoelhado."],
  [null, "Olhos abertos. Sem vontade."],
  [
    "mei",
    "É ele.",
  ],
  [
    "sigrid",
    "Esse? Nosso. Domínio Ambermane.",
  ],
  [
    "sigrid",
    "Vocês passam. Ele fica.",
  ],
  [
    "kaori",
    "Não.",
  ],
  [
    "kaori",
    "Eu levo ele. Você pode tentar impedir.",
  ],
  [
    "sigrid",
    "Ousada. Eu gosto.",
  ],
  [
    "sigrid",
    "Vamos ver se o gosto sobrevive ao golpe.",
  ],
]);

/** Vitória · domínio quebra, adesão. */
export const DIALOGO_PROLOGO_ADESAO = linhas(ELENCO_ADESAO, [
  [null, "Sigrid cai de joelhos. O anel de domínio estala."],
  [null, "O olhar do cativo volta. De verdade."],
  [
    "mei",
    "Você… me reconhece?",
  ],
  [null, "Você respira fundo. A mente limpa pela primeira vez em dias."],
  [
    "kaori",
    "Fica de pé. Ainda tem loira de pé perto da fogueira.",
  ],
  [
    "yuki",
    "Elas recuaram. Por agora.",
  ],
  [
    "mei",
    "Eu sonhei com você. Com o dragão. Com essa fronteira.",
  ],
  [
    "mei",
    "Fica comigo. Me ajuda a achar o que restou desse monstro.",
  ],
  [
    "sora",
    "E a gente te protege. Em troca… você luta do nosso lado.",
  ],
  [
    "rin",
    "Sem domínio. Sem coleira. Escolha.",
  ],
  [null, "Você aceita. A comitiva fecha ao seu redor."],
  [
    "kaori",
    "Bom. Porque a Sigrid ainda respira — e dragão não espera diplomacia.",
  ],
]);

/** Derrota · recuo curto. */
export const DIALOGO_PROLOGO_DERROTA = linhas(ELENCO_COM_KAORI, [
  [
    "kaori",
    "Recuem!",
  ],
  [
    "yuki",
    "Kaori, sai daí!",
  ],
  [
    "mei",
    "Não o deixem…",
  ],
  [
    "sora",
    "Alteza, agora. Ou perdemos você também.",
  ],
  [null, "A comitiva some na trilha. O acampamento fica para trás."],
  [
    "rin",
    "A gente volta. Com plano. Sem orgulho.",
  ],
]);

registrarDialogoNomeado("prologo-asian-isekai-abertura", DIALOGO_PROLOGO_ABERTURA);
registrarDialogoNomeado("prologo-asian-isekai-ousada", DIALOGO_PROLOGO_OUSADA);
registrarDialogoNomeado(
  "prologo-asian-isekai-acampamento",
  DIALOGO_PROLOGO_ACAMPAMENTO
);
registrarDialogoNomeado("prologo-asian-isekai-adesao", DIALOGO_PROLOGO_ADESAO);
registrarDialogoNomeado("prologo-asian-isekai-derrota", DIALOGO_PROLOGO_DERROTA);

export function criarPassosPrologoAsianIsekai(api) {
  const {
    falarCena,
    atualizarHudEquipe,
    mudarParaCenario,
    comecarTurnoJogador,
    mostrarDicaInicio,
    marcarPrologoConcluido,
    batalharSigrid,
  } = api;

  return [
    async (ov) => {
      if (!ov) {
        limparEquipe();
        atualizarHudEquipe();
      }
      await falarCena(
        "prologo-asian-isekai-abertura",
        DIALOGO_PROLOGO_ABERTURA,
        {},
        ov
      );
    },
    async (ov) => {
      await falarCena(
        "prologo-asian-isekai-ousada",
        DIALOGO_PROLOGO_OUSADA,
        {},
        ov
      );
    },
    async (ov) => {
      await falarCena(
        "prologo-asian-isekai-acampamento",
        DIALOGO_PROLOGO_ACAMPAMENTO,
        {},
        ov
      );
    },
    async (ov) => {
      if (ov?.tipo === "batalha-turnos" && ov?.chave === "sigrid-fronteira-batalha") {
        const luta = await batalharSigrid?.(ov);
        if (luta?.abortado) return luta;
        if (luta?.vencedor === "jogador") {
          await falarCena(
            "prologo-asian-isekai-adesao",
            DIALOGO_PROLOGO_ADESAO,
            {}
          );
        } else {
          await falarCena(
            "prologo-asian-isekai-derrota",
            DIALOGO_PROLOGO_DERROTA,
            {}
          );
        }
        return;
      }
      const luta = await batalharSigrid?.();
      if (luta?.abortado) return luta;
      if (luta?.vencedor === "jogador") {
        await falarCena(
          "prologo-asian-isekai-adesao",
          DIALOGO_PROLOGO_ADESAO,
          {}
        );
      } else {
        await falarCena(
          "prologo-asian-isekai-derrota",
          DIALOGO_PROLOGO_DERROTA,
          {}
        );
      }
    },
    async () => {
      await mudarParaCenario?.("asian-frontier");
    },
    async () => {
      marcarPrologoConcluido();
      await comecarTurnoJogador();
      mostrarDicaInicio(
        "Fronteira do Dragão · A comitiva espera — o vale Ambermane ainda fuma"
      );
    },
  ];
}

export const SAGA_ASIAN_ISEKAI = Object.freeze({
  id: ID_SAGA_ASIAN_ISEKAI,
  ordem: 6,
  nome: "Asian Isekai",
  subtitulo: "Princesa · Fronteira · Dragão",
  sinopse:
    "Uma princesa asiática caça o guerreiro do sonho e a cabeça do último dragão. Kaori encontra o acampamento Ambermane — e o cativo no meio. A lâmina decide quem fica com ele.",
  selo: "Nova",
  capa: "assets/sagas/asian-isekai/capa.jpg",
  cenarioInicialId: "asian-frontier",
  cenarioCacaId: null,
  dicaInicio: "Prólogo · Comitiva na Fronteira do Dragão",
  tituloMenu: "Asian Isekai",
  subtituloMenu: "Princesa · Fronteira · Dragão",
  cartasPresentePrologo: Object.freeze([]),
  criarPassosPrologo: criarPassosPrologoAsianIsekai,
});
