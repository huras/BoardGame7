/**
 * Combate por desempenho: 1d6 + STR.
 * EXP, níveis, HP e descarte de carta ao morrer.
 */

/** Padrão das casas savannah do sobresolo (abertura do jogo). */
export const PADRAO_SAVANNAH = Object.freeze([1, 1, 2, 2, 3, 3, 4, 4]);
export const CASAS_SAVANNAH = PADRAO_SAVANNAH.length;

export const JOGADOR_INICIAL = Object.freeze({
  id: "jogador",
  nome: "Jogador",
  nivel: 1,
  exp: 0,
  hp: 10,
  hpMax: 10,
  str: 3,
  /** Tokens de comida (pode ser 0.5). */
  comida: 0,
  turnos: 0,
  /** Skill de caça: amplia a zona de acerto do arremesso de lança. */
  cacaNivel: 0,
  cacaExp: 0,
  /** Skill de captura: capture-skill + 1d3 vs 1d(STR×3). */
  capturaNivel: 0,
  capturaExp: 0,
  /** Inventário de cartas objeto (máx. LIMITE_OBJETOS). */
  objetos: Object.freeze([]),
});

/** @deprecated use criarEstadoJogador — mantido para leitura de STR inicial */
export const JOGADOR = JOGADOR_INICIAL;

export const CARTA_BUFALO = Object.freeze({
  id: "cape-buffalo",
  nome: "Búfalo-do-cabo",
  nomeCientifico: "Syncerus caffer",
  str: 2,
  comida: 1,
  cacavel: true,
  capturavel: true,
  fullArt: true,
  bioma: "savannah",
  url: "assets/fire-emblem/cat-womans/savannah/african-cape-buffalo-syncerus-caffer.jpg",
  imagemCaca: "assets/fire-emblem/cat-womans/savannah/african-cape-buffalo-syncerus-caffer-piece.png",
  olharCaca: 1,
  texto:
    "Herbívoro de temperamento explosivo. Quando investe, o desempenho dele (1d6 + STR) decide se você segura o embate ou sangra na poeira. Derrota: +1 comida; caça: o dobro; captura disponível.",
});

export const CARTA_ZEBRA_GREVY = Object.freeze({
  id: "grevys-zebra",
  nome: "Zebra-de-grévy",
  nomeCientifico: "Equus grevyi",
  str: 1,
  comida: 0.5,
  cacavel: true,
  capturavel: true,
  fullArt: true,
  bioma: "savannah",
  url: "assets/fire-emblem/cat-womans/savannah/grevys-zebra.jpg",
  imagemCaca: "assets/fire-emblem/cat-womans/savannah/grevys-zebra-piece.png",
  olharCaca: -1,
  texto:
    "A maior das zebras, mas cautelosa. Pouca força de embate (STR 1). Derrota: +½ comida; caça: o dobro; captura disponível.",
});

export const CARTA_ZEBRA = Object.freeze({
  id: "plains-zebra",
  nome: "Zebra-da-planície",
  nomeCientifico: "Equus quagga",
  str: 3,
  comida: 1,
  cacavel: true,
  capturavel: true,
  fullArt: true,
  bioma: "savannah",
  url: "assets/fire-emblem/cat-womans/savannah/plains-zebra-equus-quagga.jpg",
  imagemCaca: "assets/fire-emblem/cat-womans/savannah/plains-zebra-equus-quagga-piece.png",
  olharCaca: 1,
  texto:
    "Ágil e territorial. O coice (STR 3) decide o embate. Derrota: +1 comida; caça: o dobro; captura disponível.",
});

/**
 * Recorte com fundo transparente: a face usa a arte do tile onde foi comprada.
 * `imagemPeca` fica pronta para quando a caçadora andar pelo tabuleiro.
 */
export const CARTA_CACADORA_PRIMITIVA = Object.freeze({
  id: "primitive-hunter-1",
  nome: "Caçadora primitiva",
  nomeCientifico: "Caça Lv.3",
  str: 4,
  comida: 0,
  habilidades: Object.freeze({ caca: 3 }),
  cacavel: false,
  capturavel: false,
  composicao: "recorte",
  bioma: "savannah",
  url: "assets/fire-emblem/cat-womans/savannah/primitive-hunter-1-dialog.png",
  imagemPeca: "assets/fire-emblem/cat-womans/savannah/primitive-hunter-1-board-piece.png",
  texto:
    "Rastreia a presa pelo capim alto e não erra o golpe. Embate pesado (STR 4); caçadora experiente (Caça Lv.3).",
});

const PASTA_SAVANNAH = "assets/fire-emblem/cat-womans/savannah";

/** Princesa da tribo; na história anda escoltada pelos dois guardas. */
export const CARTA_PRINCESA_TRIBO = Object.freeze({
  id: "primitive-tribe-princess-1",
  nome: "Princesa da tribo",
  nomeCientifico: "Princesa",
  str: 6,
  comida: 0,
  cacavel: false,
  capturavel: false,
  conversavel: true,
  composicao: "recorte",
  bioma: "savannah",
  url: `${PASTA_SAVANNAH}/primitive-tribe-princess-1-dialog.png`,
  imagemPeca: `${PASTA_SAVANNAH}/primitive-tribe-princess-1-piece.png`,
  escolta: Object.freeze([
    "primitive-tribe-princess-guard-1",
    "primitive-tribe-princess-guard-2",
  ]),
  texto:
    "Herdeira da tribo, nunca anda sozinha: dois guardas ainda mais fortes a escoltam. Embate duro (STR 6).",
});

export const CARTA_GUARDA_PRINCESA_1 = Object.freeze({
  id: "primitive-tribe-princess-guard-1",
  nome: "Guarda da princesa",
  nomeCientifico: "Escolta",
  str: 7,
  comida: 0,
  cacavel: false,
  capturavel: false,
  conversavel: true,
  composicao: "recorte",
  bioma: "savannah",
  url: `${PASTA_SAVANNAH}/primitive-tribe-princess-guard-1-dialog.png`,
  imagemPeca: `${PASTA_SAVANNAH}/primitive-tribe-princess-guard-1-piece.png`,
  protege: CARTA_PRINCESA_TRIBO.id,
  texto:
    "Primeira lança da escolta da princesa. Não recua um passo (STR 7).",
});

export const CARTA_GUARDA_PRINCESA_2 = Object.freeze({
  id: "primitive-tribe-princess-guard-2",
  nome: "Guarda da princesa",
  nomeCientifico: "Escolta",
  str: 8,
  comida: 0,
  cacavel: false,
  capturavel: false,
  conversavel: true,
  composicao: "recorte",
  bioma: "savannah",
  url: `${PASTA_SAVANNAH}/primitive-tribe-princess-guard-2-dialog.png`,
  imagemPeca: `${PASTA_SAVANNAH}/primitive-tribe-princess-guard-2-piece.png`,
  protege: CARTA_PRINCESA_TRIBO.id,
  texto:
    "Segunda guarda da escolta: vigia o capim enquanto a princesa passa (STR 8).",
});

/** Savannah 4: a caçadora divide os tiles com a princesa e a escolta. */
export const CARTAS_TRIBO_SAVANNAH = Object.freeze([
  CARTA_CACADORA_PRIMITIVA,
  CARTA_PRINCESA_TRIBO,
  CARTA_GUARDA_PRINCESA_1,
  CARTA_GUARDA_PRINCESA_2,
]);

/** Savannah 1: Grévy STR1 · 2: búfalo STR2 · 3: planície STR3 · 4: tribo (STR 4–8). */
export const CARTAS_SAVANNAH = Object.freeze([
  CARTA_ZEBRA_GREVY,
  CARTA_BUFALO,
  CARTA_ZEBRA,
  ...CARTAS_TRIBO_SAVANNAH,
]);

/**
 * @param {{ savannahIndice?: number } | null | undefined} casa
 * @param {() => number} [aleatorio]
 */
export function cartaSavannahDaCasa(casa, aleatorio = Math.random) {
  const indice = casa?.savannahIndice ?? 1;
  if (indice <= 1) return CARTA_ZEBRA_GREVY;
  if (indice === 2) return CARTA_BUFALO;
  if (indice === 3) return CARTA_ZEBRA;
  const i = Math.floor(aleatorio() * CARTAS_TRIBO_SAVANNAH.length);
  return CARTAS_TRIBO_SAVANNAH[Math.min(i, CARTAS_TRIBO_SAVANNAH.length - 1)];
}

/**
 * Cartas-recorte herdam a arte do tile onde foram compradas.
 * A instância resultante acompanha a carta (resíduo, golpe, reencontro).
 * `idCasaFundo` guarda a origem da arte: a peça pode andar, o fundo não muda.
 * @template {object} T
 * @param {T} carta
 * @param {{ url?: string, fundoVnUrl?: string | null } | null | undefined} imagemTile
 * @param {number} [idCasaFundo]
 * @returns {T}
 */
export function vincularFundoDoTile(carta, imagemTile, idCasaFundo) {
  if (carta?.composicao !== "recorte" || carta.fundoUrl) return carta;
  return {
    ...carta,
    fundoUrl: imagemTile?.url ?? null,
    fundoVnUrl: imagemTile?.fundoVnUrl ?? null,
    idCasaFundo: idCasaFundo ?? null,
  };
}

/**
 * Bônus fibonacci do custo de nível: Lv1→2 = 0; depois 3, 5, 8, 13…
 * @param {number} nivelAtual
 */
export function bonusExpNivel(nivelAtual) {
  if (nivelAtual <= 1) return 0;
  let a = 3;
  let b = 5;
  if (nivelAtual === 2) return a;
  if (nivelAtual === 3) return b;
  for (let i = 4; i <= nivelAtual; i += 1) {
    const prox = a + b;
    a = b;
    b = prox;
  }
  return b;
}

/**
 * EXP necessária para passar de `nivelAtual` → `nivelAtual + 1`.
 * 7 · 7+3 · 7+5 · 7+8 · …
 * @param {number} nivelAtual
 */
export function custoExpParaSubir(nivelAtual) {
  return 7 + bonusExpNivel(nivelAtual);
}

export function criarEstadoJogador() {
  return {
    id: JOGADOR_INICIAL.id,
    nome: JOGADOR_INICIAL.nome,
    nivel: JOGADOR_INICIAL.nivel,
    exp: JOGADOR_INICIAL.exp,
    hp: JOGADOR_INICIAL.hp,
    hpMax: JOGADOR_INICIAL.hpMax,
    str: JOGADOR_INICIAL.str,
    comida: JOGADOR_INICIAL.comida,
    turnos: JOGADOR_INICIAL.turnos,
    cacaNivel: JOGADOR_INICIAL.cacaNivel,
    cacaExp: JOGADOR_INICIAL.cacaExp,
    capturaNivel: JOGADOR_INICIAL.capturaNivel,
    capturaExp: JOGADOR_INICIAL.capturaExp,
    objetos: [],
    /** @type {import("./missoes.js").Missao[]} */
    missoes: [],
  };
}

/**
 * @returns {1|2|3|4|5|6}
 */
export function rolar1d6Combate() {
  return /** @type {1|2|3|4|5|6} */ (1 + Math.floor(Math.random() * 6));
}

/**
 * @param {number} str
 * @param {number} [dado]
 */
export function desempenho(str, dado = rolar1d6Combate()) {
  return { dado, str, total: dado + str };
}

/**
 * @param {{ str: number, nome?: string, nivel?: number, hp?: number, hpMax?: number }} jogador
 * @param {{ str: number, nome?: string, url?: string }} inimigo
 */
export function resolverCombate(jogador, inimigo = CARTA_BUFALO) {
  const ladoJogador = desempenho(jogador.str);
  const ladoInimigo = desempenho(inimigo.str);
  let resultado = "empate";
  if (ladoJogador.total > ladoInimigo.total) resultado = "vitoria";
  else if (ladoJogador.total < ladoInimigo.total) resultado = "derrota";
  return Object.freeze({
    jogador: Object.freeze({ ...jogador, ...ladoJogador }),
    inimigo: Object.freeze({ ...inimigo, ...ladoInimigo }),
    resultado,
  });
}

/** Dano mínimo ao perder, mesmo com STR maior que a do inimigo. */
export const DANO_MINIMO_DERROTA = 1;

/**
 * Dano da derrota: STR do inimigo − STR do jogador (mínimo 1).
 * @param {number} strInimigo
 * @param {number} strJogador STR efetiva (com bônus de objetos)
 */
export function danoDerrota(strInimigo, strJogador) {
  return Math.max(DANO_MINIMO_DERROTA, (strInimigo ?? 0) - (strJogador ?? 0));
}

/**
 * Vitória: +EXP = STR da carta (carta morre / descarta).
 * Derrota: HP − (STR do inimigo − STR do jogador), mínimo 1.
 * @param {ReturnType<typeof criarEstadoJogador>} jogador
 * @param {{ str: number }} inimigo
 * @param {"vitoria"|"derrota"|"empate"} resultado
 */
export function aplicarResultadoCombate(jogador, inimigo, resultado) {
  const efeitos = {
    expGanha: 0,
    dano: 0,
    comidaGanha: 0,
    descartou: false,
  };
  if (resultado === "vitoria") {
    efeitos.expGanha = inimigo.str;
    efeitos.descartou = true;
    efeitos.comidaGanha = inimigo.comida ?? 0;
    jogador.exp += inimigo.str;
    if (efeitos.comidaGanha) {
      jogador.comida = (jogador.comida ?? 0) + efeitos.comidaGanha;
    }
  } else if (resultado === "derrota") {
    efeitos.dano = danoDerrota(inimigo.str, jogador.str);
    jogador.hp = Math.max(0, jogador.hp - efeitos.dano);
  }
  return efeitos;
}

/**
 * Aplica o desfecho de `resolverCombate` em quem lutou (jogador ou rival).
 * Derrota usa a STR efetiva do lado de quem lutou (com objetos).
 * @param {{ hp: number, exp: number, comida?: number, str: number }} lutador
 * @param {ReturnType<typeof resolverCombate>} luta
 */
export function aplicarDesfechoLuta(lutador, luta) {
  if (luta.resultado !== "derrota") {
    return aplicarResultadoCombate(lutador, luta.inimigo, luta.resultado);
  }
  const dano = danoDerrota(luta.inimigo.str, luta.jogador.str);
  lutador.hp = Math.max(0, lutador.hp - dano);
  return { expGanha: 0, dano, comidaGanha: 0, descartou: false };
}

/**
 * @param {ReturnType<typeof criarEstadoJogador>} jogador
 */
export function podeSubirNivel(jogador) {
  return jogador.exp >= custoExpParaSubir(jogador.nivel);
}

/**
 * Consome EXP e sobe 1 nível, aplicando +1 HP ou +1 STR.
 * @param {ReturnType<typeof criarEstadoJogador>} jogador
 * @param {"hp"|"str"} escolha
 */
export function aplicarNivel(jogador, escolha) {
  const custo = custoExpParaSubir(jogador.nivel);
  if (jogador.exp < custo) return false;
  jogador.exp -= custo;
  jogador.nivel += 1;
  if (escolha === "hp") {
    jogador.hpMax += 1;
    jogador.hp += 1;
  } else {
    jogador.str += 1;
  }
  return true;
}

/**
 * @param {number} indiceCasa 0-based no sobresolo
 */
export function savannahDaCasa(indiceCasa) {
  if (indiceCasa < 0 || indiceCasa >= PADRAO_SAVANNAH.length) return null;
  return PADRAO_SAVANNAH[indiceCasa];
}
