import {
  RETRATO_BREKKA_ACEITA,
  RETRATO_BREKKA_IRRITADA,
  RETRATO_BREKKA_PLANEJANDO,
  RETRATO_BREKKA_TENTANDO_ENTENDER,
  RETRATO_PROTAGONISTA,
  RETRATO_PROTAGONISTA_CONFUSO,
  RETRATO_PROTAGONISTA_LUTA,
  RETRATO_PROTAGONISTA_PENSA,
  RETRATO_PROTAGONISTA_PERCEBE,
  RETRATO_SLIME_AZUL,
  RETRATO_SLIME_GIRL,
  RETRATO_BRIKA_PERCEBE_GRACA,
  RETRATO_BRIKA_RI_MAU_GOSTO,
  RETRATO_BRIKA_SERIA,
  RETRATO_BRIKA_SUSSURRA,
  obterRetratoUnidade,
} from "./dialogos-intro.js";

/**
 * @typedef {{ texto: string, retrato?: string }} FalaNivel
 */

/** @type {Record<string, FalaNivel[]>} */
const FALAS_POR_CHAVE = {
  chaves: [
    {
      texto: "Mais forte… isso é real. Eu posso sentir.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    {
      texto: "Preciso ficar ainda mais forte. Preciso.",
      retrato: RETRATO_PROTAGONISTA_LUTA,
    },
    {
      texto: "Cada golpe… cada nível. Como num jogo. Mas dói de verdade.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      texto: "Uau. O “sistema” acabou de me recompensar de novo.",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
    },
    {
      texto: "Ok. Continua. Não para agora.",
      retrato: RETRATO_PROTAGONISTA,
    },
  ],
  brekka: [
    {
      texto: "Tch. Não é como se eu pedisse pra ficar mais forte…",
      retrato: RETRATO_BREKKA_IRRITADA,
    },
    {
      texto: "Heh. Talvez eu não seja tão inútil quanto pensava.",
      retrato: RETRATO_BREKKA_ACEITA,
    },
    {
      texto: "…Isso ajudou. Um pouco. Só um pouco.",
      retrato: RETRATO_BREKKA_PLANEJANDO,
    },
    {
      texto: "Espera. Eu… subi? De verdade?",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
    },
    {
      texto: "Não morrer fica mais fácil assim. Bom.",
      retrato: RETRATO_BREKKA_ACEITA,
    },
  ],
  brika: [
    {
      texto: "Heh. Mais força. E eu já era chata pra derrubar.",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
    },
    {
      texto: "Humano de guilda precisaria de um ritual pra sentir isso. Eu? Só sangue.",
      retrato: RETRATO_BRIKA_PERCEBE_GRACA,
    },
    {
      texto: "Se eu morrer agora, pelo menos morro mais forte do que ontem.",
      retrato: RETRATO_BRIKA_SERIA,
    },
    {
      texto: "Brekka vai fingir que não ficou orgulhosa. Eu vi.",
      retrato: RETRATO_BRIKA_SUSSURRA,
    },
    {
      texto: "Força nova. Bom. Agora a gente corta slime mais rápido.",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
    },
  ],
  slime: [
    { texto: "Blub!", retrato: RETRATO_SLIME_AZUL },
    { texto: "Bluuub…", retrato: RETRATO_SLIME_AZUL },
    { texto: "Blub blub!", retrato: RETRATO_SLIME_AZUL },
    { texto: "…Blub.", retrato: RETRATO_SLIME_AZUL },
    { texto: "Blubblub!", retrato: RETRATO_SLIME_AZUL },
  ],
  slimeGirl: [
    {
      texto: "Hihi. Então o vínculo também me alimenta… interessante.",
      retrato: RETRATO_SLIME_GIRL,
    },
    {
      texto: "Mais poder pra cuidar dos meus bebês. Ou pra te irritar.",
      retrato: RETRATO_SLIME_GIRL,
    },
    {
      texto: "Hmph. Eu merecia isso há tempos.",
      retrato: RETRATO_SLIME_GIRL,
    },
    {
      texto: "Não se anime demais. Eu ainda mando nos blobs.",
      retrato: RETRATO_SLIME_GIRL,
    },
    {
      texto: "…Tá. Admito. Ficou… gostoso.",
      retrato: RETRATO_SLIME_GIRL,
    },
  ],
  generico: [
    { texto: "Força nova. Pronto pra continuar." },
    { texto: "O corpo responde. Mais um passo." },
    { texto: "Nível acima. Sem tempo pra comemorar." },
    { texto: "Crescendo… no meio da luta." },
    { texto: "Mais um degrau. Vamos." },
  ],
};

/**
 * @param {object} unidade
 * @returns {string}
 */
export function chaveDialogoNivel(unidade) {
  if (!unidade) return "generico";
  if (unidade.id === "j1" || unidade.nome === "Chaves") return "chaves";
  if (unidade.id === "a1" || unidade.nome === "Brekka") return "brekka";
  if (unidade.id === "a2" || unidade.nome === "Brika") return "brika";
  const c = unidade.classe || "";
  if (c === "slime") return "slime";
  if (
    c === "slimeGirl" ||
    c === "slimeGirlRosa" ||
    c === "slimeGirlVerde"
  ) {
    return "slimeGirl";
  }
  return "generico";
}

/**
 * @param {object} unidade
 * @param {() => number} [rng]
 * @returns {{ texto: string, retrato: string | null, indice: number, chave: string }}
 */
export function escolherFalaNivel(unidade, rng) {
  const chave = chaveDialogoNivel(unidade);
  const banco = FALAS_POR_CHAVE[chave] || FALAS_POR_CHAVE.generico;
  let indice = 0;
  if (typeof rng === "function" && banco.length > 0) {
    indice = Math.floor(rng() * banco.length) % banco.length;
  }
  const fala = banco[indice] || banco[0] || { texto: "…" };
  const retrato =
    fala.retrato || obterRetratoUnidade(unidade) || null;
  return {
    texto: fala.texto,
    retrato,
    indice,
    chave,
  };
}
