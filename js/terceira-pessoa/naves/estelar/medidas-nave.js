/**
 * Medidas da nave estelar (módulo puro: geometria, colisão e pontos de interação leem daqui).
 *
 * Dois espaços:
 * - corpo: +Z nariz, +Y cima, +X esquerda de quem pilota; é onde a geometria é modelada (seções,
 *   nacelas, asas, cabines). A fuselagem fica em y ≈ 3.
 * - solo: o corpo erguido de `ELEVACAO_POUSADA`, com y = 0 no chão sob as sapatas dos tripés
 *   (nacelas em pé, pousada). Colisores, pontos de interação e a origem da nave no mundo usam este.
 *
 * Proporções tiradas das três vistas da referência: fuselagem com duas cabines em tandem (a
 * traseira mais alta), nacelas longas dos lados presas por pilones e girando 360° no eixo
 * transversal (vetorização), asas da frente enflechadas para a frente e as de trás para trás,
 * presas numa viga externa, deriva dorsal e lente octogonal no nariz.
 */

/** Seções da fuselagem (meias-medidas em m), de trás para a frente. */
export const SECOES_FUSELAGEM = [
  { z: -5.2, y: 3.0, largura: 0.55, cima: 0.5, baixo: 0.5, expoente: 3 },
  { z: -4.6, y: 3.0, largura: 0.95, cima: 0.9, baixo: 0.85, expoente: 3.2 },
  { z: -3.0, y: 3.05, largura: 1.15, cima: 1.05, baixo: 1.0, expoente: 3.2 },
  { z: 0.0, y: 3.1, largura: 1.25, cima: 1.2, baixo: 1.05, expoente: 3.2 },
  { z: 2.6, y: 3.05, largura: 1.25, cima: 1.15, baixo: 1.05, expoente: 3.2 },
  { z: 4.4, y: 2.95, largura: 1.15, cima: 0.95, baixo: 1.0, expoente: 3.2 },
  { z: 5.8, y: 2.75, largura: 0.9, cima: 0.62, baixo: 0.82, expoente: 3.2 },
  { z: 6.5, y: 2.6, largura: 0.62, cima: 0.35, baixo: 0.62, expoente: 3 },
];

/** Nacela (espaço do corpo, deitada): eixo em (±x, y), de z0 (bocal) a z0 + comprimento (entrada). */
export const NACELA = { x: 2.6, y: 2.6, raio: 0.85, z0: -6.4, comprimento: 10.8 };

/** Pivô da nacela: o meio do eixo. O giro em volta de X leva o bocal de trás (0) para baixo (π/2). */
export const PIVO_NACELA = [NACELA.x, NACELA.y, NACELA.z0 + NACELA.comprimento / 2];

/**
 * Ligação das nacelas (estações em |x|, lado +X). Girando 360° em X, cada nacela varre um disco de
 * raio comprimento/2 em toda a faixa x − raio..x + raio: nada fixo pode entrar ali (`folga`).
 * - pilone interno: nasce na fuselagem (x0) e termina no mancal (x1);
 * - mancal: pista fixa no fim do pilone, o cubo da nacela gira dentro dela;
 * - coroa: dentada no cubo, entre o mancal e a nacela; pinhão engrenado nela, motor sob o pilone
 *   (`anguloPinhao`: posição em volta do eixo, 0 = frente, + para cima);
 * - mancal externo: embutido na face de dentro da viga.
 */
export const PILONO = {
  folga: 0.04,
  interno: { x0: 1.0, x1: 1.47, corda: 2.2, espessura: 0.42 },
  mancal: { raio: 0.5, raioCubo: 0.38, largura: 0.17 },
  coroa: { x: 1.64, raio: 0.46, dentes: 40, largura: 0.08 },
  pinhao: { raio: 0.13, dentes: 11, anguloPinhao: -2.3 },
};

/** Viga externa (meias-medidas): recebe as duas asas, o mancal externo e a ponte. */
export const VIGA = { x: NACELA.x + NACELA.raio + 0.32, y: NACELA.y, largura: 0.17, altura: 0.24, z0: -4.75, z1: 4.9 };

/**
 * Ponte: longarina do nariz da fuselagem à frente da viga, fora do disco varrido pelas nacelas e
 * acima da boca das entradas; um montante desce dela até a ponta da viga (fecha o quadro
 * fuselagem → pilone → nacela → viga → ponte). Meias-medidas.
 */
export const PONTE = { x0: 0.88, z: 4.75, y: 3.62, corda: 0.15, espessura: 0.1 };

/** Asas: raiz embutida na viga externa (x = raizX), `zFrente` é a borda de ataque na raiz. */
export const ASAS = {
  raizX: VIGA.x + VIGA.largura - 0.04,
  y: 2.55,
  diedro: -0.14,
  frente: { zFrente: 3.2, raiz: 2.2, ponta: 0.7, envergadura: 2.4, enflechamento: -0.9, espessura: 0.16 },
  tras: { zFrente: -1.6, raiz: 2.8, ponta: 0.85, envergadura: 2.7, enflechamento: 1.9, espessura: 0.18 },
};

/**
 * Capotas: centro da base (z, y), meias-medidas e inclinação (rad, + baixa o nariz). A base é o
 * plano ajustado à superfície da fuselagem sob a elipse (o casco é recortado nessa elipse) e
 * `fundo` é a profundidade da cuba do cockpit abaixo dela.
 */
export const CABINES = {
  frente: { z: 4.2, y: 3.9, largura: 0.6, altura: 0.52, comprimento: 1.05, inclinacao: 0.245, fundo: 0.78 },
  tras: { z: 1.6, y: 4.24, largura: 0.64, altura: 0.6, comprimento: 1.2, inclinacao: 0.05, fundo: 0.82 },
};

/** Margem do recorte além da elipse da capota: a borda do casco fica escondida sob o aro. */
export const FOLGA_RECORTE = 0.03;

/**
 * Tripés de pouso no bocal de cada nacela (espaço da nacela: `z` medido a partir do bocal ao longo
 * do eixo). Recolhidas, as pernas deitam no casco apontando para a entrada; abertas, saem para
 * fora e para trás do bocal (`abertura` rad do eixo). `angulos`: em volta do eixo, 0 = cima com a
 * nacela deitada; a de baixo (π) vira a perna da frente com ela em pé, e o topo fica livre para as
 * aletas.
 */
export const TRIPE = {
  z: 0.6,
  raio: NACELA.raio * 0.97 + 0.05,
  comprimento: 1.9,
  abertura: 0.61,
  angulos: [Math.PI / 3, Math.PI, (Math.PI * 5) / 3],
  sapata: 0.24,
  /** Amortecedor: preso no casco `ancora` m à frente da articulação, na perna a `fracao` do comprimento. */
  amortecedor: { ancora: 1.5, fracao: 0.55 },
};

/** Quanto a sapata desce além do bocal com a perna aberta (m). */
const ALEM_DO_BOCAL = TRIPE.comprimento * Math.cos(TRIPE.abertura) - TRIPE.z;

/** Altura do corpo sobre o chão com a nave pousada nos tripés (nacelas em pé). */
export const ELEVACAO_POUSADA = NACELA.comprimento / 2 + ALEM_DO_BOCAL - NACELA.y;

/** Ponto do corpo no espaço do solo. */
export const noSolo = ([x, y, z]) => [x, y + ELEVACAO_POUSADA, z];

/**
 * Sapatas dos tripés no solo (nave pousada, nacelas em pé, pernas abertas): onde os raios medem o
 * chão e onde as garras da plataforma fecham. Em pé, o "cima" da nacela deitada aponta para −Z.
 */
export const SAPATAS = (() => {
  const lista = [];
  const radial = TRIPE.raio + TRIPE.comprimento * Math.sin(TRIPE.abertura);
  for (const lado of [1, -1]) {
    for (const a of TRIPE.angulos) {
      lista.push([NACELA.x * lado + Math.sin(a) * radial, 0, PIVO_NACELA[2] - Math.cos(a) * radial]);
    }
  }
  return lista;
})();

/**
 * Escada telescópica do lado −X (espaço do corpo). Guardada recolhida numa carenagem na lateral da
 * fuselagem, deitada para trás a partir da articulação; abre girando para fora e para baixo e
 * estica os segmentos até o chão. `inclinacao`: ângulo com o chão (rad).
 */
export const ESCADA = (() => {
  const topo = [-1.3, 3.72, 3.05];
  const inclinacao = 1.26;
  const altura = topo[1] + ELEVACAO_POUSADA;
  const corrida = altura / Math.tan(inclinacao);
  return {
    z: topo[2],
    largura: 0.5,
    topo,
    inclinacao,
    /** Pé no chão (espaço do corpo: y = −ELEVACAO_POUSADA). */
    pe: [topo[0] - corrida, -ELEVACAO_POUSADA, topo[2]],
    comprimento: Math.hypot(altura, corrida),
    segmentos: 3,
    comprimentoSegmento: 2.95,
    /** Sobreposição mínima entre segmentos esticados. */
    sobreposicao: 0.25,
    degrau: 0.3,
    /** Direções da escada recolhida (deitada para trás) e aberta (para fora e para baixo). */
    direcaoGuardada: [0, 0, -1],
    direcaoAberta: [-Math.cos(inclinacao), -Math.sin(inclinacao), 0],
  };
})();

/** Ponta da escada recolhida durante o giro de abertura (`t` de 0 a 1, espaço do corpo). */
export function pontaEscadaGirando(t) {
  const fi = (t * Math.PI) / 2;
  const [a, b] = [ESCADA.direcaoGuardada, ESCADA.direcaoAberta];
  return ESCADA.topo.map((v, i) => v + ESCADA.comprimentoSegmento * (Math.cos(fi) * a[i] + Math.sin(fi) * b[i]));
}

/**
 * Colisores no espaço do solo, nave pousada (caixas: centro e meias-medidas). Cobrem o casco,
 * as nacelas em pé, pilones, viga, asas e as sapatas; a barriga fica livre (dá para passar sob a
 * fuselagem). A escada tem os seus (só existem com ela aberta).
 * @typedef {{ tipo: "caixa", centro: [number, number, number], meias: [number, number, number] }} CaixaColisao
 * @type {CaixaColisao[]}
 */
export const COLISORES = (() => {
  const lista = [];
  const caixa = (centro, meias) => lista.push({ tipo: "caixa", centro: noSolo(centro), meias });
  caixa([0, 3.15, 0.65], [1.25, 1.1, 5.85]);
  const { x, y, raio, comprimento } = NACELA;
  const zPivo = PIVO_NACELA[2];
  for (const lado of [1, -1]) {
    caixa([x * lado, y, zPivo], [raio * 0.95, comprimento / 2, raio * 0.95]);
    const xi = (PILONO.interno.x0 + x - raio) / 2;
    caixa([xi * lado, y, zPivo], [(x - raio - PILONO.interno.x0) / 2, PILONO.mancal.raio, PILONO.interno.corda / 2]);
    caixa([VIGA.x * lado, VIGA.y, (VIGA.z0 + VIGA.z1) / 2], [VIGA.largura, VIGA.altura, (VIGA.z1 - VIGA.z0) / 2]);
    caixa([((PONTE.x0 + VIGA.x) / 2) * lado, PONTE.y, PONTE.z], [(VIGA.x - PONTE.x0) / 2, PONTE.espessura, PONTE.corda]);
    const baseMontante = VIGA.y + VIGA.altura;
    caixa([VIGA.x * lado, (baseMontante + PONTE.y) / 2, PONTE.z], [VIGA.largura * 0.8, (PONTE.y - baseMontante) / 2, PONTE.corda]);
    for (const nome of ["frente", "tras"]) {
      const a = ASAS[nome];
      const zMin = Math.min(a.zFrente - a.raiz, a.zFrente - a.enflechamento - a.ponta);
      const zMax = Math.max(a.zFrente, a.zFrente - a.enflechamento);
      caixa([(ASAS.raizX + a.envergadura / 2) * lado, ASAS.y - 0.12, (zMin + zMax) / 2], [a.envergadura / 2, 0.2, (zMax - zMin) / 2]);
    }
  }
  for (const [sx, , sz] of SAPATAS) lista.push({ tipo: "caixa", centro: [sx, 0.35, sz], meias: [0.26, 0.35, 0.26] });
  return lista;
})();

/** Colisor da escada aberta (espaço do solo). */
export const COLISORES_ESCADA = (() => {
  const [px, py, pz] = noSolo(ESCADA.pe);
  const [tx, ty] = noSolo(ESCADA.topo);
  return [{ tipo: "caixa", centro: [(px + tx) / 2, (py + ty) / 2, pz], meias: [Math.abs(tx - px) / 2 + 0.05, (ty - py) / 2, ESCADA.largura / 2 + 0.05] }];
})();

/** Pontos de interação (espaço do solo). */
export const PONTOS = {
  /** Onde ela fica no pé da escada (embarque e desembarque). */
  escada: [ESCADA.pe[0] - 0.6, 0, ESCADA.z],
  /** Pé e topo da escada aberta (a descida anima entre eles). */
  peEscada: noSolo(ESCADA.pe),
  topoEscada: noSolo(ESCADA.topo),
  assentos: [CABINES.tras, CABINES.frente].map((c) => noSolo([0, c.y - c.fundo + 0.34, c.z - c.comprimento * 0.3])),
  cabine: noSolo([0, CABINES.tras.y + 0.2, CABINES.tras.z]),
};

/**
 * Esquema de pintura (caixas em |x|, y, z no espaço do corpo, nacela deitada). Ordem importa: a
 * última vence onde se sobrepõem.
 * @type {import("./materiais-nave.js").CaixaPintura[]}
 */
export const PINTURA = [
  // Escudo térmico (ladrilhos hexagonais) na barriga da fuselagem e das nacelas, na mesma altura:
  // a divisa corre contínua de um corpo para o outro.
  { tinta: "escudo", min: [0, -1, -9], max: [1.32, 2.28, 9] },
  { tinta: "escudo", min: [1.7, -1, NACELA.z0 - 0.3], max: [3.5, 2.28, NACELA.z0 + NACELA.comprimento + 0.3] },
  // Faixa lateral laranja da fuselagem (acima das nacelas) e divisas no nariz.
  { tinta: "laranja", min: [0.9, 3.62, -4.3], max: [1.4, 3.84, 3.2] },
  { tinta: "laranja", min: [0.7, 2.3, 4.85], max: [1.4, 3.05, 5.15], inclinacao: 0.55 },
  { tinta: "laranja", min: [0.6, 2.3, 5.35], max: [1.4, 3.05, 5.55], inclinacao: 0.55 },
  // Dorso grafite entre a cabine traseira e a cauda.
  { tinta: "grafite", min: [0, 4.0, -5.4], max: [0.45, 6, 0.3] },
  // Nacelas: entrada e saída grafite, anéis e faixa superior laranja.
  { tinta: "grafite", min: [1.7, -1, 3.75], max: [3.5, 6, 4.6] },
  { tinta: "grafite", min: [1.7, -1, -6.6], max: [3.5, 6, -4.95] },
  { tinta: "laranja", min: [1.7, 1.6, 3.35], max: [3.5, 3.6, 3.6] },
  { tinta: "laranja", min: [1.7, 1.6, -4.85], max: [3.5, 3.6, -4.6] },
  { tinta: "laranja", min: [2.1, 3.25, -3.9], max: [3.1, 3.7, 2.9] },
  // Pontas das asas.
  { tinta: "laranja", min: [ASAS.raizX + 1.9, 1.8, -7], max: [9, 3.3, 5] },
  // Ponta da deriva.
  { tinta: "laranja", min: [0, 4.95, -6], max: [0.2, 6, -3] },
];
