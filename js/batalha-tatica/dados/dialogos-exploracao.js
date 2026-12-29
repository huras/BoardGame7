import {
  RETRATO_BREKKA,
  RETRATO_BREKKA_ACEITA,
  RETRATO_BREKKA_IRRITADA,
  RETRATO_BREKKA_PLANEJANDO,
  RETRATO_BRIKA,
  RETRATO_BRIKA_RI_MAU_GOSTO,
  RETRATO_BRIKA_SERIA,
  RETRATO_BRIKA_SUSSURRA,
  RETRATO_CACADORA_1,
  RETRATO_CACADORA_2,
  RETRATO_CACADORA_3,
  RETRATO_CACADORA_4,
  RETRATO_CHEFE,
  RETRATO_SLIME_AZUL,
  RETRATO_SLIME_GIRL,
  obterRetratoUnidade,
} from "./dialogos-intro.js";
import { chaveDialogoNivel } from "./dialogos-nivel.js";

/**
 * @typedef {{ texto: string, retrato?: string, modo?: string }} FalaExploracao
 */

/** @type {Record<string, FalaExploracao[]>} */
const FALAS_EXPLORACAO = {
  brekka: [
    {
      texto: "Não fica parado me encarando. Tem chão pra cobrir.",
      retrato: RETRATO_BREKKA_IRRITADA,
    },
    {
      texto: "Se for pra falar, fala andando. Eu não sou poste.",
      retrato: RETRATO_BREKKA,
    },
    {
      texto: "…Tô ouvindo. Só não espera um sermão fofo.",
      retrato: RETRATO_BREKKA_ACEITA,
    },
    {
      texto: "Olho no mato. Boca fechada. É assim que a gente sobrevive.",
      retrato: RETRATO_BREKKA_PLANEJANDO,
    },
  ],
  brika: [
    {
      texto: "Heh. Quer conversa ou quer erva? Eu tenho as duas.",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
    },
    {
      texto: "Se doer, me chama. Se for só solidão… também me chama.",
      retrato: RETRATO_BRIKA,
    },
    {
      texto: "Brekka finge que não gosta quando você vem falar. Eu vi o olhar.",
      retrato: RETRATO_BRIKA_SUSSURRA,
    },
    {
      texto: "Fala baixo. O mato tem ouvido demais.",
      retrato: RETRATO_BRIKA_SERIA,
    },
  ],
  chefe: [
    {
      texto: "A aldeia respira enquanto você anda por aí. Não estrague isso.",
      retrato: RETRATO_CHEFE,
    },
    {
      texto: "Humano. As cabanas estão em ordem. As mãos… ainda aprendendo a confiar.",
      retrato: RETRATO_CHEFE,
    },
    {
      texto: "Se vier pedir conselho de guerra, traga notícias. Se vier só conversar… bem-vindo.",
      retrato: RETRATO_CHEFE,
    },
    {
      texto: "Guarde força. O mundo fora da paliçada não perdoa moleza.",
      retrato: RETRATO_CHEFE,
    },
  ],
  rikka: [
    {
      texto: "Rikka pronta. Aponta o alvo — eu corto o caminho.",
      retrato: RETRATO_CACADORA_1,
    },
    {
      texto: "Falar é bom. Lutar é melhor. Mas… pode falar.",
      retrato: RETRATO_CACADORA_1,
    },
  ],
  sarni: [
    {
      texto: "Sarni ouve. Se precisar de flanco, é só dizer.",
      retrato: RETRATO_CACADORA_2,
    },
    {
      texto: "Pé leve, boca leve. O que você quer?",
      retrato: RETRATO_CACADORA_2,
    },
  ],
  vexa: [
    {
      texto: "Vexa aqui. Não enrola — manda.",
      retrato: RETRATO_CACADORA_3,
    },
    {
      texto: "Conversa curta. Eu fico melhor em movimento.",
      retrato: RETRATO_CACADORA_3,
    },
  ],
  korba: [
    {
      texto: "Korba no posto. Quer bate-papo ou quer um clube na mão?",
      retrato: RETRATO_CACADORA_4,
    },
    {
      texto: "Eu escuto. Depois a gente volta pro ritmo.",
      retrato: RETRATO_CACADORA_4,
    },
  ],
  slime: [
    { texto: "Blub?", retrato: RETRATO_SLIME_AZUL },
    { texto: "Bluuub…", retrato: RETRATO_SLIME_AZUL },
    { texto: "Blub blub!", retrato: RETRATO_SLIME_AZUL },
  ],
  slimeGirl: [
    {
      texto: "Hmm. Veio conversar comigo? Que ousado.",
      retrato: RETRATO_SLIME_GIRL,
    },
    {
      texto: "Meus blobs estão quietos… por enquanto. Fala.",
      retrato: RETRATO_SLIME_GIRL,
    },
  ],
  generico: [
    { texto: "…Sim?" },
    { texto: "Estou ouvindo." },
    { texto: "Pode falar." },
    { texto: "Pronto quando você estiver." },
  ],
};

/**
 * @param {object} unidade
 */
export function chaveDialogoExploracao(unidade) {
  if (!unidade) return "generico";
  if (unidade.id === "a-chefe" || unidade.nome === "Chefe") return "chefe";
  if (unidade.id === "a-cacadora-1" || unidade.nome === "Rikka") return "rikka";
  if (unidade.id === "a-cacadora-2" || unidade.nome === "Sarni") return "sarni";
  if (unidade.id === "a-cacadora-3" || unidade.nome === "Vexa") return "vexa";
  if (unidade.id === "a-cacadora-4" || unidade.nome === "Korba") return "korba";
  const nivel = chaveDialogoNivel(unidade);
  if (nivel === "chaves") return "generico";
  return nivel;
}

/**
 * Diálogo curto ao clicar numa unidade na exploração.
 * @param {object} unidade
 * @param {() => number} [rng]
 */
export function montarDialogoFalaExploracao(unidade, rng) {
  if (!unidade) return null;
  const chave = chaveDialogoExploracao(unidade);
  const banco = FALAS_EXPLORACAO[chave] || FALAS_EXPLORACAO.generico;
  let indice = 0;
  if (typeof rng === "function" && banco.length > 0) {
    indice = Math.floor(rng() * banco.length) % banco.length;
  }
  const fala = banco[indice] || banco[0] || { texto: "…" };
  const retrato =
    fala.retrato || obterRetratoUnidade(unidade) || null;
  return {
    id: `fala-expl-${unidade.id}-${indice}`,
    falante: String(unidade.nome || "Aliado"),
    retrato,
    linhas: [
      {
        texto: fala.texto,
        modo: "fala",
        falante: String(unidade.nome || "Aliado"),
        retrato,
      },
    ],
  };
}
