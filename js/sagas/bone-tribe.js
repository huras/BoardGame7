import { registrarDialogoNomeado } from "../dialogo/registro-dialogos.js";
import { limparEquipe } from "../equipe.js";

export const ID_SAGA_BONE_TRIBE = "bone-tribe";

const ELENCO_CLAREIRA = Object.freeze(["nia", "kesi"]);
const ELENCO_CAMINHO = Object.freeze(["nia", "kesi", "veda"]);
const ELENCO_LIDER = Object.freeze(["nia", "kesi", "amara"]);
const ELENCO_MISSAO = Object.freeze(["amara", "nia", "kesi"]);

function linhas(elenco, falas) {
  return Object.freeze(
    falas.map((fala) => {
      const [personagemId, texto, extras = {}] = fala;
      return Object.freeze({ personagemId, elenco, texto, ...extras });
    })
  );
}

/** Prólogo · acordar amarrado; elas não sabem que ele entende. */
export const DIALOGO_PROLOGO_CLAREIRA = linhas(ELENCO_CLAREIRA, [
  [null, "Clareira seca."],
  [null, "Corda no pulso. Terra rachada nas costas."],
  [null, "Duas vozes. Perto."],
  [
    "nia",
    "Olha só. Pele de leite no meio do mato.",
  ],
  [
    "kesi",
    "Nia… a gente não deveria ter trazido ele pra cá.",
  ],
  [
    "nia",
    "A caça trouxe. Eu só amarrei.",
  ],
  [
    "kesi",
    "Homem branco. Aqui. Isso atrai olho.",
  ],
  [
    "nia",
    "Bom. Que atraiam o olho errado — não o nosso.",
  ],
  [
    "kesi",
    "E se a Amara não gostar?",
  ],
  [
    "nia",
    "Amara marca ponto em duas horas. A gente entrega. Ela decide.",
  ],
  [
    "kesi",
    "As famílias rivais tão em cima. Se isso virar guerra aberta…",
  ],
  [
    "nia",
    "Vira se a gente chegar no encontro do mês sem prova.",
  ],
  [
    "nia",
    "Sabotagem. Fogo no celeiro. Água sumindo. Não é azar.",
  ],
  [
    "kesi",
    "Você acha que são as nobres das outras tribos.",
  ],
  [
    "nia",
    "Eu sei. Falta carimbo. Falta pele. Falta alguma coisa que os líderes não possam negar.",
  ],
  [
    "kesi",
    "E ele?… Serve pra isso?",
  ],
  [
    "nia",
    "Serve pra barganha. Ou pra isca. Ou pra silêncio — se a Amara mandar calar.",
  ],
  [
    "kesi",
    "Não fala assim perto dele.",
  ],
  [
    "nia",
    "Ele não entende porra nenhuma. Olha a cara.",
  ],
  [
    "kesi",
    "A terra tá morta. Sem chuva a tribo racha antes da guerra.",
  ],
  [
    "nia",
    "Chuva não vem de homem branco amarrado. Vem de quem manda.",
  ],
  [null, "Você respira. Testa a corda. Escuta tudo."],
  [null, "Então abre a boca."],
  [
    null,
    "— Eu entendo vocês.",
  ],
  [
    "kesi",
    "…",
  ],
  [
    "nia",
    "Repete.",
  ],
  [
    null,
    "— Entendo. Cada palavra.",
  ],
  [
    "kesi",
    "Nia—",
  ],
  [
    "nia",
    "Calada.",
  ],
  [
    "nia",
    "Então você ouviu o plano. Bom. Menos tempo perdido.",
  ],
  [
    "kesi",
    "A gente… a gente leva ele agora? Antes das duas horas?",
  ],
  [
    "nia",
    "A gente leva. Pelo caminho curto. E se rival aparecer — você não congela.",
  ],
  [
    "kesi",
    "Eu não congelo.",
  ],
  [
    "nia",
    "Mentira. Levanta ele.",
  ],
]);

/** Caminho · batedora rival; disputa e prova. */
export const DIALOGO_PROLOGO_RIVAL = linhas(ELENCO_CAMINHO, [
  [null, "Trilha estreita. Capim baixo demais pra esconder mentira."],
  [
    "veda",
    "Ossos na estrada. Que fofo.",
  ],
  [
    "nia",
    "Veda. Sai do caminho.",
  ],
  [
    "veda",
    "Com o leite amarrado? Não. Minha família paga bem por raridade.",
  ],
  [
    "kesi",
    "Ele não é de vocês.",
  ],
  [
    "veda",
    "Tudo que anda sem marca vira de quem segura a corda.",
  ],
  [
    "nia",
    "Segura a sua língua. Ou eu corto.",
  ],
  [
    "veda",
    "A seca já cortou vocês. Só falta o selo no encontro.",
  ],
  [
    "kesi",
    "Nia… o saco no cinto dela. Brasão.",
  ],
  [
    "nia",
    "Então não é só boca. É ordem.",
  ],
  [
    "veda",
    "Prova? Sumam comigo e ninguém acredita em osso rachado.",
  ],
  [
    "nia",
    "Kesi. Guarda o homem. Eu cuido da nobre.",
  ],
]);

export const DIALOGO_PROLOGO_PROVA = linhas(ELENCO_CLAREIRA, [
  [null, "Veda cai. O saco abre."],
  [null, "Couro. Cera. Marca de família nobre — rival."],
  [
    "kesi",
    "Instruções. Queimar o poço oeste. Antes do encontro dos líderes.",
  ],
  [
    "nia",
    "Isso. Isso os chefes não engolem como ‘acaso’.",
  ],
  [
    "kesi",
    "A gente… conseguiu?",
  ],
  [
    "nia",
    "A gente corre. Amara em menos de uma hora.",
  ],
]);

export const DIALOGO_PROLOGO_DERROTA_RIVAL = linhas(ELENCO_CLAREIRA, [
  [
    "nia",
    "Recua!",
  ],
  [
    "kesi",
    "O saco — ela soltou o saco!",
  ],
  [null, "No chão, entre o capim: o mesmo selo. Uma folha. Meia prova."],
  [
    "nia",
    "Pega e corre. Amara decide se basta.",
  ],
]);

/** Rendezvous com a líder. */
export const DIALOGO_PROLOGO_AMARA = linhas(ELENCO_LIDER, [
  [null, "Pedra marcada. Sombra curta. Ponto certo."],
  [
    "amara",
    "Atrasadas.",
  ],
  [
    "nia",
    "Com presente. E com veneno escrito.",
  ],
  [
    "amara",
    "Fala.",
  ],
  [
    "kesi",
    "Homem branco. Caça. Ele… entende a língua.",
  ],
  [
    "amara",
    "Olho nele.",
  ],
  [null, "Amara estuda o rosto. Sem pressa."],
  [
    "amara",
    "Raro. Perigoso. Útil se não for isca.",
  ],
  [
    "nia",
    "E isto.",
  ],
  [null, "Ela entrega o selo. As ordens."],
  [
    "amara",
    "Família nobre. Sabotagem com carimbo.",
  ],
  [
    "amara",
    "Isso segura o encontro do mês. Se a gente viver até lá.",
  ],
  [
    "kesi",
    "Líder… o que fazemos com ele?",
  ],
  [
    "amara",
    "Ele anda comigo. Primeira tarefa: o poço oeste — o que elas queriam queimar.",
  ],
  [
    "amara",
    "Se for espião, a seca engole. Se for sorte… a tribo usa.",
  ],
  [
    "nia",
    "Eu vou.",
  ],
  [
    "amara",
    "As duas. Olho nele. Sem corda frouxa.",
  ],
]);

/** 1ª missão · acidente: chuva. */
export const DIALOGO_PROLOGO_CHUVA = linhas(ELENCO_MISSAO, [
  [null, "Poço oeste. Fundo rachado. Cheiro de terra morta."],
  [
    "amara",
    "Marcas de óleo. Iam atear fogo na madeira da boca.",
  ],
  [
    "nia",
    "Chegamos antes.",
  ],
  [
    "kesi",
    "Ainda tem brasa escondida no mato.",
  ],
  [
    "amara",
    "Apaga. Rápido.",
  ],
  [null, "O calor sobe. A garganta fecha. A terra pede água demais."],
  [null, "Algo no peito responde — sem pedido, sem nome."],
  [null, "O céu parte."],
  [null, "Chuva. Grossa. Impossível. Agora."],
  [
    "kesi",
    "Isso… não era estação.",
  ],
  [
    "nia",
    "Amara.",
  ],
  [
    "amara",
    "Não fui eu.",
  ],
  [null, "Três pares de olhos em você. Molhado. Sem corda na mão — só o fato."],
  [
    "amara",
    "Você.",
  ],
  [
    "amara",
    "Não finja que não sentiu.",
  ],
  [
    "kesi",
    "Ele chama chuva…?",
  ],
  [
    "nia",
    "Na seca. Na nossa terra. Com a guerra na porta.",
  ],
  [
    "amara",
    "Então ele não é só raro.",
  ],
  [
    "amara",
    "É argumento. E alvo.",
  ],
  [
    "amara",
    "Volta pro acampamento. Ninguém fora do círculo fica sabendo — ainda.",
  ],
  [
    "kesi",
    "E o encontro do mês?",
  ],
  [
    "amara",
    "A gente leva o selo. E guarda o milagre até a hora certa.",
  ],
]);

registrarDialogoNomeado("prologo-bone-tribe-clareira", DIALOGO_PROLOGO_CLAREIRA);
registrarDialogoNomeado("prologo-bone-tribe-rival", DIALOGO_PROLOGO_RIVAL);
registrarDialogoNomeado("prologo-bone-tribe-prova", DIALOGO_PROLOGO_PROVA);
registrarDialogoNomeado(
  "prologo-bone-tribe-derrota-rival",
  DIALOGO_PROLOGO_DERROTA_RIVAL
);
registrarDialogoNomeado("prologo-bone-tribe-amara", DIALOGO_PROLOGO_AMARA);
registrarDialogoNomeado("prologo-bone-tribe-chuva", DIALOGO_PROLOGO_CHUVA);

export function criarPassosPrologoBoneTribe(api) {
  const {
    falarCena,
    atualizarHudEquipe,
    mudarParaCenario,
    comecarTurnoJogador,
    mostrarDicaInicio,
    marcarPrologoConcluido,
    batalharVeda,
  } = api;

  return [
    async (ov) => {
      if (!ov) {
        limparEquipe();
        atualizarHudEquipe();
      }
      await falarCena(
        "prologo-bone-tribe-clareira",
        DIALOGO_PROLOGO_CLAREIRA,
        {},
        ov
      );
    },
    async (ov) => {
      await falarCena("prologo-bone-tribe-rival", DIALOGO_PROLOGO_RIVAL, {}, ov);
    },
    async (ov) => {
      if (ov?.tipo === "batalha-turnos" && ov?.chave === "veda-trilha-batalha") {
        const luta = await batalharVeda?.(ov);
        if (luta?.abortado) return luta;
        if (luta?.vencedor === "jogador") {
          await falarCena("prologo-bone-tribe-prova", DIALOGO_PROLOGO_PROVA, {});
        } else {
          await falarCena(
            "prologo-bone-tribe-derrota-rival",
            DIALOGO_PROLOGO_DERROTA_RIVAL,
            {}
          );
        }
        return;
      }
      const luta = await batalharVeda?.();
      if (luta?.abortado) return luta;
      if (luta?.vencedor === "jogador") {
        await falarCena("prologo-bone-tribe-prova", DIALOGO_PROLOGO_PROVA, {});
      } else {
        await falarCena(
          "prologo-bone-tribe-derrota-rival",
          DIALOGO_PROLOGO_DERROTA_RIVAL,
          {}
        );
      }
    },
    async (ov) => {
      await falarCena("prologo-bone-tribe-amara", DIALOGO_PROLOGO_AMARA, {}, ov);
    },
    async (ov) => {
      await falarCena("prologo-bone-tribe-chuva", DIALOGO_PROLOGO_CHUVA, {}, ov);
    },
    async () => {
      await mudarParaCenario?.("bone-clearing");
    },
    async () => {
      marcarPrologoConcluido();
      await comecarTurnoJogador();
      mostrarDicaInicio(
        "Clareira dos Ossos · Selo na mão — o encontro dos líderes em um mês"
      );
    },
  ];
}

export const SAGA_BONE_TRIBE = Object.freeze({
  id: ID_SAGA_BONE_TRIBE,
  ordem: 7,
  nome: "Tribo dos Ossos",
  subtitulo: "Clareira · Sabotagem · Chuva",
  sinopse:
    "Amarrado numa clareira, você ouve duas guerreiras de ossos discutirem seu valor. A tribo sangra sob sabotagem nobre e a terra pede chuva. No caminho até a líder, a prova aparece — e o céu responde sem pedido.",
  selo: "Nova",
  capa: "assets/sagas/bone-tribe/capa.jpg",
  cenarioInicialId: "bone-clearing",
  cenarioCacaId: null,
  dicaInicio: "Prólogo · Clareira seca · corda nos pulsos",
  tituloMenu: "Tribo dos Ossos",
  subtituloMenu: "Clareira · Sabotagem · Chuva",
  cartasPresentePrologo: Object.freeze([]),
  criarPassosPrologo: criarPassosPrologoBoneTribe,
});
