import { registrarDialogoNomeado } from "../dialogo/registro-dialogos.js";
import { limparEquipe } from "../equipe.js";

export const ID_SAGA_BITTER_GUILD = "bitter-guild";

const ELENCO_TESTAMENTO = Object.freeze([
  "selene",
  "mara",
  "rook",
  "vera",
  "wren",
]);
const ELENCO_SELENE = Object.freeze(["selene"]);
const ELENCO_MARA = Object.freeze(["mara"]);
const ELENCO_ROOK = Object.freeze(["rook"]);
const ELENCO_WREN = Object.freeze(["wren"]);
const ELENCO_JUNO = Object.freeze(["juno"]);
const ELENCO_SABLE = Object.freeze(["sable"]);
const ELENCO_ASSEMBLEIA = Object.freeze([
  "selene",
  "mara",
  "rook",
  "livia",
  "nessa",
  "iris",
]);
const ELENCO_CARTAS = Object.freeze(["selene", "mara", "rook", "wren"]);

function linhas(elenco, falas) {
  return Object.freeze(
    falas.map((fala) => {
      const [personagemId, texto, extras = {}] = fala;
      return Object.freeze({ personagemId, elenco, texto, ...extras });
    })
  );
}

export const DIALOGO_PROLOGO_TESTAMENTO = linhas(ELENCO_TESTAMENTO, [
  [null, "A sala do testamento cheira a cera e vinho barato."],
  [null, "Quinze nomes na lista. Nove irmãs na frente. Você no fim."],
  [
    "selene",
    "Vamos direto. O pai gostava de teatro. Eu não.",
  ],
  [
    "selene",
    "As terras boas ficam conosco. As rotas também.",
  ],
  [
    "mara",
    "E o ouro líquido. Obviamente.",
  ],
  [
    "rook",
    "Alguém precisa ficar com o lixo. Adivinha quem.",
  ],
  [
    "vera",
    "Vale Cinza. Um lote. E o direito… decorativo… a uma guild.",
  ],
  [
    "selene",
    "Sem sede. Sem gente. Sem rotas. Parabéns.",
  ],
  [
    "wren",
    "Ei. Não é o fim do mundo.",
  ],
  [
    "wren",
    "É só… o pior pedaço dele.",
  ],
  [
    "mara",
    "Se falir em três meses, me avisa. Eu compro o papel por centavos.",
  ],
  [
    "rook",
    "Ou eu queimo o lote. Mais limpo.",
  ],
  [null, "Selene bate o sinete. Fim da farsa de família."],
  [null, "Você herdou um buraco numa cidade que o reino esqueceu."],
]);

export const DIALOGO_PROLOGO_LOTE = linhas(Object.freeze(["wren", "nessa"]), [
  [null, "Vale Cinza. Fim de rota. Vento com cheiro de forja morta."],
  [null, "No meio do distrito, um lote vazio. Estacas tortas. Lodo."],
  [
    "nessa",
    "Olha só. O herdeiro do nada.",
  ],
  [
    "nessa",
    "A cidade já apostou quanto tempo você aguenta.",
  ],
  [
    "wren",
    "Ignora a Nessa. Ela fala alto pra parecer útil.",
  ],
  [
    "wren",
    "Se precisar de… companhia. Eu passo.",
  ],
  [null, "Você finca a primeira estaca. A guild começa no barro."],
]);

export const DIALOGO_VISITA_SELENE = linhas(ELENCO_SELENE, [
  [
    "selene",
    "Ainda de pé. Surpresa medíocre.",
  ],
  [
    "selene",
    "Não se anime. Eu só vim conferir se o lote continua sem valor.",
  ],
  [
    "selene",
    "Quando cansar, assina. Eu apago seu nome da vergonha da família.",
  ],
]);

export const DIALOGO_VISITA_MARA = linhas(ELENCO_MARA, [
  [
    "mara",
    "Oferta de irmã: crédito a juros honestos.",
  ],
  [
    "mara",
    "Bem… honestos pra mim.",
  ],
  [
    "mara",
    "Madeira, pedra, construtores. Eu resolvo. Você só assina o sangue.",
  ],
  [
    "mara",
    "Pensa. Ou continua carregando tora como peão.",
  ],
]);

export const DIALOGO_VISITA_ROOK = linhas(ELENCO_ROOK, [
  [
    "rook",
    "Inspecionei o perímetro.",
  ],
  [
    "rook",
    "Se a sede crescer demais, alguém vai quebrar ela. Talvez eu.",
  ],
  [
    "rook",
    "Dorme leve, irmãozinho.",
  ],
]);

export const DIALOGO_VISITA_WREN = linhas(ELENCO_WREN, [
  [
    "wren",
    "Conseguiu abrir. Eu sabia.",
  ],
  [
    "wren",
    "As outras riem. Eu… não.",
  ],
  [
    "wren",
    "Se quiser, eu fico um pouco. Só um pouco.",
  ],
]);

export const DIALOGO_RECRUTA_JUNO = linhas(ELENCO_JUNO, [
  [
    "juno",
    "Ouvi que tem guild nova. Precisa de alguém que não morre fácil.",
  ],
  [
    "juno",
    "Eu sou a Juno. Pago em ouro e respeito. Nessa ordem.",
  ],
  [
    "juno",
    "Aceita, ou eu vou pra rival. Tem rival? Ainda não? Vai ter.",
  ],
]);

export const DIALOGO_RECRUTA_SABLE = linhas(ELENCO_SABLE, [
  [
    "sable",
    "Quadro de missões. Cheiro de dinheiro novo.",
  ],
  [
    "sable",
    "Sable. Eu ache caminhos. E saídas.",
  ],
  [
    "sable",
    "Me coloca na folha. Ou eu vazinho os preços pra Livia.",
  ],
]);

export const DIALOGO_ROMANCE_WREN = linhas(ELENCO_WREN, [
  [
    "wren",
    "Você trabalha demais. O lote já comeu sua voz.",
  ],
  [
    "wren",
    "Deixa eu… ficar perto. Só hoje.",
  ],
  [null, "Ela encosta a testa no seu ombro. Quase carinho. Quase armadilha."],
]);

export const DIALOGO_ROMANCE_MARA = linhas(ELENCO_MARA, [
  [
    "mara",
    "Negócio e prazer não se misturam. Em teoria.",
  ],
  [
    "mara",
    "Você tá ficando interessante. Isso me irrita.",
  ],
  [
    "mara",
    "Um brinde. Sem contrato. Por enquanto.",
  ],
]);

export const DIALOGO_ROMANCE_SELENE = linhas(ELENCO_SELENE, [
  [
    "selene",
    "Não me olha assim.",
  ],
  [
    "selene",
    "Eu te joguei no lixo. E você ainda ergueu parede.",
  ],
  [
    "selene",
    "Isso não é afeto. É… cálculo. Queimando.",
  ],
]);

export const DIALOGO_ROMANCE_JUNO = linhas(ELENCO_JUNO, [
  [
    "juno",
    "Depois da patrulha. Você segura bem a linha.",
  ],
  [
    "juno",
    "Se for elogio, é raro. Guarda.",
  ],
]);

export const DIALOGO_ROMANCE_SABLE = linhas(ELENCO_SABLE, [
  [
    "sable",
    "Você paga em dia. Quase sexy.",
  ],
  [
    "sable",
    "Brinquei. Ou não. Decide aí.",
  ],
]);

export const DIALOGO_MINERAL_BOATO = linhas(
  Object.freeze(["livia", "cass", "nessa"]),
  [
    [null, "Uma rachadura no porão do padeiro. Brilho estranho na lama."],
    [
      "livia",
      "Isso não é potássio de forja. É veia. Embaixo da cidade toda.",
    ],
    [
      "cass",
      "Os cães farejam metal. Até na praça.",
    ],
    [
      "nessa",
      "Boato já saiu. Suas irmãs vão saber antes do jantar.",
    ],
  ]
);

export const DIALOGO_ASSEMBLEIA = linhas(ELENCO_ASSEMBLEIA, [
  [null, "Assembleia no salão do vale. Povo, mercadores, medo."],
  [
    "iris",
    "Se o mineral é da cidade, a guild não manda sozinha.",
  ],
  [
    "livia",
    "Nem a coroa. Nem as irmãs. Stakeholders. Todos.",
  ],
  [
    "nessa",
    "Alguém vai sangrar por isso. Melhor ser o outro.",
  ],
  [null, "Olhares em você. O lote “sem valor” virou o coração do vale."],
]);

export const DIALOGO_CARTAS_IRMAS = linhas(ELENCO_CARTAS, [
  [
    "selene",
    "Carta da Coroa: partilhamos. Ou eu levo o caso ao rei.",
  ],
  [
    "mara",
    "Carta Mercantil: vendo sua fatia por você. Comissão generosa. Pra mim.",
  ],
  [
    "rook",
    "Carta Sombra: protejo a veia. Você obedece. Ou some.",
  ],
  [
    "wren",
    "…e um bilhete sem selo. “Eu ainda estou do seu lado.”",
  ],
  [null, "Três facções. Uma cidade. Um mineral. E você no meio."],
  [null, "A vingança deixou de ser sonho. Virou calendário."],
]);

const DIALOGOS_NOMEADOS = {
  "bg-visita-selene": DIALOGO_VISITA_SELENE,
  "bg-visita-mara": DIALOGO_VISITA_MARA,
  "bg-visita-rook": DIALOGO_VISITA_ROOK,
  "bg-visita-wren": DIALOGO_VISITA_WREN,
  "bg-recruta-juno": DIALOGO_RECRUTA_JUNO,
  "bg-recruta-sable": DIALOGO_RECRUTA_SABLE,
  "bg-romance-wren": DIALOGO_ROMANCE_WREN,
  "bg-romance-mara": DIALOGO_ROMANCE_MARA,
  "bg-romance-selene": DIALOGO_ROMANCE_SELENE,
  "bg-romance-juno": DIALOGO_ROMANCE_JUNO,
  "bg-romance-sable": DIALOGO_ROMANCE_SABLE,
  "bg-mineral-boato": DIALOGO_MINERAL_BOATO,
  "bg-assembleia": DIALOGO_ASSEMBLEIA,
  "bg-cartas-irmas": DIALOGO_CARTAS_IRMAS,
};

registrarDialogoNomeado("prologo-bitter-guild-testamento", DIALOGO_PROLOGO_TESTAMENTO);
registrarDialogoNomeado("prologo-bitter-guild-lote", DIALOGO_PROLOGO_LOTE);
for (const [chave, dialogo] of Object.entries(DIALOGOS_NOMEADOS)) {
  registrarDialogoNomeado(chave, dialogo);
}

export function obterDialogoTycoon(chave) {
  return DIALOGOS_NOMEADOS[chave] || null;
}

export function criarPassosPrologoBitterGuild(api) {
  const {
    falarCena,
    atualizarHudEquipe,
    mudarParaCenario,
    mostrarDicaInicio,
    marcarPrologoConcluido,
    iniciarHubTycoon,
  } = api;

  return [
    async (ov) => {
      if (!ov) {
        limparEquipe();
        atualizarHudEquipe();
      }
      await falarCena(
        "prologo-bitter-guild-testamento",
        DIALOGO_PROLOGO_TESTAMENTO,
        {},
        ov
      );
    },
    async () => {
      await mudarParaCenario?.("vale-cinza");
    },
    async (ov) => {
      await falarCena(
        "prologo-bitter-guild-lote",
        DIALOGO_PROLOGO_LOTE,
        {},
        ov
      );
    },
    async () => {
      marcarPrologoConcluido();
      mostrarDicaInicio(
        "Vale Cinza · O lote é seu. A família torce pra você afundar."
      );
      await iniciarHubTycoon?.();
    },
  ];
}

export const SAGA_BITTER_GUILD = Object.freeze({
  id: ID_SAGA_BITTER_GUILD,
  ordem: 8,
  nome: "Guilda do Lote Negro",
  subtitulo: "Vale Cinza · herança amarga",
  sinopse:
    "Nove irmãs te empurraram o pior pedaço da herança: um lote vazio numa cidade isolada. Erga a guild, junte ouro e aventureiros — até o mineral sob Vale Cinza acordar a família… e o povo.",
  selo: "Nova",
  capa: "assets/sagas/bitter-guild/capa.jpg",
  cenarioInicialId: "vale-cinza",
  cenarioCacaId: null,
  dicaInicio: "Prólogo · Testamento na casa da família",
  tituloMenu: "Guilda do Lote Negro",
  subtituloMenu: "Vale Cinza · revenge tycoon",
  sceneOnly: true,
  tycoonMode: true,
  cartasPresentePrologo: Object.freeze([]),
  criarPassosPrologo: criarPassosPrologoBitterGuild,
});
