import { registrarDialogoNomeado } from "../dialogo/registro-dialogos.js";

const ELENCO_ANJO = Object.freeze(["isekai-angel"]);

function linhas(elenco, falas) {
  return Object.freeze(
    falas.map((fala) => {
      const [personagemId, texto, extras = {}] = fala;
      return Object.freeze({ personagemId, elenco, texto, ...extras });
    })
  );
}

export const PODERES_INICIAIS = Object.freeze([
  Object.freeze({
    id: "janela-status",
    titulo: "Janela de Status",
    subtitulo: "Ver HP, skills e fraquezas como num RPG.",
  }),
  Object.freeze({
    id: "grimorio-primordial",
    titulo: "Grimório Primordial",
    subtitulo: "Magia de todos os elementos desde o primeiro dia.",
  }),
  Object.freeze({
    id: "inventario-absoluto",
    titulo: "Inventário Absoluto",
    subtitulo: "Um espaço sem fundo para espadas, pães e tesouros.",
  }),
]);

export const DIALOGO_PROLOGO_LIMIAR = linhas(ELENCO_ANJO, [
  [
    null,
    "Você lembra do celular. Do sinal que você jurou que estava verde. Do farol enchendo o peito. Depois, o impacto — aquele som que não deveria caber num corpo humano.",
  ],
  [
    null,
    "Atropelado. No meio da faixa. Morto do jeito mais clichê possível, como se o universo tivesse preguiça de inventar um final original.",
  ],
  [
    null,
    "A dor some. O asfalto some. Sobrou só um branco que não é hospital, não é sonho, e definitivamente não é o céu da propaganda.",
  ],
  [
    "isekai-angel",
    "Oi. Respira. Aliás, não respira — você já morreu. Chorar não religa o coração.",
  ],
  [
    "isekai-angel",
    "Eu sou o Anjo do Isekai. Escritório celestial, setor reincidência. Recolho almas que o destino achou… pouco usadas.",
  ],
  [
    "isekai-angel",
    "Caminhão, ônibus, às vezes uma vaca desgovernada. No seu caso foi caminhão mesmo. Parabéns: você entrou para a estatística.",
  ],
  [
    "isekai-angel",
    "A má notícia: o mundo de onde você veio acabou para você. A boa: eu não te mando apodrecer. Eu te mando para outro.",
  ],
  [
    "isekai-angel",
    "Espada, magia, reis, slimes, guilda no primeiro capítulo — o pacote completo. Antes de renascer, você leva um poder. Só um.",
  ],
  [
    "isekai-angel",
    "Não pede “todos”. O último que pediu virou slime. Então: o que você quer do outro lado?",
    { escolhas: PODERES_INICIAIS },
  ],
]);

export const DIALOGOS_PODER_INICIAL = Object.freeze({
  "janela-status": linhas(ELENCO_ANJO, [
    [
      "isekai-angel",
      "Janela de Status. Clássico. Você vai ver números em cima da cabeça das pessoas. Tenta não falar isso em voz alta — elas acham rude.",
    ],
    [
      "isekai-angel",
      "Fecha os olhos. Quando abrir, não vai ser mais o asfalto. Tenta durar mais que a primeira hora, tá?",
    ],
  ]),
  "grimorio-primordial": linhas(ELENCO_ANJO, [
    [
      "isekai-angel",
      "Grimório Primordial. Magia no dia um. Os magos da torre vão te odiar. Eu acho isso fofo.",
    ],
    [
      "isekai-angel",
      "Fecha os olhos. Quando abrir, não vai ser mais o asfalto. Tenta durar mais que a primeira hora, tá?",
    ],
  ]),
  "inventario-absoluto": linhas(ELENCO_ANJO, [
    [
      "isekai-angel",
      "Inventário Absoluto. Um buraco no espaço que engole espadas, pães e tesouros. Gente viva não. A gente já testou. Foi… administrativo.",
    ],
    [
      "isekai-angel",
      "Fecha os olhos. Quando abrir, não vai ser mais o asfalto. Tenta durar mais que a primeira hora, tá?",
    ],
  ]),
});

const DIALOGO_PODER_PADRAO = linhas(ELENCO_ANJO, [
  [
    "isekai-angel",
    "Escolha registrada. Fecha os olhos. Quando abrir, não vai ser mais o asfalto.",
  ],
]);

registrarDialogoNomeado("prologo-limiar", DIALOGO_PROLOGO_LIMIAR);
registrarDialogoNomeado("prologo-poder-janela-status", DIALOGOS_PODER_INICIAL["janela-status"]);
registrarDialogoNomeado(
  "prologo-poder-grimorio-primordial",
  DIALOGOS_PODER_INICIAL["grimorio-primordial"]
);
registrarDialogoNomeado(
  "prologo-poder-inventario-absoluto",
  DIALOGOS_PODER_INICIAL["inventario-absoluto"]
);
registrarDialogoNomeado("prologo-limiar-poder", DIALOGO_PODER_PADRAO);

export const ID_SAGA_ISEKAI_FANTASY = "isekai-fantasy";

export function criarPassosPrologoIsekaiFantasy(api) {
  const {
    falarCena,
    atualizarHudEquipe,
    limparEquipe,
    comecarTurnoJogador,
    mostrarDicaInicio,
    marcarPrologoConcluido,
    registrarPoderInicial,
    obterPoderInicial,
  } = api;

  return [
    async (ov) => {
      if (!ov) {
        limparEquipe();
        atualizarHudEquipe();
      }
      const r = await falarCena(
        "prologo-limiar",
        DIALOGO_PROLOGO_LIMIAR,
        {},
        ov
      );
      if (r?.escolhaId) registrarPoderInicial(r.escolhaId);
    },
    async (ov) => {
      const id = obterPoderInicial();
      const dialogo = DIALOGOS_PODER_INICIAL[id] || DIALOGO_PODER_PADRAO;
      const chave = id ? `prologo-poder-${id}` : "prologo-limiar-poder";
      await falarCena(chave, dialogo, {}, ov);
    },
    async () => {
      marcarPrologoConcluido();
      await comecarTurnoJogador();
      mostrarDicaInicio(
        "Isekai Fantasy · Limiar de Cristal — o anjo ainda está no tabuleiro"
      );
    },
  ];
}

export const SAGA_ISEKAI_FANTASY = Object.freeze({
  id: ID_SAGA_ISEKAI_FANTASY,
  ordem: 2,
  nome: "Isekai Fantasy",
  subtitulo: "Limiar de Cristal",
  sinopse:
    "Você morreu atropelado. No limiar, um anjo oferece um poder — e um mundo do outro lado.",
  selo: "Nova",
  capa: "assets/sagas/isekai-fantasy/capa.jpg",
  cenarioInicialId: "crystal-threshold",
  cenarioCacaId: null,
  dicaInicio: "Prólogo · Você morreu. Clichê. Agora escolhe o poder.",
  tituloMenu: "Isekai Fantasy",
  subtituloMenu: "Limiar de Cristal",
  cartasPresentePrologo: Object.freeze([]),
  criarPassosPrologo: criarPassosPrologoIsekaiFantasy,
});
