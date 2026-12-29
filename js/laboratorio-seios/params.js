/** Parâmetros do laboratório — hierarquia com osso central e pivôs. */

export const LARGURA_CENA = 640;
export const ALTURA_CENA = 900;

/** Máx. de mechas traseiras rígidas (slots mechaTras1…N). */
export const MAX_MECHAS_TRAS = 8;

/**
 * Símbolo FLA → chave de textura (typo bakc- do Animate preservado).
 * @type {Readonly<Record<string, string>>}
 */
export const MAPA_TEX_MECHA_TRAS = Object.freeze({
  "back-hair-bang-1": "mechaTrasBang1",
  "back-hair-bang-2": "mechaTrasBang2",
  "bakc-hair-bang-3": "mechaTrasBang3",
  "back-hair-bang-central": "mechaTrasCentral",
});

/** @returns {string[]} */
export function chavesMechaTras() {
  return Array.from({ length: MAX_MECHAS_TRAS }, (_, i) => `mechaTras${i + 1}`);
}

export const CAMINHOS_TEX = Object.freeze({
  torso: "assets/laboratorio-seios/svg/body__torso.svg",
  torsoBaixo: "assets/laboratorio-seios/svg/bottom-torso.svg",
  pelvis: "assets/laboratorio-seios/svg/body__pelvis.svg",
  // Direita/esquerda = do personagem (de frente pra gente), não da tela
  pernaSupD: "assets/laboratorio-seios/svg/right-upper-leg.svg",
  pernaInfD: "assets/laboratorio-seios/svg/right-lower-leg.svg",
  peD: "assets/laboratorio-seios/svg/right-foot.svg",
  pernaSupE: "assets/laboratorio-seios/svg/left-upper-leg.svg",
  // E reutiliza SVGs D espelhados no FLA
  pernaInfE: "assets/laboratorio-seios/svg/right-lower-leg.svg",
  peE: "assets/laboratorio-seios/svg/right-foot.svg",
  // Braço E (esquerda do personagem = direita da tela)
  bracoSupE: "assets/laboratorio-seios/svg/left-upper-arm.svg",
  bracoInfE: "assets/laboratorio-seios/svg/left-lower-arm.svg",
  // Braço D (direita do personagem = esquerda da tela)
  bracoSupD: "assets/laboratorio-seios/svg/upper-right-arm.svg",
  bracoInfD: "assets/laboratorio-seios/svg/lower-right-arm.svg",
  maoE: "assets/laboratorio-seios/svg/hand-circle.svg",
  maoD: "assets/laboratorio-seios/svg/hand-circle.svg",
  // Orelhas — mesmo SVG; D espelhada no FLA
  orelhaE: "assets/laboratorio-seios/svg/left-ear.svg",
  orelhaD: "assets/laboratorio-seios/svg/left-ear.svg",
  cabeloTras: "assets/laboratorio-seios/svg/back-hair.svg",
  mechaTrasBang1: "assets/laboratorio-seios/svg/back-hair-bang-1.svg",
  mechaTrasBang2: "assets/laboratorio-seios/svg/back-hair-bang-2.svg",
  mechaTrasBang3: "assets/laboratorio-seios/svg/bakc-hair-bang-3.svg",
  mechaTrasCentral: "assets/laboratorio-seios/svg/back-hair-bang-central.svg",
  cabeloFrontal: "assets/laboratorio-seios/svg/hairs__frontal-hair.svg",
  franjaD: "assets/laboratorio-seios/svg/hairs__hair-mecha-2.svg",
  franjaE: "assets/laboratorio-seios/svg/hairs__hair-mecha-3.svg",
  pescoco: "assets/laboratorio-seios/svg/neck.svg",
  cabeca: "assets/laboratorio-seios/svg/head.svg",
  boca: "assets/laboratorio-seios/svg/mouth.svg",
  nariz: "assets/laboratorio-seios/svg/nose.svg",
  // Olhos — mesmos SVGs; D usa matrix/offsets do composto eye/right-eye
  brancoOlhoE: "assets/laboratorio-seios/svg/eye__lft-eye-white-part.svg",
  mascaraPupilaE: "assets/laboratorio-seios/svg/eye__pupil-mask.svg",
  irisOlhoE: "assets/laboratorio-seios/svg/eye__lft-eye-iris.svg",
  pupilaOlhoE: "assets/laboratorio-seios/svg/eye__lft-eye-pupil.svg",
  reflexoOlhoE: "assets/laboratorio-seios/svg/eye__lft-eye-iris-reflex.svg",
  palpebraInfE: "assets/laboratorio-seios/svg/eye__lft-eye-bottom-eye-lid.svg",
  palpebraSupE: "assets/laboratorio-seios/svg/eye__lft-eye-upper-eye-lid.svg",
  inicioPalpebraSupE: "assets/laboratorio-seios/svg/eye__upper-eye-lid-start.svg",
  sombrancelhaE: "assets/laboratorio-seios/svg/eye__upper-eye-lid-start.svg",
  seioE: "assets/laboratorio-seios/svg/body__left-boob.svg",
  seioD: "assets/laboratorio-seios/svg/body__right-boob.svg",
  mamilo: "assets/laboratorio-seios/svg/body__right-nipple.svg",
  umbigo: "assets/laboratorio-seios/svg/belly-button.svg",
});

/**
 * Nó de peça: offsets no espaço do PAI + pivô UV no sprite.
 * @typedef {Object} NoPeca
 * @property {number} x        offset X no pai (px)
 * @property {number} y        offset Y no pai (px)
 * @property {number} escala
 * @property {number} [escalaX]  se definido, substitui escala no eixo X (pode ser negativo = espelho)
 * @property {number} [escalaY]  se definido, substitui escala no eixo Y
 * @property {number} [a]  matrix Flash 2×2 (se definido, base linear; escala/rotacao do lab multiplicam por cima)
 * @property {number} [b]
 * @property {number} [c]
 * @property {number} [d]
 * @property {number} rotacao  graus — para seios = direção de descanso
 * @property {number} pivoX    −1–1 no sprite (0.5 = centro)
 * @property {number} pivoY    −1–1 no sprite (0.5 = centro)
 * @property {number} [aberturaMax]  seios: desvio angular máx. da direção (°)
 * @property {number} [opacidade]
 * @property {string} [simbolo]  nome library FLA (mechas trás)
 * @property {string} [tex]  chave em CAMINHOS_TEX / PacoteTexturas
 */

/**
 * @typedef {Object} OssoCentral
 * @property {number} x
 * @property {number} y
 * @property {number} rotacao
 */

/**
 * @typedef {Object} ParamsLaboratorioSeios
 * @property {OssoCentral} ossoCentral
 * @property {NoPeca} torso
 * @property {NoPeca} [torsoCentro]  girl-2: faixa central do tronco
 * @property {NoPeca} torsoBaixo
 * @property {NoPeca} [pussy]  girl-2: peça inferior
 * @property {NoPeca} pelvis
 * @property {NoPeca} pernaSupD  coxa direita do personagem (tela: esquerda)
 * @property {NoPeca} pernaInfD  canela direita → filha da coxa D
 * @property {NoPeca} peD  pé direito → filha da canela D
 * @property {NoPeca} pernaSupE  coxa esquerda do personagem (tela: direita)
 * @property {NoPeca} pernaInfE  canela esquerda → filha da coxa E
 * @property {NoPeca} peE  pé esquerdo → filha da canela E
 * @property {NoPeca} bracoSupE  braço superior esquerdo → filho do torso
 * @property {NoPeca} bracoInfE  antebraço esquerdo → filho do braço sup E
 * @property {NoPeca} maoE  mão esquerda (placeholder) → filha do antebraço E
 * @property {NoPeca} bracoSupD  braço superior direito → filho do torso
 * @property {NoPeca} bracoInfD  antebraço direito → filho do braço sup D
 * @property {NoPeca} maoD  mão direita (placeholder) → filha do antebraço D
 * @property {NoPeca} pescoco
 * @property {NoPeca} cabeca
 * @property {NoPeca} boca
 * @property {NoPeca} nariz
 * @property {NoPeca} orelhaE  orelha esquerda do personagem
 * @property {NoPeca} orelhaD  orelha direita (left-ear espelhado no FLA)
 * @property {NoPeca} cabeloTras  back-hair → filho rígido da cabeça (sem física)
 * @property {NoPeca} mechaTras1  back-hair bangs rígidas (slots 1…MAX)
 * @property {NoPeca} mechaTras2
 * @property {NoPeca} mechaTras3
 * @property {NoPeca} mechaTras4
 * @property {NoPeca} mechaTras5
 * @property {NoPeca} mechaTras6
 * @property {NoPeca} mechaTras7
 * @property {NoPeca} mechaTras8
 * @property {NoPeca} cabeloFrontal  frontal-hair → filho da cabeça (raiz frontal)
 * @property {NoPeca} franjaD  mecha na franja (frente do cabelo)
 * @property {NoPeca} franjaE  mecha na franja (frente do cabelo)
 * @property {NoPeca} olhoE  raiz do olho esquerdo (personagem = tela →)
 * @property {NoPeca} olhoD  raiz do olho direito (eye/right-eye)
 * @property {NoPeca} brancoOlhoE
 * @property {NoPeca} mascaraPupilaE
 * @property {NoPeca} irisOlhoE
 * @property {NoPeca} pupilaOlhoE
 * @property {NoPeca} reflexoOlhoE
 * @property {NoPeca} palpebraInfE
 * @property {NoPeca} palpebraSupE
 * @property {NoPeca} inicioPalpebraSupE
 * @property {NoPeca} sombrancelhaE
 * @property {NoPeca} [brancoOlhoD]
 * @property {NoPeca} [mascaraPupilaD]
 * @property {NoPeca} [irisOlhoD]
 * @property {NoPeca} [pupilaOlhoD]
 * @property {NoPeca} [reflexoOlhoD]
 * @property {NoPeca} [palpebraInfD]
 * @property {NoPeca} [palpebraSupD]
 * @property {NoPeca} [inicioPalpebraSupD]
 * @property {NoPeca} [sombrancelhaD]
 * @property {NoPeca} ossoPeito
 * @property {NoPeca} seioE
 * @property {NoPeca} seioD
 * @property {NoPeca} mamiloE
 * @property {NoPeca} mamiloD
 * @property {NoPeca} umbigo
 * @property {number} comprimentoPendulo
 * @property {number} rigidezPendulo
 * @property {number} amortecimentoPendulo
 * @property {number} massaSeio
 * @property {number} gravidade
 * @property {number} inerciaCorpo
 * @property {number} rigidezStretch
 * @property {number} amortecimentoStretch
 * @property {number} rigidezShear
 * @property {number} amortecimentoShear
 * @property {number} forcaShear
 * @property {number} bounce
 * @property {number} limiteHorizontal
 * @property {number} limiteVertical
 * @property {boolean} respiracaoAtiva
 * @property {number} respiracaoAmplitude
 * @property {number} respiracaoFreq
 * @property {number} respiracaoAfastamento  px laterais dos seios por unidade de inspiração
 * @property {number} respiracaoAberturaPeito  fator extra de escala X no osso peito
 * @property {number} respiracaoRotSeios  ° de rotação pra fora por unidade de inspiração
 * @property {number} mamiloLiberdade  0–1 órbita do mamilo em torno da raiz no jiggle
 * @property {number} balancoCorpo
 * @property {number} microAgitacao
 * @property {number} idleRaizAmpX  px de deriva lateral da raiz no idle
 * @property {number} idleRaizAmpY  px de deriva vertical da raiz no idle
 * @property {boolean} fisicaAtiva
 * @property {boolean} cabeloFisicaAtiva
 * @property {number} cabeloMassa
 * @property {number} cabeloRigidez
 * @property {number} cabeloAmortecimento
 * @property {number} cabeloGanhoVento
 * @property {number} cabeloGanhoRespiracao
 * @property {number} cabeloLimiteAngulo
 * @property {number} cabeloInerciaCabeca
 * @property {boolean} ventoAtivo
 * @property {number} ventoAmpX  px de força base X
 * @property {number} ventoAmpY  px de força base Y
 * @property {number} ventoFreq  Hz da camada base
 * @property {number} ventoTurbulencia  0–1 harmônicos extras
 * @property {boolean} guias
 * @property {boolean} vetores
 * @property {boolean} grade
 * @property {boolean} mostrarChao
 * @property {boolean} ikPernasAtivo
 * @property {boolean} ikBracosAtivo
 * @property {number} chaoY  linha do chão em px (cena 640×900)
 * @property {number} zoomCena
 * @property {number} panCenaX  offset da viewport em px de cena
 * @property {number} panCenaY
 * @property {boolean} olhoOlharAtivo
 * @property {boolean} olhoPiscadaAtiva
 * @property {number} olhoRepousoX  micro-ajuste no neutro (0 = pose FLA)
 * @property {number} olhoRepousoY
 * @property {number} olhoOlharRaio  máx. deslocamento da íris (px locais)
 * @property {number} olhoOlharSuavidade  lambda do follow
 * @property {number} olhoPiscadaCursoSup
 * @property {number} olhoPiscadaCursoInf
 * @property {number} olhoPiscadaCursoInicio
 * @property {number} olhoPiscadaEscalaYMin  escala Y do globo/máscara com olho fechado
 * @property {number} olhoPiscadaFechaMs
 * @property {number} olhoPiscadaHoldMs
 * @property {number} olhoPiscadaAbreMs
 * @property {number} olhoPiscadaIntervaloMin
 * @property {number} olhoPiscadaIntervaloMax
 * @property {string} corPele  #RRGGBB
 * @property {string} corCabelo  #RRGGBB
 * @property {string} corOlho  #RRGGBB (base do radial da íris)
 * @property {string} corMamilo  #RRGGBB
 */

/**
 * @param {number} x
 * @param {number} y
 * @param {number} [escala]
 * @param {number} [pivoX]
 * @param {number} [pivoY]
 * @returns {NoPeca}
 */
function noPadrao(x, y, escala = 1, pivoX = 0.5, pivoY = 0.5) {
  return {
    x,
    y,
    escala,
    rotacao: 0,
    pivoX,
    pivoY,
    opacidade: 1,
  };
}

/** @returns {ParamsLaboratorioSeios} */
export function criarParamsPadrao() {
  return {
    // Junta mundo: conecta torso ↔ torso baixo
    ossoCentral: { x: 403, y: 0, rotacao: 0 },

    // Pivô no fundo do torso (encaixe no osso)
    torso: noPadrao(0, 0, 1, 0.38, 1.0),
    // Girl-2: faixa intermediária (opcional)
    torsoCentro: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    pussy: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    // Pescoço → topo do torso; pivô na base (encaixe no ombro)
    pescoco: noPadrao(37, -295, 1, 0.5, 1.0),
    // Cabeça → topo do pescoço; pivô na base (encaixe no pescoço)
    cabeca: noPadrao(-25, -34, 1, 0.5, 1.0),
    boca: noPadrao(13, 74, 1, 0.5, 0.5),
    nariz: noPadrao(1, 55, 1, 0.5, 0.5),
    // Orelha E (tela →); D = left-ear espelhada
    orelhaE: noPadrao(90, 23, 1, 0.5, 0.5),
    orelhaD: {
      ...noPadrao(-57, 47, 1, 0.5, 0.5),
      a: -0.966,
      b: 0.259,
      c: 0.259,
      d: 0.966,
    },
    // Cabelo traseiro rígido (sem vento / mola) + frontal / franjas
    cabeloTras: noPadrao(13, -29, 1, 0.5, 0.5),
    mechaTras1: {
      ...noPadrao(-89, 47, 1, 0.5, 0.5),
      simbolo: "back-hair-bang-1",
      tex: "mechaTrasBang1",
    },
    mechaTras2: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    mechaTras3: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    mechaTras4: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    mechaTras5: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    mechaTras6: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    mechaTras7: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    mechaTras8: { ...noPadrao(0, 0, 1, 0.5, 0.5), opacidade: 0 },
    cabeloFrontal: {
      ...noPadrao(-27, -105, 1, 0.5, 0.5),
      a: 1.055,
      b: 0,
      c: 0,
      d: 1.081,
    },
    franjaD: noPadrao(-14, -43, 1, 0.5, 0.5),
    franjaE: noPadrao(40, -30, 1, 0.5, 0.5),
    // Olho E (personagem) → cabeça
    olhoE: noPadrao(22, 5, 1, 0.5, 0.5),
    // Olho D = eye/right-eye (olhando pro viewer no FLA)
    olhoD: {
      ...noPadrao(-84, 1, 1, 0.5, 0.5),
      a: 0.798,
      b: -0.168,
      c: 0.584,
      d: 0.941,
    },
    brancoOlhoE: noPadrao(21, 15, 1, 0.5, 0.49),
    mascaraPupilaE: noPadrao(21, 15, 1, 0.5, 0.49),
    irisOlhoE: noPadrao(22, 14, 1, 0.5, 0.5),
    pupilaOlhoE: noPadrao(22, 15, 1, 0.5, 0.5),
    reflexoOlhoE: noPadrao(12, 21, 1, 0.5, 0.5),
    palpebraInfE: noPadrao(24, 30, 1, 0.5, 0.46),
    palpebraSupE: noPadrao(26, 5, 1, 0.5, 0.5),
    inicioPalpebraSupE: noPadrao(8, -3, 1, 0.5, 0.5),
    sombrancelhaE: {
      ...noPadrao(-14, -13, 1, 0.06, 1),
      escalaX: 1,
      escalaY: 1,
      a: 2.517,
      b: 0,
      c: 0,
      d: 1,
    },
    // Peças D — pose “olhando pro viewer” do eye/right-eye
    brancoOlhoD: {
      ...noPadrao(32, 41, 1, 0.5, 0.49),
      a: -1,
      b: 0,
      c: 0,
      d: 1,
    },
    mascaraPupilaD: {
      ...noPadrao(30, 41, 1, 0.5, 0.49),
      a: -1,
      b: 0,
      c: 0,
      d: 1,
    },
    irisOlhoD: {
      ...noPadrao(55, 16, 1, 0.07, 0.05),
      a: -0.994,
      b: 0.113,
      c: -0.397,
      d: 1.052,
    },
    pupilaOlhoD: {
      ...noPadrao(33, 40, 1, 0.53, 0.49),
      a: -1.184,
      b: -0.007,
      c: -0.599,
      d: 1.155,
    },
    reflexoOlhoD: {
      ...noPadrao(25, 46, 1, 0.5, 0.5),
      a: -0.623,
      b: 0.782,
      c: 0.782,
      d: 0.623,
    },
    palpebraInfD: {
      ...noPadrao(29, 56, 1, 0.5, 0.46),
      a: -1,
      b: 0,
      c: 0,
      d: 1,
    },
    palpebraSupD: {
      ...noPadrao(27, 31, 1, 0.5, 0.5),
      a: -1,
      b: 0,
      c: 0,
      d: 1,
    },
    inicioPalpebraSupD: {
      ...noPadrao(45, 23, 1, 0.5, 0.5),
      a: -1,
      b: 0,
      c: 0,
      d: 1,
    },
    sombrancelhaD: {
      ...noPadrao(67, 13, 1, 0.06, 1),
      escalaX: 1,
      escalaY: 1,
      a: -2.517,
      b: 0,
      c: 0,
      d: 1,
    },
    // Pivô no topo do abdomen (encaixe no osso)
    torsoBaixo: noPadrao(0, 75, 1, 0.53, 0.68),
    // Pelvis atrás do torso baixo, raiz no torso baixo
    pelvis: noPadrao(-13, -57, 1, 0.5, 0.12),
    // Coxa direita do personagem (tela ←) → pelvis; pivô no quadril
    pernaSupD: { ...noPadrao(-112, 150, 1, 0.55, 0.49), rotacao: 0 },
    // Canela D → coxa D (offset FLA pivô→pivô); pivô perto do joelho
    pernaInfD: noPadrao(15, 216, 1, 0.5, 0.08),
    // Pé D → canela D; pivô perto do tornozelo
    peD: noPadrao(17, 340, 1, 0.5, 0.1),
    // Coxa esquerda do personagem (tela →)
    pernaSupE: { ...noPadrao(128, 200, 1, 0.48, 0.5), rotacao: 0 },
    pernaInfE: {
      ...noPadrao(92, 200, 1, 0.5, 0.08),
      a: -0.983,
      b: 0.186,
      c: 0.186,
      d: 0.983,
    },
    peE: noPadrao(24, 337, 1, 0.5, 0.1),
    // Braço E → torso; pivô no ombro / cotovelo (reancorado no layout FLA)
    bracoSupE: noPadrao(108, -16, 1, 0.5, 0.1),
    bracoInfE: noPadrao(13, 224, 1, 0.5, 0.08),
    maoE: noPadrao(6, 241, 1, 0.5, 0.5),
    // Braço D → torso (atrás do torso no render)
    bracoSupD: noPadrao(-26, -86, 1, 0.98, 0.2),
    bracoInfD: noPadrao(-133, 281, 1, 0.5, 0.08),
    maoD: noPadrao(-36, 239, 1, 0.5, 0.5),
    // Umbigo no osso central
    umbigo: noPadrao(-10, -13, 1.14, 0.5, 0.5),

    // Osso único do peito: alinha os dois seios no torso
    ossoPeito: noPadrao(-9, -68, 1, 0.5, 0.5),

    // Seios no espaço do osso peito (pivô = bolinha branca do FLA)
    seioE: {
      ...noPadrao(50, -3, 1, 0.47, 0.18),
      rotacao: 10,
      aberturaMax: 22,
    },
    seioD: {
      ...noPadrao(-50, 3, 1, 0.78, 0.15),
      rotacao: -2.5,
      aberturaMax: 22,
    },

    // Mamilos no espaço do seio
    mamiloE: noPadrao(1, 71, 0.76, 0.5, 0.5),
    mamiloD: noPadrao(-68, 55, 0.77, 0.5, 0.5),

    comprimentoPendulo: 83,
    rigidezPendulo: 78,
    amortecimentoPendulo: 0.98,
    massaSeio: 0.5,
    gravidade: 225,
    inerciaCorpo: 0.95,
    rigidezStretch: 87,
    amortecimentoStretch: 0.98,
    rigidezShear: 53,
    amortecimentoShear: 0.98,
    forcaShear: 0.98,
    bounce: 0.58,
    limiteHorizontal: 12,
    limiteVertical: 22,
    respiracaoAtiva: true,
    respiracaoAmplitude: 0.045,
    respiracaoFreq: 0.22,
    respiracaoAfastamento: 15,
    respiracaoAberturaPeito: 0.9,
    respiracaoRotSeios: 6,
    mamiloLiberdade: 0.05,
    balancoCorpo: 0.3,
    microAgitacao: 0.35,
    idleRaizAmpX: 2.2,
    idleRaizAmpY: 1.4,
    fisicaAtiva: true,
    cabeloFisicaAtiva: true,
    cabeloMassa: 0.7,
    cabeloRigidez: 42,
    cabeloAmortecimento: 0.86,
    cabeloGanhoVento: 1,
    cabeloGanhoRespiracao: 1,
    cabeloLimiteAngulo: 14,
    cabeloInerciaCabeca: 0.85,
    ventoAtivo: true,
    ventoAmpX: 10,
    ventoAmpY: 4,
    ventoFreq: 0.18,
    ventoTurbulencia: 0.35,
    guias: true,
    vetores: false,
    grade: false,
    mostrarChao: true,
    ikPernasAtivo: true,
    ikBracosAtivo: true,
    chaoY: 875,
    zoomCena: 0.68,
    panCenaX: 0,
    panCenaY: 0,
    olhoOlharAtivo: true,
    olhoPiscadaAtiva: true,
    // Neutro = FLA; só mexer se precisar de micro-ajuste
    olhoRepousoX: 0,
    olhoRepousoY: 0,
    olhoOlharRaio: 9,
    olhoOlharSuavidade: 12,
    olhoPiscadaCursoSup: 16,
    olhoPiscadaCursoInf: 5,
    olhoPiscadaCursoInicio: 14,
    olhoPiscadaEscalaYMin: 0.04,
    olhoPiscadaFechaMs: 55,
    olhoPiscadaHoldMs: 30,
    olhoPiscadaAbreMs: 110,
    olhoPiscadaIntervaloMin: 1.6,
    olhoPiscadaIntervaloMax: 5.2,
    corPele: "#FFCCCD",
    corCabelo: "#2A1A12",
    corOlho: "#4A64F5",
    corMamilo: "#C28787",
  };
}

/** @typedef {{ chave: string, rotulo: string, min?: number, max?: number, step?: number, tipo?: "range" | "cor" }} DefControle */

/**
 * @param {ParamsLaboratorioSeios} params
 * @param {string} caminho
 */
export function obterValorParam(params, caminho) {
  const partes = caminho.split(".");
  let atual = /** @type {unknown} */ (params);
  for (const p of partes) {
    if (atual == null || typeof atual !== "object") return undefined;
    atual = /** @type {Record<string, unknown>} */ (atual)[p];
  }
  return atual;
}

/**
 * @param {ParamsLaboratorioSeios} params
 * @param {string} caminho
 * @param {number} valor
 * @returns {ParamsLaboratorioSeios}
 */
export function definirValorParam(params, caminho, valor) {
  const partes = caminho.split(".");
  if (partes.length === 1) {
    return { ...params, [caminho]: valor };
  }
  const [raiz, ...resto] = partes;
  const bloco = /** @type {Record<string, unknown>} */ ({ ...params[raiz] });
  let cursor = bloco;
  for (let i = 0; i < resto.length - 1; i++) {
    cursor[resto[i]] = {
      .../** @type {Record<string, unknown>} */ (cursor[resto[i]]),
    };
    cursor = /** @type {Record<string, unknown>} */ (cursor[resto[i]]);
  }
  cursor[resto[resto.length - 1]] = valor;
  return { ...params, [raiz]: bloco };
}

const CHAVES_NO = [
  "torso",
  "torsoCentro",
  "torsoBaixo",
  "pussy",
  "pelvis",
  "pernaSupD",
  "pernaInfD",
  "peD",
  "pernaSupE",
  "pernaInfE",
  "peE",
  "bracoSupE",
  "bracoInfE",
  "maoE",
  "bracoSupD",
  "bracoInfD",
  "maoD",
  "pescoco",
  "cabeca",
  "boca",
  "nariz",
  "orelhaE",
  "orelhaD",
  "cabeloTras",
  "mechaTras1",
  "mechaTras2",
  "mechaTras3",
  "mechaTras4",
  "mechaTras5",
  "mechaTras6",
  "mechaTras7",
  "mechaTras8",
  "cabeloFrontal",
  "franjaD",
  "franjaE",
  "olhoE",
  "olhoD",
  "brancoOlhoE",
  "mascaraPupilaE",
  "irisOlhoE",
  "pupilaOlhoE",
  "reflexoOlhoE",
  "palpebraInfE",
  "palpebraSupE",
  "inicioPalpebraSupE",
  "sombrancelhaE",
  "brancoOlhoD",
  "mascaraPupilaD",
  "irisOlhoD",
  "pupilaOlhoD",
  "reflexoOlhoD",
  "palpebraInfD",
  "palpebraSupD",
  "inicioPalpebraSupD",
  "sombrancelhaD",
  "ossoPeito",
  "seioE",
  "seioD",
  "mamiloE",
  "mamiloD",
  "umbigo",
];

/** @param {ParamsLaboratorioSeios} params */
export function clamparParams(params) {
  const p = { ...params };
  p.ossoCentral = {
    ...p.ossoCentral,
    x: Math.min(LARGURA_CENA * 2, Math.max(-LARGURA_CENA, p.ossoCentral.x)),
    y: Math.min(ALTURA_CENA * 2, Math.max(-ALTURA_CENA, p.ossoCentral.y)),
    rotacao: Math.min(45, Math.max(-45, p.ossoCentral.rotacao)),
  };
  for (const chave of CHAVES_NO) {
    if (!p[chave]) continue;
    const no = { ...p[chave] };
    no.escala = Math.min(6, Math.max(0.1, no.escala ?? 1));
    if (chave === "sombrancelhaE" || chave === "sombrancelhaD") {
      if (no.escalaX == null) no.escalaX = no.escala;
      if (no.escalaY == null) no.escalaY = no.escala;
    }
    if (no.escalaX != null) no.escalaX = Math.min(6, Math.max(-6, no.escalaX));
    if (no.escalaY != null) no.escalaY = Math.min(6, Math.max(-6, no.escalaY));
    if (no.a != null) {
      no.a = Math.min(4, Math.max(-4, no.a));
      no.b = Math.min(4, Math.max(-4, no.b ?? 0));
      no.c = Math.min(4, Math.max(-4, no.c ?? 0));
      no.d = Math.min(4, Math.max(-4, no.d ?? 1));
    }
    no.pivoX = Math.min(1, Math.max(-1, no.pivoX ?? 0.5));
    no.pivoY = Math.min(1, Math.max(-1, no.pivoY ?? 0.5));
    no.opacidade = Math.min(1, Math.max(0, no.opacidade ?? 1));
    p[chave] = no;
  }
  // Escala X/Y das sobrancelhas sempre espelhada E ↔ D
  if (p.sombrancelhaE && p.sombrancelhaD) {
    const sx = p.sombrancelhaE.escalaX ?? p.sombrancelhaD.escalaX ?? 1;
    const sy = p.sombrancelhaE.escalaY ?? p.sombrancelhaD.escalaY ?? 1;
    p.sombrancelhaE = { ...p.sombrancelhaE, escalaX: sx, escalaY: sy };
    p.sombrancelhaD = { ...p.sombrancelhaD, escalaX: sx, escalaY: sy };
  }
  for (const chave of ["seioE", "seioD"]) {
    p[chave] = {
      ...p[chave],
      aberturaMax: Math.min(90, Math.max(0, p[chave].aberturaMax ?? 22)),
    };
  }
  p.limiteHorizontal = Math.min(120, Math.max(0, p.limiteHorizontal ?? 12));
  p.limiteVertical = Math.min(120, Math.max(0, p.limiteVertical ?? 12));
  p.respiracaoAfastamento = Math.min(500, Math.max(0, p.respiracaoAfastamento ?? 240));
  p.respiracaoAberturaPeito = Math.min(2, Math.max(0, p.respiracaoAberturaPeito ?? 0.55));
  p.respiracaoRotSeios = Math.min(30, Math.max(0, p.respiracaoRotSeios ?? 6));
  p.mamiloLiberdade = Math.min(1, Math.max(0, p.mamiloLiberdade ?? 0.4));
  p.cabeloMassa = Math.min(3, Math.max(0.2, p.cabeloMassa ?? 0.7));
  p.cabeloRigidez = Math.min(120, Math.max(4, p.cabeloRigidez ?? 42));
  p.cabeloAmortecimento = Math.min(0.98, Math.max(0.5, p.cabeloAmortecimento ?? 0.86));
  p.cabeloGanhoVento = Math.min(3, Math.max(0, p.cabeloGanhoVento ?? 1));
  p.cabeloGanhoRespiracao = Math.min(3, Math.max(0, p.cabeloGanhoRespiracao ?? 1));
  p.cabeloLimiteAngulo = Math.min(30, Math.max(2, p.cabeloLimiteAngulo ?? 14));
  p.cabeloInerciaCabeca = Math.min(2, Math.max(0, p.cabeloInerciaCabeca ?? 0.85));
  p.ventoAmpX = Math.min(40, Math.max(0, p.ventoAmpX ?? 10));
  p.ventoAmpY = Math.min(24, Math.max(0, p.ventoAmpY ?? 4));
  p.ventoFreq = Math.min(1.5, Math.max(0.02, p.ventoFreq ?? 0.18));
  p.ventoTurbulencia = Math.min(1, Math.max(0, p.ventoTurbulencia ?? 0.35));
  p.idleRaizAmpX = Math.min(20, Math.max(0, p.idleRaizAmpX ?? 0));
  p.idleRaizAmpY = Math.min(20, Math.max(0, p.idleRaizAmpY ?? 0));
  p.chaoY = Math.min(980, Math.max(700, p.chaoY ?? 875));
  p.zoomCena = Math.min(25, Math.max(0.25, p.zoomCena));
  p.panCenaX = Math.min(LARGURA_CENA * 3, Math.max(-LARGURA_CENA * 3, p.panCenaX ?? 0));
  p.panCenaY = Math.min(ALTURA_CENA * 3, Math.max(-ALTURA_CENA * 3, p.panCenaY ?? 0));
  p.olhoRepousoX = Math.min(20, Math.max(-20, p.olhoRepousoX ?? 0));
  p.olhoRepousoY = Math.min(20, Math.max(-20, p.olhoRepousoY ?? 0));
  p.olhoOlharRaio = Math.min(30, Math.max(1, p.olhoOlharRaio ?? 9));
  p.olhoOlharSuavidade = Math.min(40, Math.max(1, p.olhoOlharSuavidade ?? 12));
  p.olhoPiscadaCursoSup = Math.min(40, Math.max(0, p.olhoPiscadaCursoSup ?? 16));
  p.olhoPiscadaCursoInf = Math.min(20, Math.max(0, p.olhoPiscadaCursoInf ?? 5));
  p.olhoPiscadaCursoInicio = Math.min(40, Math.max(0, p.olhoPiscadaCursoInicio ?? 14));
  p.olhoPiscadaEscalaYMin = Math.min(0.4, Math.max(0, p.olhoPiscadaEscalaYMin ?? 0.04));
  p.olhoPiscadaFechaMs = Math.min(200, Math.max(20, p.olhoPiscadaFechaMs ?? 55));
  p.olhoPiscadaHoldMs = Math.min(200, Math.max(0, p.olhoPiscadaHoldMs ?? 30));
  p.olhoPiscadaAbreMs = Math.min(400, Math.max(40, p.olhoPiscadaAbreMs ?? 110));
  p.olhoPiscadaIntervaloMin = Math.min(10, Math.max(0.4, p.olhoPiscadaIntervaloMin ?? 1.6));
  p.olhoPiscadaIntervaloMax = Math.min(12, Math.max(p.olhoPiscadaIntervaloMin, p.olhoPiscadaIntervaloMax ?? 5.2));
  p.corPele = normalizarHexParam(p.corPele, "#FFCCCD");
  p.corCabelo = normalizarHexParam(p.corCabelo, "#2A1A12");
  p.corOlho = normalizarHexParam(p.corOlho, "#4A64F5");
  p.corMamilo = normalizarHexParam(p.corMamilo, "#C28787");
  return p;
}

/** @param {unknown} v @param {string} fallback */
function normalizarHexParam(v, fallback) {
  if (typeof v !== "string") return fallback;
  const m = /^#?([0-9a-fA-F]{6})$/.exec(v.trim());
  if (!m) return fallback;
  return `#${m[1].toUpperCase()}`;
}

/** @param {DefControle} def @param {number | string} valor */
export function formatarValorControle(def, valor) {
  if (def.tipo === "cor" || typeof valor === "string") {
    return String(valor);
  }
  if (def.step == null) return String(valor);
  if (def.step >= 1) return String(Math.round(/** @type {number} */ (valor)));
  if (def.step >= 0.1) return (/** @type {number} */ (valor)).toFixed(1);
  if (def.step >= 0.01) return (/** @type {number} */ (valor)).toFixed(2);
  return (/** @type {number} */ (valor)).toFixed(3);
}

/**
 * Controles de um nó filho (offset no pai + pivô no sprite).
 * @param {string} prefixo
 * @param {{ offsetMin?: number, offsetMax?: number, escalaMax?: number, rotMax?: number, seio?: boolean, semPivo?: boolean, escalaEixos?: boolean }} [opts]
 * @returns {DefControle[]}
 */
function controlesNo(prefixo, opts = {}) {
  const oMin = opts.offsetMin ?? -200;
  const oMax = opts.offsetMax ?? 200;
  const eMax = opts.escalaMax ?? 2.5;
  const rMax = opts.rotMax ?? 35;
  /** @type {DefControle[]} */
  const lista = [
    { chave: `${prefixo}.x`, rotulo: "Offset X (pai)", min: oMin, max: oMax, step: 1 },
    { chave: `${prefixo}.y`, rotulo: "Offset Y (pai)", min: oMin, max: oMax, step: 1 },
  ];
  if (opts.escalaEixos) {
    lista.push(
      { chave: `${prefixo}.escalaX`, rotulo: "Escala X", min: 0.1, max: eMax, step: 0.01 },
      { chave: `${prefixo}.escalaY`, rotulo: "Escala Y", min: 0.1, max: eMax, step: 0.01 },
    );
  } else {
    lista.push({
      chave: `${prefixo}.escala`,
      rotulo: "Escala",
      min: 0.1,
      max: eMax,
      step: 0.01,
    });
  }
  lista.push({
    chave: `${prefixo}.rotacao`,
    rotulo: opts.seio ? "Direção °" : "Rotação °",
    min: -rMax,
    max: rMax,
    step: 0.5,
  });
  if (!opts.semPivo) {
    lista.push(
      { chave: `${prefixo}.pivoX`, rotulo: "Pivô X (sprite)", min: -1, max: 1, step: 0.01 },
      { chave: `${prefixo}.pivoY`, rotulo: "Pivô Y (sprite)", min: -1, max: 1, step: 0.01 },
    );
  }
  if (opts.seio) {
    lista.push({
      chave: `${prefixo}.aberturaMax`,
      rotulo: "Abertura máx °",
      min: 0,
      max: 60,
      step: 0.5,
    });
  }
  return lista;
}

/** @type {{ grupo: string, controles: DefControle[] }[]} */
const GRUPOS_CONTROLE = [
  {
    grupo: "Cores",
    id: "aparencia-cores",
    controles: [
      { chave: "corPele", rotulo: "Pele", tipo: "cor" },
      { chave: "corCabelo", rotulo: "Cabelo", tipo: "cor" },
      { chave: "corOlho", rotulo: "Olho (íris)", tipo: "cor" },
      { chave: "corMamilo", rotulo: "Mamilo", tipo: "cor" },
    ],
  },
  {
    grupo: "Osso central",
    id: "osso-central",
    controles: [
      { chave: "ossoCentral.x", rotulo: "Posição X (mundo)", min: -LARGURA_CENA, max: LARGURA_CENA * 2, step: 1 },
      { chave: "ossoCentral.y", rotulo: "Posição Y (mundo)", min: -ALTURA_CENA, max: ALTURA_CENA * 2, step: 1 },
      { chave: "ossoCentral.rotacao", rotulo: "Rotação °", min: -45, max: 45, step: 0.5 },
    ],
  },
  {
    grupo: "Torso",
    id: "torso",
    controles: controlesNo("torso", { offsetMin: -250, offsetMax: 250, rotMax: 25 }),
  },
  {
    grupo: "Pescoço",
    id: "pescoco",
    controles: controlesNo("pescoco", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 35,
    }),
  },
  {
    grupo: "Cabeça",
    id: "cabeca",
    controles: controlesNo("cabeca", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 45,
    }),
  },
  {
    grupo: "Boca",
    id: "boca",
    controles: controlesNo("boca", {
      offsetMin: -200,
      offsetMax: 200,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Nariz",
    id: "nariz",
    controles: controlesNo("nariz", {
      offsetMin: -200,
      offsetMax: 200,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Orelha E",
    id: "orelha-e",
    controles: controlesNo("orelhaE", {
      offsetMin: -250,
      offsetMax: 250,
      rotMax: 60,
    }),
  },
  {
    grupo: "Orelha D",
    id: "orelha-d",
    controles: controlesNo("orelhaD", {
      offsetMin: -250,
      offsetMax: 250,
      rotMax: 60,
    }),
  },
  {
    grupo: "Cabelo traseiro",
    id: "cabelo-tras",
    controles: controlesNo("cabeloTras", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 45,
    }),
  },
  ...chavesMechaTras().map((chave, i) => ({
    grupo: `Mecha trás ${i + 1}`,
    id: `mecha-tras-${i + 1}`,
    controles: controlesNo(chave, {
      offsetMin: -250,
      offsetMax: 250,
      rotMax: 60,
    }),
  })),
  {
    grupo: "Cabelo frontal",
    id: "cabelo-frontal",
    controles: controlesNo("cabeloFrontal", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 45,
    }),
  },
  {
    grupo: "Franja D",
    id: "franja-d",
    controles: controlesNo("franjaD", {
      offsetMin: -250,
      offsetMax: 250,
      rotMax: 60,
    }),
  },
  {
    grupo: "Franja E",
    id: "franja-e",
    controles: controlesNo("franjaE", {
      offsetMin: -250,
      offsetMax: 250,
      rotMax: 60,
    }),
  },
  {
    grupo: "Olho E (raiz)",
    id: "olho-e",
    controles: controlesNo("olhoE", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 45,
      escalaMax: 6,
    }),
  },
  {
    grupo: "Olho D (raiz)",
    id: "olho-d",
    controles: controlesNo("olhoD", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 45,
      escalaMax: 6,
    }),
  },
  {
    grupo: "Branco olho",
    id: "branco-olho-e",
    controles: controlesNo("brancoOlhoE", {
      offsetMin: -120,
      offsetMax: 120,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Máscara pupila",
    id: "mascara-pupila-e",
    controles: controlesNo("mascaraPupilaE", {
      offsetMin: -120,
      offsetMax: 120,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Íris",
    id: "iris-olho-e",
    controles: controlesNo("irisOlhoE", {
      offsetMin: -80,
      offsetMax: 80,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Pupila",
    id: "pupila-olho-e",
    controles: controlesNo("pupilaOlhoE", {
      offsetMin: -80,
      offsetMax: 80,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Reflexo íris",
    id: "reflexo-olho-e",
    controles: controlesNo("reflexoOlhoE", {
      offsetMin: -80,
      offsetMax: 80,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Pálpebra inf.",
    id: "palpebra-inf-e",
    controles: controlesNo("palpebraInfE", {
      offsetMin: -80,
      offsetMax: 80,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Pálpebra sup.",
    id: "palpebra-sup-e",
    controles: controlesNo("palpebraSupE", {
      offsetMin: -80,
      offsetMax: 80,
      escalaMax: 4,
    }),
  },
  {
    grupo: "Início pálpebra",
    id: "inicio-palpebra-sup-e",
    controles: controlesNo("inicioPalpebraSupE", {
      offsetMin: -120,
      offsetMax: 120,
      escalaMax: 6,
    }),
  },
  {
    grupo: "Sombrancelha",
    id: "sombrancelha-e",
    controles: controlesNo("sombrancelhaE", {
      offsetMin: -120,
      offsetMax: 120,
      escalaMax: 6,
      escalaEixos: true,
    }),
  },
  {
    grupo: "Torso baixo",
    id: "torso-baixo",
    controles: controlesNo("torsoBaixo", { offsetMin: -250, offsetMax: 250, rotMax: 25 }),
  },
  {
    grupo: "Torso centro",
    id: "torso-centro",
    controles: controlesNo("torsoCentro", { offsetMin: -250, offsetMax: 250, rotMax: 25 }),
  },
  {
    grupo: "Pussy",
    id: "pussy",
    controles: controlesNo("pussy", { offsetMin: -250, offsetMax: 250, rotMax: 25 }),
  },
  {
    grupo: "Pelvis",
    id: "pelvis",
    controles: controlesNo("pelvis", { offsetMin: -250, offsetMax: 250, rotMax: 25 }),
  },
  {
    grupo: "Coxa D",
    id: "perna-d",
    controles: controlesNo("pernaSupD", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 45,
    }),
  },
  {
    grupo: "Canela D",
    id: "perna-inf-d",
    controles: controlesNo("pernaInfD", {
      offsetMin: -450,
      offsetMax: 450,
      rotMax: 60,
    }),
  },
  {
    grupo: "Pé D",
    id: "pe-d",
    controles: controlesNo("peD", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 60,
    }),
  },
  {
    grupo: "Coxa E",
    id: "perna-e",
    controles: controlesNo("pernaSupE", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 45,
    }),
  },
  {
    grupo: "Canela E",
    id: "perna-inf-e",
    controles: controlesNo("pernaInfE", {
      offsetMin: -450,
      offsetMax: 450,
      rotMax: 60,
    }),
  },
  {
    grupo: "Pé E",
    id: "pe-e",
    controles: controlesNo("peE", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 60,
    }),
  },
  {
    grupo: "Braço E",
    id: "braco-sup-e",
    controles: controlesNo("bracoSupE", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 90,
    }),
  },
  {
    grupo: "Antebraço E",
    id: "braco-inf-e",
    controles: controlesNo("bracoInfE", {
      offsetMin: -450,
      offsetMax: 450,
      rotMax: 120,
    }),
  },
  {
    grupo: "Mão E",
    id: "mao-e",
    controles: controlesNo("maoE", {
      offsetMin: -200,
      offsetMax: 450,
      rotMax: 90,
    }),
  },
  {
    grupo: "Braço D",
    id: "braco-sup-d",
    controles: controlesNo("bracoSupD", {
      offsetMin: -350,
      offsetMax: 350,
      rotMax: 90,
    }),
  },
  {
    grupo: "Antebraço D",
    id: "braco-inf-d",
    controles: controlesNo("bracoInfD", {
      offsetMin: -450,
      offsetMax: 450,
      rotMax: 120,
    }),
  },
  {
    grupo: "Mão D",
    id: "mao-d",
    controles: controlesNo("maoD", {
      offsetMin: -200,
      offsetMax: 450,
      rotMax: 90,
    }),
  },
  {
    grupo: "Umbigo",
    id: "umbigo",
    controles: controlesNo("umbigo", {
      offsetMin: -200,
      offsetMax: 200,
      escalaMax: 6,
      rotMax: 35,
    }),
  },
  {
    grupo: "Osso peito",
    id: "osso-peito",
    controles: controlesNo("ossoPeito", {
      semPivo: true,
      rotMax: 25,
      offsetMin: -300,
      offsetMax: 300,
    }),
  },
  {
    grupo: "Seio E",
    id: "seio-e",
    controles: controlesNo("seioE", { seio: true }),
  },
  {
    grupo: "Seio D",
    id: "seio-d",
    controles: controlesNo("seioD", { seio: true }),
  },
  {
    grupo: "Mamilo E",
    id: "mamilo-e",
    controles: controlesNo("mamiloE", {
      offsetMin: -120,
      offsetMax: 120,
      escalaMax: 1.5,
    }),
  },
  {
    grupo: "Mamilo D",
    id: "mamilo-d",
    controles: controlesNo("mamiloD", {
      offsetMin: -120,
      offsetMax: 120,
      escalaMax: 1.5,
    }),
  },
  {
    grupo: "Mamilo · jiggle",
    id: "mamilo-jiggle",
    controles: [
      {
        chave: "mamiloLiberdade",
        rotulo: "Liberdade orbital",
        min: 0,
        max: 1,
        step: 0.05,
      },
    ],
  },
  {
    grupo: "Pêndulo",
    id: "fisica-pendulo",
    controles: [
      { chave: "comprimentoPendulo", rotulo: "Comprimento", min: 8, max: 120, step: 1 },
      { chave: "rigidezPendulo", rotulo: "Rigidez angular", min: 4, max: 120, step: 1 },
      { chave: "amortecimentoPendulo", rotulo: "Amortec. angular", min: 0.4, max: 0.98, step: 0.01 },
      { chave: "massaSeio", rotulo: "Massa", min: 0.3, max: 3, step: 0.05 },
      { chave: "gravidade", rotulo: "Gravidade", min: 0, max: 400, step: 5 },
      { chave: "inerciaCorpo", rotulo: "Inércia corpo", min: 0, max: 2, step: 0.05 },
      { chave: "limiteHorizontal", rotulo: "Limite px horizontal", min: 0, max: 120, step: 1 },
      { chave: "limiteVertical", rotulo: "Limite px vertical", min: 0, max: 120, step: 1 },
    ],
  },
  {
    grupo: "Shear / bounce",
    id: "fisica-shear",
    controles: [
      { chave: "forcaShear", rotulo: "Força shear", min: 0, max: 1.5, step: 0.01 },
      { chave: "rigidezShear", rotulo: "Rigidez shear", min: 1, max: 120, step: 1 },
      { chave: "amortecimentoShear", rotulo: "Amortec. shear", min: 0.4, max: 0.98, step: 0.01 },
      { chave: "rigidezStretch", rotulo: "Rigidez stretch", min: 4, max: 120, step: 1 },
      { chave: "amortecimentoStretch", rotulo: "Amortec. stretch", min: 0.4, max: 0.98, step: 0.01 },
      { chave: "bounce", rotulo: "Bounce (squash)", min: 0, max: 2, step: 0.01 },
    ],
  },
  {
    grupo: "Cabelo · mola",
    id: "fisica-cabelo",
    controles: [
      { chave: "cabeloMassa", rotulo: "Massa", min: 0.2, max: 3, step: 0.05 },
      { chave: "cabeloRigidez", rotulo: "Rigidez", min: 4, max: 120, step: 1 },
      { chave: "cabeloAmortecimento", rotulo: "Amortecimento", min: 0.5, max: 0.98, step: 0.01 },
      { chave: "cabeloGanhoVento", rotulo: "Ganho vento", min: 0, max: 3, step: 0.05 },
      { chave: "cabeloGanhoRespiracao", rotulo: "Ganho respiração", min: 0, max: 3, step: 0.05 },
      { chave: "cabeloLimiteAngulo", rotulo: "Limite ângulo °", min: 2, max: 30, step: 0.5 },
      { chave: "cabeloInerciaCabeca", rotulo: "Inércia cabeça", min: 0, max: 2, step: 0.05 },
    ],
  },
  {
    grupo: "Vento",
    id: "fisica-vento",
    controles: [
      { chave: "ventoAmpX", rotulo: "Amp. X", min: 0, max: 40, step: 0.5 },
      { chave: "ventoAmpY", rotulo: "Amp. Y", min: 0, max: 24, step: 0.5 },
      { chave: "ventoFreq", rotulo: "Freq. Hz", min: 0.02, max: 1.5, step: 0.02 },
      { chave: "ventoTurbulencia", rotulo: "Turbulência", min: 0, max: 1, step: 0.05 },
    ],
  },
  {
    grupo: "Procedural",
    id: "anim-procedural",
    controles: [
      { chave: "respiracaoAmplitude", rotulo: "Respiração escala", min: 0, max: 0.15, step: 0.005 },
      { chave: "respiracaoFreq", rotulo: "Respiração Hz", min: 0.1, max: 1.2, step: 0.02 },
      { chave: "respiracaoAfastamento", rotulo: "Afastamento seios", min: 0, max: 500, step: 5 },
      { chave: "respiracaoAberturaPeito", rotulo: "Abertura peito X", min: 0, max: 2, step: 0.05 },
      { chave: "respiracaoRotSeios", rotulo: "Rot. seios resp. °", min: 0, max: 30, step: 0.5 },
      { chave: "balancoCorpo", rotulo: "Balanço °", min: 0, max: 6, step: 0.1 },
      { chave: "microAgitacao", rotulo: "Micro agitação", min: 0, max: 2, step: 0.05 },
      { chave: "idleRaizAmpX", rotulo: "Idle raiz X px", min: 0, max: 12, step: 0.1 },
      { chave: "idleRaizAmpY", rotulo: "Idle raiz Y px", min: 0, max: 12, step: 0.1 },
      { chave: "zoomCena", rotulo: "Zoom cena", min: 0.25, max: 25, step: 0.05 },
      { chave: "chaoY", rotulo: "Chão Y", min: 700, max: 980, step: 1 },
    ],
  },
  {
    grupo: "Olho · olhar / piscada",
    id: "anim-olho",
    controles: [
      { chave: "olhoRepousoX", rotulo: "Repouso X (0=FLA)", min: -12, max: 12, step: 0.1 },
      { chave: "olhoRepousoY", rotulo: "Repouso Y (0=FLA)", min: -12, max: 12, step: 0.1 },
      { chave: "olhoOlharRaio", rotulo: "Raio olhar", min: 2, max: 24, step: 0.5 },
      { chave: "olhoOlharSuavidade", rotulo: "Suavidade olhar", min: 2, max: 30, step: 0.5 },
      { chave: "olhoPiscadaCursoSup", rotulo: "Curso pálp. sup.", min: 0, max: 36, step: 0.5 },
      { chave: "olhoPiscadaCursoInf", rotulo: "Curso pálp. inf.", min: 0, max: 16, step: 0.5 },
      { chave: "olhoPiscadaCursoInicio", rotulo: "Curso início pálp.", min: 0, max: 36, step: 0.5 },
      { chave: "olhoPiscadaEscalaYMin", rotulo: "Globo Y fechado", min: 0, max: 0.35, step: 0.01 },
      { chave: "olhoPiscadaFechaMs", rotulo: "Fecha ms", min: 20, max: 160, step: 5 },
      { chave: "olhoPiscadaHoldMs", rotulo: "Hold ms", min: 0, max: 120, step: 5 },
      { chave: "olhoPiscadaAbreMs", rotulo: "Abre ms", min: 40, max: 280, step: 5 },
      { chave: "olhoPiscadaIntervaloMin", rotulo: "Intervalo min s", min: 0.5, max: 6, step: 0.1 },
      { chave: "olhoPiscadaIntervaloMax", rotulo: "Intervalo max s", min: 1, max: 10, step: 0.1 },
    ],
  },
];

/**
 * Seções do painel (acordeão). `aberta` = aberta no load.
 * @type {{ id: string, titulo: string, dica: string, aberta?: boolean, grupos: string[] }[]}
 */
export const SECOES_PAINEL = [
  {
    id: "aparencia",
    titulo: "Aparência",
    dica: "pele · cabelo · olho · mamilo",
    aberta: true,
    grupos: ["aparencia-cores"],
  },
  {
    id: "raiz",
    titulo: "Raiz",
    dica: "osso central",
    grupos: ["osso-central"],
  },
  {
    id: "superior",
    titulo: "Superior",
    dica: "torso · pescoço · cabeça · boca · nariz · orelhas",
    grupos: ["torso", "pescoco", "cabeca", "boca", "nariz", "orelha-e", "orelha-d"],
  },
  {
    id: "cabelo",
    titulo: "Cabelo",
    dica: "traseiro · mechas · frontal · franjas",
    grupos: [
      "cabelo-tras",
      ...chavesMechaTras().map((_, i) => `mecha-tras-${i + 1}`),
      "cabelo-frontal",
      "franja-d",
      "franja-e",
    ],
  },
  {
    id: "olho-e",
    titulo: "Olho E",
    dica: "branco · máscara · íris · pálpebras · sobrancelhas",
    grupos: [
      "olho-e",
      "olho-d",
      "branco-olho-e",
      "mascara-pupila-e",
      "iris-olho-e",
      "pupila-olho-e",
      "reflexo-olho-e",
      "palpebra-inf-e",
      "palpebra-sup-e",
      "inicio-palpebra-sup-e",
      "sombrancelha-e",
    ],
  },
  {
    id: "bracos",
    titulo: "Braços",
    dica: "superior · antebraço · mão",
    grupos: [
      "braco-sup-e",
      "braco-inf-e",
      "mao-e",
      "braco-sup-d",
      "braco-inf-d",
      "mao-d",
    ],
  },
  {
    id: "seios",
    titulo: "Seios",
    dica: "peito · seios · mamilos",
    aberta: false,
    grupos: ["osso-peito", "seio-e", "seio-d", "mamilo-e", "mamilo-d", "mamilo-jiggle"],
  },
  {
    id: "inferior",
    titulo: "Inferior",
    dica: "abdomen · pelvis · pernas",
    grupos: ["torso-baixo", "torso-centro", "pussy", "pelvis", "perna-d", "perna-inf-d", "pe-d", "perna-e", "perna-inf-e", "pe-e", "umbigo"],
  },
  {
    id: "fisica",
    titulo: "Física",
    dica: "pêndulo · shear · cabelo · vento",
    grupos: ["fisica-pendulo", "fisica-shear", "fisica-cabelo", "fisica-vento"],
  },
  {
    id: "animacao",
    titulo: "Animação",
    dica: "respiração · olho · zoom",
    grupos: ["anim-procedural", "anim-olho"],
  },
];

/** @type {Map<string, { grupo: string, id: string, controles: DefControle[] }>} */
const mapaGrupos = new Map(GRUPOS_CONTROLE.map((g) => [g.id, g]));

/** @param {string} id */
export function obterGrupoControle(id) {
  return mapaGrupos.get(id);
}

/** Lista plana (sync / export). */
export const DEFINICOES_CONTROLE = GRUPOS_CONTROLE.map(({ grupo, controles }) => ({
  grupo,
  controles,
}));

/** Índice chave → def (O(1) no sync). */
export const MAPA_DEFS_CONTROLE = (() => {
  /** @type {Map<string, DefControle>} */
  const m = new Map();
  for (const g of GRUPOS_CONTROLE) {
    for (const d of g.controles) m.set(d.chave, d);
  }
  return m;
})();
