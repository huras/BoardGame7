/**
 * Medidas da galeria de hangares (dados puros, sem Three.js).
 *
 * Quinze baías lado a lado ao longo de X, sem parede entre elas, feitas para naves de ~130 m
 * (dez vezes a Estrela de Fogo). O fundo (norte, z = `fundo`) é a fachada de serviço; a frente
 * (sul, z = `frente`) é aberta para o cânion. Cada baía é cortada por costelas octogonais a cada
 * `costela.passo` m; só os pórticos (nas divisas das baías) descem até o chão na frente, então o
 * vão para o cânion tem a largura inteira da baía.
 *
 *        perfil interno no plano (z, y):   C ________________ D
 *                                         /                  \
 *                                       B                      E   ← verga (viga frontal)
 *                                       |                      |
 *                                       A (fundo)      (frente) F
 */

export const GALERIA = Object.freeze({
  baias: 15,
  /** Baía da Estrela de Fogo (1..15) e o X do centro dela (alinhado com o tubo 1). */
  baiaEstrela: 7,
  centroEstrela: 8,
  largura: 160,
  fundo: 30,
  frente: 180,
  piso: 0,
  /** Altura interna das pernas: também o vão livre para o cânion, embaixo da verga. */
  pe: 70,
  topo: 92,
  /** Recuo do chanfro em z (o chanfro sobe de `pe` a `topo`). */
  chanfro: 22,
  costela: Object.freeze({ passo: 20, largura: 2.4, espessura: 3.4 }),
  portico: Object.freeze({ largura: 6, espessura: 5.5 }),
  verga: Object.freeze({ altura: 6, profundidade: 4.5 }),
  laje: 1.2,
  /** Fachada de serviço no fundo: módulos empilhados a partir de `base`, avançando `profundidade`. */
  fachada: Object.freeze({ profundidade: 8, base: 8, niveis: 3, alturaNivel: 7 }),
  /** Vão no centro de cada baía: a escotilha do tubo 1 na baía 7, portas seladas nas outras. */
  porta: Object.freeze({ largura: 4, altura: 4 }),
});

/**
 * Escada de marinheiro de cada baía (x local à baía), do chão ao primeiro nível da fachada:
 * o plano dos degraus fica `recuo` m à frente da borda da passarela, com uma ponte de grade até ela.
 */
export const ESCADA_MARINHEIRO = Object.freeze({ x: 20, recuo: 0.3, largura: 0.8 });

export const X_INICIO = GALERIA.centroEstrela - (GALERIA.baiaEstrela - 0.5) * GALERIA.largura;
export const X_FIM = X_INICIO + GALERIA.baias * GALERIA.largura;

/** @param {number} k baía 1..15 */
export function centroBaia(k) {
  return X_INICIO + (k - 0.5) * GALERIA.largura;
}

/** Baía (1..15) que contém o X (as pontas ficam presas na primeira e na última). */
export function baiaEm(x) {
  const k = Math.floor((x - X_INICIO) / GALERIA.largura) + 1;
  return Math.min(GALERIA.baias, Math.max(1, k));
}

/** X dos pórticos: as divisas das baías, das duas pontas inclusive (16). */
export function xPorticos() {
  return Array.from({ length: GALERIA.baias + 1 }, (_, i) => X_INICIO + i * GALERIA.largura);
}

/** X local (em relação ao centro da baía) das costelas: meio passo fora do centro, que fica livre para a porta. */
export function xCostelasLocais() {
  const { passo } = GALERIA.costela;
  const n = Math.round(GALERIA.largura / passo);
  return Array.from({ length: n }, (_, i) => -GALERIA.largura / 2 + passo / 2 + i * passo);
}

/** X das costelas intermediárias (sem pernas na frente) de todas as baías. */
export function xCostelas() {
  const locais = xCostelasLocais();
  const saida = [];
  for (let k = 1; k <= GALERIA.baias; k += 1) for (const x of locais) saida.push(centroBaia(k) + x);
  return saida;
}

/** Perfil interno A..F no plano (z, y). */
export function perfilInterno() {
  const { fundo, frente, piso, pe, topo, chanfro } = GALERIA;
  return [
    [fundo, piso],
    [fundo, pe],
    [fundo + chanfro, topo],
    [frente - chanfro, topo],
    [frente, pe],
    [frente, piso],
  ];
}

/** Plataforma da Estrela de Fogo na baía 7, perto da frente, com a nave de nariz para o cânion. */
export const PLATAFORMA = Object.freeze({
  centro: Object.freeze([28, 92]),
  raio: 7.4,
  topo: 0.3,
  /** Altura (acima do topo) em que a nave paira e gira antes de descer. */
  pairar: 14,
});
export const BARREIRA = Object.freeze({ raio: 8.1, altura: 4.6 });
/** Rumo da nave pousada: nariz para o sul (o cânion), escada (lado −X da nave) para oeste. */
export const RUMO_NAVE = 0;

/** Berços vazios das naves grandes (em relação ao centro da baía): selas ao longo de z. */
export const BERCOS = Object.freeze({
  selas: Object.freeze([62, 104, 146]),
  largura: 34,
  altura: 11,
  profundidade: 7,
});

/** Onde a exploração começa: perto da escotilha da baía 7, olhando a plataforma e o cânion. */
export const INICIO = Object.freeze({ ponto: Object.freeze([14, 0, 44]), alvo: Object.freeze([26, 120]) });

/**
 * Cânion: o sol de fim de tarde fica atrás da galeria (noroeste, baixo), então a galeria está na
 * sombra e só a parede sul do cânion pega luz acima da linha da sombra da borda norte.
 * `sol`: direção PARA o sol (normalizada no uso).
 */
export const CANION = Object.freeze({
  sol: Object.freeze([-0.72, 0.36, -0.66]),
  /** Quina da borda norte (onde a parede de cima da galeria termina): é ela que projeta a sombra. */
  bordaNorte: Object.freeze({ z: 85, y: 170 }),
  fundo: -130,
  /** Campo de lava que enche o fundo de parede a parede (as pontas somem embaixo das paredes). */
  rio: Object.freeze({ z: Object.freeze([175, 520]), y: -126 }),
  comprimento: 4400,
});

/**
 * Fração do céu vista pela abertura da frente (0..1), num ponto dentro da galeria. A abertura é o
 * retângulo z = frente, y de piso a `pe`, infinito em X; fora do volume coberto o céu é inteiro.
 * O mesmo cálculo roda no shader (`iluminacao-galeria.js`).
 */
export function visibilidadeCeu(x, y, z) {
  const { fundo, frente, piso, pe, topo } = GALERIA;
  if (x < X_INICIO || x > X_FIM || z > frente || z < fundo - 1 || y > topo + 3 || y < piso - 1) return 1;
  const d = Math.max(frente - z, 0.5);
  const angulo = Math.atan((pe - y) / d) + Math.atan((y - piso) / d);
  return Math.min(1, Math.max(0.04, (angulo / Math.PI) * 2));
}
