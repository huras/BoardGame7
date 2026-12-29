/**
 * Pontos de interesse investigáveis na exploração.
 * linhas: string (vira narração) ou { texto, modo?, retrato? }.
 * @typedef {{
 *   id: string,
 *   tipo: "ruina" | "arvore" | "palicada" | "cabana" | "interior" | "item" | "moita" | "fogueira" | "recurso" | "missao",
 *   x: number,
 *   y: number,
 *   titulo: string,
 *   linhas: Array<string | { texto: string, modo?: string, retrato?: string }>,
 *   umaVez?: boolean,
 *   acaoMissao?: "coletarEspada" | "revelarMoita",
 *   acaoAldeia?: "painelTrabalho" | "painelMissoes",
 * }} Investigavel
 */

/** @type {Record<string, Investigavel>} */
export const INVESTIGAVEIS = {
  "inv-espada-isekai": {
    id: "inv-espada-isekai",
    tipo: "item",
    x: 4,
    y: 5,
    titulo: "Espada enferrujada",
    linhas: [
      "No meio da folhagem úmida, uma lâmina enferrujada brilha fraca sob a luz filtrada.",
      {
        modo: "pensamento",
        texto: "Sem arma, duvido que socos resolvam… Melhor pegar.",
      },
    ],
    umaVez: true,
    acaoMissao: "coletarEspada",
  },
  "inv-moita-irmas": {
    id: "inv-moita-irmas",
    tipo: "moita",
    x: 3,
    y: 1,
    titulo: "Moita agitada",
    linhas: [
      "A touceira ainda treme onde o slime batia. Erva amassada, cheiro de suor alheio.",
      {
        modo: "pensamento",
        texto: "Tem alguém escondido aí dentro…",
      },
    ],
    umaVez: true,
    acaoMissao: "revelarMoita",
  },
  "inv-moita-irmas-sul": {
    id: "inv-moita-irmas-sul",
    tipo: "moita",
    x: 3,
    y: 8,
    titulo: "Moita sul",
    linhas: [
      "Outra touceira densa. O cheiro de erva amassada sobe com o vento do sul.",
    ],
    umaVez: false,
  },
  "inv-ruina-portal": {
    id: "inv-ruina-portal",
    tipo: "ruina",
    x: 3,
    y: 5,
    titulo: "Altar do portal",
    linhas: [
      "O anel rachado ainda cheira a ozônio. Foi daqui que o buraco de luz me cuspiu.",
      "Pedestais nos cantos, pedras soltas no chão — alguém ergueu isso de propósito.",
      {
        modo: "pensamento",
        texto: "Se abriu uma vez… pode abrir de novo?",
      },
    ],
    umaVez: false,
  },
  "inv-ruina-escrita": {
    id: "inv-ruina-escrita",
    tipo: "ruina",
    x: 5,
    y: 3,
    titulo: "Pedra inscrita",
    linhas: [
      "Está escrito em uma língua que não entendo.",
      {
        modo: "pensamento",
        texto: "Nem parece alfabeto humano…",
      },
    ],
  },
  "inv-ruina-coluna-ne": {
    id: "inv-ruina-coluna-ne",
    tipo: "ruina",
    x: 3,
    y: 3,
    titulo: "Coluna quebrada",
    linhas: [
      "Uma coluna rachada no chão. O musgo cresceu por cima das fraturas.",
    ],
  },
  "inv-ruina-muro-o": {
    id: "inv-ruina-muro-o",
    tipo: "ruina",
    x: 2,
    y: 4,
    titulo: "Muro desabado",
    linhas: [
      "Pedras empilhadas sem argamassa. Bloqueiam o passo — e ponto.",
    ],
  },
  "inv-ruina-muro-l": {
    id: "inv-ruina-muro-l",
    tipo: "ruina",
    x: 4,
    y: 4,
    titulo: "Muro rachado",
    linhas: [
      "Um trecho de muralha baixo. Buraco no meio, como se algo tivesse passado à força.",
    ],
  },
  "inv-ruina-anel": {
    id: "inv-ruina-anel",
    tipo: "ruina",
    x: 2,
    y: 6,
    titulo: "Coluna partida",
    linhas: [
      "Musgo cobre o que sobrou de um altar. Runas rasas demais para ler.",
      "Só o frio na espinha permanece.",
    ],
  },
  "inv-ruina-piso-s": {
    id: "inv-ruina-piso-s",
    tipo: "ruina",
    x: 3,
    y: 4,
    titulo: "Laje do anel",
    linhas: [
      "Laje andável do anel. Arranhões circulares no chão apontam para o altar.",
    ],
  },
  "inv-ruina-coluna-so": {
    id: "inv-ruina-coluna-so",
    tipo: "ruina",
    x: 3,
    y: 6,
    titulo: "Entulho de coluna",
    linhas: [
      "Fragmentos de coluna espalhados no chão. Nada útil — só pedra e musgo.",
    ],
  },
  "inv-ruina-muro-se": {
    id: "inv-ruina-muro-se",
    tipo: "ruina",
    x: 4,
    y: 6,
    titulo: "Muro do sudeste",
    linhas: [
      "Pilha densa de pedra. Não dá para passar por cima.",
    ],
  },
  "inv-ruina-coluna-s": {
    id: "inv-ruina-coluna-s",
    tipo: "ruina",
    x: 3,
    y: 7,
    titulo: "Base de coluna",
    linhas: [
      "Só a base restou. O fuste deve ter tombado há séculos.",
    ],
  },
  "inv-ruina-coluna-se": {
    id: "inv-ruina-coluna-se",
    tipo: "ruina",
    x: 5,
    y: 7,
    titulo: "Coluna caída",
    linhas: [
      "Uma coluna inteira deitada no chão. Peso demais para mover.",
    ],
  },
  "inv-arvore-clareira-1": {
    id: "inv-arvore-clareira-1",
    tipo: "arvore",
    x: 3,
    y: 1,
    titulo: "Árvore densa",
    linhas: [
      "Folhas úmidas. Um ninho vazio. Nada de útil… por enquanto.",
    ],
  },
  "inv-arvore-clareira-2": {
    id: "inv-arvore-clareira-2",
    tipo: "arvore",
    x: 8,
    y: 1,
    titulo: "Árvore torta",
    linhas: [
      "A casca traz cortes recentes — marcas de lâmina pequena, talvez goblin.",
    ],
  },
  "inv-arvore-s2-a": {
    id: "inv-arvore-s2-a",
    tipo: "arvore",
    x: 3,
    y: 1,
    titulo: "Moita alta",
    linhas: [
      "Foi daqui que Brekka e Brika observavam os slimes.",
      "Ainda se vê o amassado onde elas se esconderam.",
    ],
  },
  "inv-arvore-s2-b": {
    id: "inv-arvore-s2-b",
    tipo: "arvore",
    x: 12,
    y: 1,
    titulo: "Árvore da margem",
    linhas: ["O vento traz cheiro de rio mais adiante."],
  },
  "inv-arvore-s4-ponte": {
    id: "inv-arvore-s4-ponte",
    tipo: "arvore",
    x: 3,
    y: 11,
    titulo: "Árvore da margem sul",
    linhas: [
      "Daqui as caçadoras vigiavam as pontes.",
      "Pegadas de lobo ainda não — só lama e pressa.",
    ],
  },
  "inv-palicada-portao": {
    id: "inv-palicada-portao",
    tipo: "palicada",
    x: 7,
    y: 19,
    titulo: "Portão da paliçada",
    linhas: [
      "Estacas afiadas, corda grossa, cheiro de resina.",
      "Um único vão — quem controla o portão controla a aldeia.",
    ],
  },
  "inv-palicada-norte": {
    id: "inv-palicada-norte",
    tipo: "palicada",
    x: 7,
    y: 10,
    titulo: "Paliçada norte",
    linhas: [
      "A madeira ainda está intacta. Do outro lado, a clareira onde os rivais atacaram.",
    ],
  },
  "inv-cabana-forte": {
    id: "inv-cabana-forte",
    tipo: "cabana",
    x: 4,
    y: 18,
    titulo: "Cabana (Forte)",
    linhas: [
      "Cabana elevada em palafitas, reforçada como posto de defesa.",
      "A porta range — dá para entrar.",
    ],
  },
  "inv-fogueira-aldeia": {
    id: "inv-fogueira-aldeia",
    tipo: "fogueira",
    x: 4,
    y: 22,
    titulo: "Fogueira",
    linhas: [
      "Pedras enegrecidas cercam o fogo. Cheiro de resina e carne assada.",
      {
        modo: "pensamento",
        texto: "O coração quente da aldeia…",
      },
    ],
  },
  "inv-interior-cabana-forte": {
    id: "inv-interior-cabana-forte",
    tipo: "interior",
    x: 3,
    y: 2,
    titulo: "Interior — Cabana (Forte)",
    linhas: [
      "Esteiras, lanças, um baú com corda ritual no fundo.",
      "Abrigo e arsenal — a aldeia não deixa o posto vazio.",
    ],
  },
  "inv-vila-portao": {
    id: "inv-vila-portao",
    tipo: "palicada",
    x: 12,
    y: 18,
    titulo: "Portão da aldeia",
    linhas: [
      "Estacas abertas para o caminho do posto. A vila respira protegida por dentro.",
    ],
  },
  "inv-vila-cabana-nw": {
    id: "inv-vila-cabana-nw",
    tipo: "cabana",
    x: 14,
    y: 15,
    titulo: "Cabana norte",
    linhas: [
      "Fumaça fina sobe do teto de palha. Famílias goblin dividem esteiras e panelas.",
    ],
  },
  "inv-vila-cabana-ne": {
    id: "inv-vila-cabana-ne",
    tipo: "cabana",
    x: 26,
    y: 15,
    titulo: "Cabana leste",
    linhas: [
      "Redes de caça penduradas na varanda. Cheiro de couro e resina.",
    ],
  },
  "inv-vila-cabana-sw": {
    id: "inv-vila-cabana-sw",
    tipo: "cabana",
    x: 14,
    y: 23,
    titulo: "Cabana sul",
    linhas: [
      "Goblins correteiam sob as palafitas. Um cesto de raízes tombeia.",
    ],
  },
  "inv-vila-cabana-chefe": {
    id: "inv-vila-cabana-chefe",
    tipo: "cabana",
    x: 26,
    y: 23,
    titulo: "Cabana do Chefe",
    linhas: [
      "Maior que as outras, reforçada com ossos e corda ritual.",
      "A porta range — dá para entrar.",
    ],
  },
  "inv-vila-fogueira": {
    id: "inv-vila-fogueira",
    tipo: "fogueira",
    x: 20,
    y: 18,
    titulo: "Fogueira central",
    linhas: [
      "O coração da aldeia. Em volta, pedras enegrecidas e bancos de tronco.",
      {
        modo: "pensamento",
        texto: "Daqui a tribo se organiza…",
      },
    ],
  },
  "inv-aldeia-madeira": {
    id: "inv-aldeia-madeira",
    tipo: "recurso",
    x: 8,
    y: 17,
    titulo: "Galpão de madeira",
    linhas: [
      "Fora do portão: rack de machados e toros cortados. Lenhadores depositam na frente do galpão.",
      "A madeira só entra no estoque da aldeia quando o dia passa.",
    ],
    acaoAldeia: "painelTrabalho",
  },
  "inv-aldeia-fazenda-norte": {
    id: "inv-aldeia-fazenda-norte",
    tipo: "fazenda",
    x: 22,
    y: 15,
    titulo: "Fazenda de nabos (norte)",
    linhas: [
      "Canteiros de terra escura e nabos roxos — comida de goblin de verdade.",
      "Só cabe uma pessoa cuidando desta fazenda.",
    ],
    acaoAldeia: "painelTrabalho",
  },
  "inv-aldeia-fazenda-sul": {
    id: "inv-aldeia-fazenda-sul",
    tipo: "fazenda",
    x: 22,
    y: 20,
    titulo: "Fazenda de nabos (sul)",
    linhas: [
      "Mais nabos, mais folhas. O cheiro agrada a tribo inteira.",
      "Uma unidade por fazenda — duas no máximo na aldeia.",
    ],
    acaoAldeia: "painelTrabalho",
  },
  "inv-aldeia-missoes": {
    id: "inv-aldeia-missoes",
    tipo: "missao",
    x: 21,
    y: 19,
    titulo: "Quadro de missões",
    linhas: [
      "Marcas de carvão na madeira: rotas, ameaças, pedidos da tribo.",
      {
        modo: "pensamento",
        texto: "Daqui posso mandar o grupo pra fora…",
      },
    ],
    acaoAldeia: "painelMissoes",
  },
};

/**
 * @param {string} id
 * @returns {Investigavel | null}
 */
export function obterInvestigavel(id) {
  return INVESTIGAVEIS[id] || null;
}

/**
 * @param {string[]} ids
 * @returns {Map<string, Investigavel>}
 */
export function indiceInvestigaveisPorTile(ids) {
  /** @type {Map<string, Investigavel>} */
  const mapa = new Map();
  for (const id of ids || []) {
    const inv = obterInvestigavel(id);
    if (!inv) continue;
    mapa.set(`${inv.x},${inv.y}`, inv);
  }
  return mapa;
}

/**
 * @param {string[] | null | undefined} ids
 * @param {number} x
 * @param {number} y
 * @returns {Investigavel | null}
 */
export function obterInvestigavelEm(ids, x, y) {
  if (!ids?.length) return null;
  return indiceInvestigaveisPorTile(ids).get(`${x},${y}`) || null;
}

/**
 * Primeira linha de texto do investigável (pra tooltip).
 * @param {Investigavel | null | undefined} inv
 * @returns {string}
 */
export function resumoInvestigavel(inv) {
  if (!inv?.linhas?.length) return "";
  const linha = inv.linhas[0];
  if (typeof linha === "string") return linha;
  return linha?.texto || "";
}
