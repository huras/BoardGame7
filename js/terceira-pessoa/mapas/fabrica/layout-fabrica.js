/**
 * Planta da Fábrica de Androides Pratas (dados puros, sem Three.js).
 *
 * Eixos: +X leste, −Z norte; 1 unidade = 1 m; piso em y = 0.
 * Salas e conectores são retângulos na grade de 1 m que nunca se sobrepõem: onde dois se
 * encostam há passagem; em todo o resto o blockout levanta parede (ver blockout-fabrica.js).
 * `teto: null` = céu aberto (a parede em volta sobe até `alturaParede`).
 *
 *  N  +----------------------------------------------------------------+
 *     |      aLongo ======> FUNDIÇÃO (bombsite A) <=== ctA2 / ctA       |
 *     | PÁTIO                   ^ aCurto (escada)              |        |
 *  TR | (docas)  oeste ==> SALÃO DE MONTAGEM (arena) ==> leste  CONTROLE| CT
 *     |   |                     v conSul                        |        |
 *     |   túnel ==========> PINTURA (bombsite B) <====== sul2 / sul1    |
 *  S  +----------------------------------------------------------------+
 */

export const LIMITES = { x: [-47, 47], z: [-37, 37] };

/**
 * @typedef {{ id: string, nome: string, x: [number, number], z: [number, number], teto: number | null,
 *   piso: string, alturaParede?: number }} Sala
 *   piso: chave do material do chão em materiais-fabrica.js
 */

/** @type {Sala[]} */
export const SALAS = [
  { id: "patio", nome: "Pátio de carga", x: [-46, -30], z: [-30, 18], teto: null, alturaParede: 9, piso: "asfalto" },
  { id: "salao", nome: "Salão de montagem", x: [-20, 20], z: [-12, 12], teto: 14, piso: "pisoPolido" },
  { id: "controle", nome: "Sala de controle", x: [30, 46], z: [-12, 12], teto: 5, piso: "piso" },
  { id: "fundicao", nome: "Fundição", x: [-6, 26], z: [-36, -20], teto: 12, piso: "piso" },
  { id: "pintura", nome: "Pintura e testes", x: [-24, 4], z: [16, 36], teto: 8, piso: "pisoPolido" },
  // Conectores
  { id: "oeste", nome: "Portão oeste", x: [-30, -20], z: [-3, 3], teto: 7, piso: "piso" },
  { id: "leste", nome: "Corredor leste", x: [20, 30], z: [-4, 4], teto: 4.5, piso: "piso" },
  { id: "aLongo", nome: "A longo", x: [-30, -6], z: [-30, -24], teto: 5, piso: "piso" },
  { id: "aCurto", nome: "A curto", x: [12, 18], z: [-20, -12], teto: 8, piso: "piso" },
  { id: "ctA", nome: "Corredor CT-A", x: [30, 36], z: [-30, -12], teto: 5, piso: "piso" },
  { id: "ctA2", nome: "Corredor CT-A (curva)", x: [26, 30], z: [-30, -24], teto: 5, piso: "piso" },
  { id: "conSul", nome: "Conector sul", x: [-12, -6], z: [12, 16], teto: 4.5, piso: "piso" },
  { id: "sul1", nome: "Corredor CT-B (curva)", x: [30, 36], z: [12, 22], teto: 5, piso: "piso" },
  { id: "sul2", nome: "Corredor CT-B", x: [4, 30], z: [16, 22], teto: 5, piso: "piso" },
  { id: "tunel", nome: "Túnel de manutenção", x: [-30, -27], z: [14, 32], teto: 3.2, piso: "piso" },
  { id: "tunel2", nome: "Túnel de manutenção (saída)", x: [-27, -24], z: [28, 32], teto: 3.2, piso: "piso" },
  // Vão na parede leste da sala de controle: a porta 1 do laboratório subterrâneo (laboratorio/).
  { id: "acessoLab", nome: "Acesso ao laboratório", x: [46, 47], z: [-2, 2], teto: 4, piso: "piso" },
];

/** Linha de montagem do salão: esteira ao longo de X, estações a cada `passo` metros. */
export const LINHA = {
  z: 0,
  zEsteira: -6,
  x: [-22, 22],
  alturaEsteira: 0.9,
  larguraEsteira: 1.5,
  passo: 4,
  /** Posições de parada: x = xPrimeira + passo·k, k = 0..paradas−1. */
  xPrimeira: -18,
  paradas: 10,
  /** Ciclo de takt (s): quanto dura o avanço e quanto dura o trabalho parado. */
  takt: { avanco: 1.6, trabalho: 4.6 },
  zRobosNorte: -7.9,
  zRobosSul: -4.1,
  cerca: -2.5,
};

/** Passarela que cruza a linha até o A curto, e a escada que sobe do salão. */
export const PASSARELA_A = { x: [12, 18], z: [-12, -1], y: 4.5, escada: { x: 16, z: 8, largura: 3, comprimento: 9 } };

/** Patamar e escada dentro do A curto (descem do nível da passarela até a fundição). */
export const ESCADA_A_CURTO = { x: [12, 18], patamar: [-14, -12], pe: -20 };

/**
 * Marcos para os modos de jogo.
 * spawn: centro, raio e rumo (rad) para onde o time olha ao nascer.
 * bombsite: volume no piso.
 * arenaLuta: faixa de luta estilo Mortal Kombat (eixo X), com a linha de montagem ao fundo.
 */
export const PONTOS = {
  spawnTR: { centro: [-40, 0, 0], raio: 4, rumo: Math.PI / 2 },
  spawnCT: { centro: [40, 0, 0], raio: 4, rumo: -Math.PI / 2 },
  bombsiteA: { x: [4, 16], z: [-31, -22], nome: "A", sala: "fundicao" },
  bombsiteB: { x: [-16, -4], z: [25, 34], nome: "B", sala: "pintura" },
  arenaLuta: {
    centro: [0, 0, 1.5],
    eixo: [1, 0, 0],
    largura: 24,
    profundidade: 6,
    camera: { posicao: [0, 2.2, 10.6], alvo: [0, 1.3, 1.5] },
  },
};

/** Onde a exploração começa: na beira da arena, olhando para a linha de montagem. */
export const PONTO_INICIAL = [0, 0, 7];
