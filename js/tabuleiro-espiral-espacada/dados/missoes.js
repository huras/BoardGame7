/**
 * Missões da tribo: conversar com a princesa ou com a escolta abre a busca
 * pela outra parte. Quem você encontrar primeiro decide qual missão nasce.
 */

import {
  CARTA_GUARDA_PRINCESA_1,
  CARTA_GUARDA_PRINCESA_2,
  CARTA_PRINCESA_TRIBO,
} from "./combate.js";

export const MISSAO_PROCURAR_PRINCESA = "procurar-princesa";
export const MISSAO_PROCURAR_GUARDAS = "procurar-guardas";

export const RECOMPENSA_EXP_MISSAO = Object.freeze({
  [MISSAO_PROCURAR_PRINCESA]: 5,
  [MISSAO_PROCURAR_GUARDAS]: 7,
});

const IDS_GUARDAS = Object.freeze([
  CARTA_GUARDA_PRINCESA_1.id,
  CARTA_GUARDA_PRINCESA_2.id,
]);

/** Quem entrega cada missão (vale também para saves antigos). */
const DOADORES_MISSAO = Object.freeze({
  [MISSAO_PROCURAR_GUARDAS]: [CARTA_PRINCESA_TRIBO.id],
  [MISSAO_PROCURAR_PRINCESA]: IDS_GUARDAS,
});

/**
 * @typedef {{
 *   id: string,
 *   titulo: string,
 *   descricao: string,
 *   alvos: string[],
 *   encontrados: string[],
 *   estado: "ativa" | "concluida" | "falhou",
 * }} Missao
 */

/**
 * @typedef {{
 *   falas: string[],
 *   missao: Missao | null,
 *   evento: "iniciada" | "avancou" | "concluida" | "nenhum",
 *   expGanha: number,
 * }} ResultadoConversa
 */

/**
 * @param {object} carta
 */
export function ehCartaDaTribo(carta) {
  return carta?.id === CARTA_PRINCESA_TRIBO.id || IDS_GUARDAS.includes(carta?.id);
}

/**
 * @param {{ missoes?: Missao[] }} jogador
 * @param {string} id
 * @returns {Missao | null}
 */
export function obterMissao(jogador, id) {
  return (jogador.missoes ?? []).find((m) => m.id === id) ?? null;
}

/**
 * @param {{ missoes?: Missao[] }} jogador
 * @param {Omit<Missao, "encontrados" | "estado">} dados
 * @returns {Missao}
 */
function iniciarMissao(jogador, dados) {
  const missao = { ...dados, encontrados: [], estado: "ativa" };
  (jogador.missoes ?? (jogador.missoes = [])).push(missao);
  return missao;
}

/**
 * @param {{ exp: number }} jogador
 * @param {Missao} missao
 */
function concluirMissao(jogador, missao) {
  missao.estado = "concluida";
  const exp = RECOMPENSA_EXP_MISSAO[missao.id] ?? 0;
  jogador.exp += exp;
  return exp;
}

/**
 * Resolve a conversa com uma carta da tribo e atualiza as missões.
 * @param {{ exp: number, missoes?: Missao[] }} jogador
 * @param {object} carta
 * @returns {ResultadoConversa}
 */
export function conversarComTribo(jogador, carta) {
  const princesa = obterMissao(jogador, MISSAO_PROCURAR_PRINCESA);
  const guardas = obterMissao(jogador, MISSAO_PROCURAR_GUARDAS);

  if (carta.id === CARTA_PRINCESA_TRIBO.id) {
    if (princesa?.estado === "ativa") {
      princesa.encontrados.push(carta.id);
      const expGanha = concluirMissao(jogador, princesa);
      return {
        falas: [
          "Meus guardas mandaram você? Eles devem estar loucos de preocupação.",
          "Diga a eles que estou bem. A tribo não vai esquecer o que fez.",
        ],
        missao: princesa,
        evento: "concluida",
        expGanha,
      };
    }
    if (guardas?.estado === "ativa") {
      return {
        falas: ["Ainda não encontrou meus guardas? Eles não podem estar longe."],
        missao: guardas,
        evento: "nenhum",
        expGanha: 0,
      };
    }
    if (princesa || guardas) {
      return {
        falas: ["Obrigada mais uma vez, viajante."],
        missao: null,
        evento: "nenhum",
        expGanha: 0,
      };
    }
    const missao = iniciarMissao(jogador, {
      id: MISSAO_PROCURAR_GUARDAS,
      titulo: "Procurar meus guarda-costas",
      descricao: "A princesa se separou da escolta no capim alto. Encontre os dois guardas.",
      alvos: [...IDS_GUARDAS],
    });
    return {
      falas: [
        "Você não é da tribo... mas também não parece um inimigo.",
        "Perdi meus dois guardas no capim alto. Pode procurá-los por mim?",
      ],
      missao,
      evento: "iniciada",
      expGanha: 0,
    };
  }

  // Guardas
  if (guardas?.estado === "ativa") {
    if (!guardas.encontrados.includes(carta.id)) guardas.encontrados.push(carta.id);
    const faltam = guardas.alvos.filter((id) => !guardas.encontrados.includes(id));
    if (!faltam.length) {
      const expGanha = concluirMissao(jogador, guardas);
      return {
        falas: [
          "A princesa está a salvo? Então a escolta está completa de novo.",
          "Você tem a gratidão da tribo, estrangeiro.",
        ],
        missao: guardas,
        evento: "concluida",
        expGanha,
      };
    }
    return {
      falas: [
        "A princesa mandou você? Graças aos céus!",
        "Vou até ela. Meu parceiro ainda está perdido por aí.",
      ],
      missao: guardas,
      evento: "avancou",
      expGanha: 0,
    };
  }
  if (princesa?.estado === "ativa") {
    return {
      falas: ["Alguma notícia da princesa? Continue procurando, por favor."],
      missao: princesa,
      evento: "nenhum",
      expGanha: 0,
    };
  }
  if (princesa || guardas) {
    return {
      falas: ["A tribo lembra de você, estrangeiro."],
      missao: null,
      evento: "nenhum",
      expGanha: 0,
    };
  }
  const missao = iniciarMissao(jogador, {
    id: MISSAO_PROCURAR_PRINCESA,
    titulo: "Procurar a princesa",
    descricao: "A escolta perdeu a princesa de vista na savana. Encontre-a.",
    alvos: [CARTA_PRINCESA_TRIBO.id],
  });
  return {
    falas: [
      "Alto! ...Espere. Você viu a princesa da nossa tribo?",
      "Ela sumiu no capim alto. Se a encontrar, fale com ela por nós.",
    ],
    missao,
    evento: "iniciada",
    expGanha: 0,
  };
}

/**
 * Matar um alvo de missão ativa faz a missão falhar.
 * @param {{ missoes?: Missao[] }} jogador
 * @param {object} carta
 * @returns {Missao | null} missão que falhou
 */
export function registrarAbateNaMissao(jogador, carta) {
  const missao = (jogador.missoes ?? []).find(
    (m) => m.estado === "ativa" && m.alvos.includes(carta?.id),
  );
  if (!missao) return null;
  missao.estado = "falhou";
  return missao;
}

/**
 * A peça está ligada a uma missão: oferece uma nova (tribo ainda sem missão),
 * entregou uma que segue ativa, ou é alvo ainda não encontrado dela.
 * @param {{ missoes?: Missao[] }} jogador
 * @param {object} carta
 */
export function temMissaoPendente(jogador, carta) {
  if (!ehCartaDaTribo(carta)) return false;
  const princesa = obterMissao(jogador, MISSAO_PROCURAR_PRINCESA);
  const guardas = obterMissao(jogador, MISSAO_PROCURAR_GUARDAS);
  if (!princesa && !guardas) return true;
  return [princesa, guardas].some(
    (m) =>
      m?.estado === "ativa" &&
      ((DOADORES_MISSAO[m.id] ?? []).includes(carta.id) ||
        (m.alvos.includes(carta.id) && !m.encontrados.includes(carta.id))),
  );
}

/**
 * Progresso curto para listas (ex.: "1/2").
 * @param {Missao} missao
 */
export function progressoMissao(missao) {
  return `${missao.encontrados.length}/${missao.alvos.length}`;
}
