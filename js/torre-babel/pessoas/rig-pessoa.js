import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Esqueleto rígido das pessoas da torre. Cada vértice pertence a um osso
 * (aPeca.x) e o vertex shader compõe a cadeia quadril → coxa → canela e
 * tronco → braço → antebraço, então há joelhos, cotovelos, cabeça e tronco
 * articulados sem skinning de verdade (uma matriz por instância, nada de
 * texturas de animação).
 *
 * Referencial de repouso: de pé, olhando para +z, pés em y = 0, x positivo
 * do lado esquerdo do corpo.
 */

export const OSSO = {
  QUADRIL: 0,
  TRONCO: 1,
  CABECA: 2,
  COXA_E: 3,
  COXA_D: 4,
  CANELA_E: 5,
  CANELA_D: 6,
  BRACO_E: 7,
  BRACO_D: 8,
  ANTEBRACO_E: 9,
  ANTEBRACO_D: 10,
  CARGA: 11,
  /** Mãos: giram no punho, levando junto o que seguram. */
  MAO_E: 12,
  MAO_D: 13,
};

/** Pivôs das articulações no repouso (metros, antes da escala da pessoa). */
export const ARTICULACAO = {
  quadril: 0.86,
  ladoQuadril: 0.1,
  joelho: 0.46,
  ombro: 1.36,
  ladoOmbro: 0.27,
  cotovelo: 1.08,
  punho: 0.8,
  pescoco: 1.47,
};

/** Atividades; o shader traduz cada uma em ângulos de articulação ao longo do tempo. */
export const POSE = {
  ANDAR: 0,
  MARTELAR: 1,
  PUXAR: 2,
  SERRAR: 3,
  VARRER: 4,
  MEXER: 5,
  AJOELHAR: 6,
  DORMIR: 7,
  SENTAR_COMER: 8,
  SENTAR_BEBER: 9,
  SENTAR_CONVERSAR: 10,
  SENTAR_ESCREVER: 11,
  SENTAR_FLAUTA: 12,
  SENTINELA: 13,
  /** Coreografia de transição (levantar, deitar, sentar); os detalhes vêm no atributo aTransicao. */
  TRANSICAO: 14,
  /** Em guarda (andando ou parado), arma pronta e escudo à frente. */
  GUARDA: 15,
  /** Golpe da arma da mão; aTransicao.x = variante do combo + progresso (0 a 1). */
  GOLPE: 16,
  /** Escudo (ou arma) levantado na frente do corpo. */
  DEFESA: 17,
  /** Esquiva agachada; aTransicao.x = progresso. */
  ESQUIVA: 18,
  /** Cambaleando depois de levar um golpe; aTransicao.x = progresso. */
  ATINGIDO: 19,
  /** Caindo de costas e ficando no chão; aTransicao.x = progresso (1 = deitado). */
  CAIDO: 20,
  /** Salto; aTransicao.x = 0 a 1 no ar (subindo, ápice, caindo) e 1 a 2 no pouso. */
  SALTO: 21,
  /** Andando com as mãos baixas à frente, nos varais do carrinho de mão. */
  EMPURRAR: 22,
  /**
   * Voando: aTransicao.x = rapidez horizontal (0 pairando a 1 deitado no ar
   * com o punho à frente) e a amplitude da marcha = subida (-1 a 1).
   */
  VOAR: 23,
};

/** Objetos na mão. A tocha vai na mão esquerda; o resto na direita (a tabuinha do escriba na esquerda). */
export const FERRAMENTA = {
  NENHUMA: 0,
  TOCHA: 1,
  MARTELO: 2,
  SERROTE: 3,
  VASSOURA: 4,
  CONCHA: 5,
  TIGELA: 6,
  COPO: 7,
  ESTILETE: 8,
  COLHER_PEDREIRO: 9,
  FLAUTA: 10,
  /** Lança de pé na mão direita. */
  LANCA: 11,
  /** Escudo redondo no antebraço esquerdo; vai junto com a ferramenta da mão (veja `codificarMaos`). */
  ESCUDO: 12,
};

/** O escudo é um bit à parte no valor de ferramenta da instância: mão direita + 32 se há escudo. */
export const BIT_ESCUDO = 32;

/** Valor de ferramenta da instância com a mão direita (ou a tocha) e o escudo no braço esquerdo. */
export function codificarMaos(ferramenta, escudo) {
  return (ferramenta % BIT_ESCUDO) + (escudo ? BIT_ESCUDO : 0);
}

/** Ferramenta da mão sem o escudo. */
export function ferramentaDaMao(valor) {
  return Math.round(valor) % BIT_ESCUDO;
}

export function temEscudo(valor) {
  return Math.round(valor) >= BIT_ESCUDO;
}

/** Kit do guarda: lança na mão direita e escudo no braço esquerdo. */
export const MAOS_GUARDA = codificarMaos(FERRAMENTA.LANCA, true);

/** Como cada ferramenta golpeia: estocada (lança), golpe largo (cabos e hastes) ou soco. */
export const TIPO_GOLPE = { SOCO: 0, ESTOCADA: 1, LARGO: 2 };

export function tipoGolpe(ferramenta) {
  const f = ferramentaDaMao(ferramenta);
  if (f === FERRAMENTA.LANCA) return TIPO_GOLPE.ESTOCADA;
  if (f === FERRAMENTA.NENHUMA || f === FERRAMENTA.TIGELA || f === FERRAMENTA.COPO) return TIPO_GOLPE.SOCO;
  return TIPO_GOLPE.LARGO;
}

export const NOME_FERRAMENTA = {
  [FERRAMENTA.NENHUMA]: "Mãos vazias",
  [FERRAMENTA.TOCHA]: "Tocha",
  [FERRAMENTA.MARTELO]: "Martelo",
  [FERRAMENTA.SERROTE]: "Serrote",
  [FERRAMENTA.VASSOURA]: "Vassoura",
  [FERRAMENTA.CONCHA]: "Concha",
  [FERRAMENTA.TIGELA]: "Tigela",
  [FERRAMENTA.COPO]: "Copo",
  [FERRAMENTA.ESTILETE]: "Estilete e tabuinha",
  [FERRAMENTA.COLHER_PEDREIRO]: "Colher de pedreiro",
  [FERRAMENTA.FLAUTA]: "Flauta",
  [FERRAMENTA.LANCA]: "Lança",
  [FERRAMENTA.ESCUDO]: "Escudo",
};

/** Ferramenta que combina com cada pose (a CPU pode trocar, p.ex. tocha ao andar). */
export const FERRAMENTA_DA_POSE = [
  FERRAMENTA.NENHUMA,
  FERRAMENTA.MARTELO,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.SERROTE,
  FERRAMENTA.VASSOURA,
  FERRAMENTA.CONCHA,
  FERRAMENTA.COLHER_PEDREIRO,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.TIGELA,
  FERRAMENTA.COPO,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.ESTILETE,
  FERRAMENTA.FLAUTA,
  MAOS_GUARDA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
  FERRAMENTA.NENHUMA,
];

/** Altura do assento que as poses sentadas supõem (bancos dos salões e das casas). */
export const ALTURA_ASSENTO = 0.46;
/** Quanto o corpo deitado fica acima do colchão. */
export const ESPESSURA_DEITADO = 0.16;

/** TUNICA usa a cor da instância (roupa de cima no corpo, fio ou tecido no cabelo); SAIA é o segundo tom da roupa. */
export const COR = { TUNICA: 0, PELE: 1, CARGA: 2, MADEIRA: 3, METAL: 4, BARRO: 5, PALHA: 6, COURO: 7, SAIA: 8, OURO: 9 };

/**
 * Região do corpo de cada vértice: diz ao shader como deformar (busto,
 * cintura, quadril, peso, saia) e que parte a roupa cobre.
 */
export const REGIAO = {
  RIGIDA: 0,
  PELVE: 1,
  VENTRE: 2,
  PEITO: 3,
  BUSTO: 4,
  GLUTEO: 5,
  SAIA: 6,
  COXA: 7,
  CANELA: 8,
  BRACO: 9,
  ANTEBRACO: 10,
  PESCOCO: 11,
  CABECA: 12,
  BRINCO: 13,
  CABELO: 14,
  CARGA: 15,
};

/**
 * Braço esquerdo segurando a tocha: braço levemente à frente, cotovelo
 * dobrado com a mão na altura do peito e a haste de pé, afastada da cabeça.
 */
export const BRACO_TOCHA = { ombro: -0.5, cotovelo: -1.55, abre: -0.12 };
const PEGADA_TOCHA = { x: ARTICULACAO.ladoOmbro, y: 0.75, z: 0.01 };
const HASTE_TOCHA = { atras: 0.12, frente: 0.55 };

function girarX(p, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x, y: c * p.y - s * p.z, z: s * p.y + c * p.z };
}

function girarZ(p, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: c * p.x - s * p.y, y: s * p.x + c * p.y, z: p.z };
}

/**
 * Braço direito do guarda com a lança: cotovelo dobrado, mão à frente do
 * quadril e a haste de pé com o conto no chão. Sem abertura, para a haste
 * ficar no prumo.
 */
export const BRACO_LANCA = { ombro: -0.15, cotovelo: -1.25, abre: 0 };
/** Braço esquerdo da sentinela: escudo apoiado ao lado do corpo, um pouco à frente. */
export const BRACO_ESCUDO = { ombro: -0.12, cotovelo: -0.35, abre: 0.1 };
const PEGADA_LANCA = { x: -ARTICULACAO.ladoOmbro, y: 0.75, z: 0.01 };
const LANCA = { frente: 1.2, raio: 0.022, ponta: 0.24 };
const ESCUDO = { raio: 0.34, y: 0.9 };

/** Mesma cadeia ombro → cotovelo do shader, aplicada a um ponto do antebraço ou da mão com o punho reto (lado de `p.x`). */
function posarAntebraco(p, braco) {
  const A = ARTICULACAO;
  const lado = p.x >= 0 ? 1 : -1;
  const cotovelo = { x: lado * A.ladoOmbro, y: A.cotovelo, z: 0 };
  const ombro = { x: lado * A.ladoOmbro, y: A.ombro, z: 0 };
  let q = girarX({ x: p.x - cotovelo.x, y: p.y - cotovelo.y, z: p.z - cotovelo.z }, braco.cotovelo);
  q = { x: q.x + cotovelo.x - ombro.x, y: q.y + cotovelo.y - ombro.y, z: q.z + cotovelo.z - ombro.z };
  q = girarZ(girarX(q, braco.ombro), braco.abre * lado);
  return { x: q.x + ombro.x, y: q.y + ombro.y, z: q.z + ombro.z };
}

/** Direção, no repouso, de uma haste que fica de pé quando o braço está na pose dada. */
function direcaoDePe(braco) {
  return girarX({ x: 0, y: 1, z: 0 }, -(braco.ombro + braco.cotovelo));
}

const DIRECAO_HASTE = direcaoDePe(BRACO_TOCHA);

/** Ponta da tocha no repouso (osso da mão esquerda); o shader da chama a leva para a pose. */
export const PONTA_TOCHA_REPOUSO = {
  x: PEGADA_TOCHA.x,
  y: PEGADA_TOCHA.y + DIRECAO_HASTE.y * HASTE_TOCHA.frente,
  z: PEGADA_TOCHA.z + DIRECAO_HASTE.z * HASTE_TOCHA.frente,
};

function criarHasteTocha() {
  const comprimento = HASTE_TOCHA.atras + HASTE_TOCHA.frente;
  const haste = new THREE.CylinderGeometry(0.03, 0.022, comprimento, 6);
  haste.translate(0, (HASTE_TOCHA.frente - HASTE_TOCHA.atras) / 2, 0);
  haste.rotateX(Math.atan2(DIRECAO_HASTE.z, DIRECAO_HASTE.y));
  haste.translate(PEGADA_TOCHA.x, PEGADA_TOCHA.y, PEGADA_TOCHA.z);
  return haste;
}

/** Haste e ponta de bronze da lança; o conto encosta no chão quando o braço está na pose. */
function criarLanca() {
  const direcao = direcaoDePe(BRACO_LANCA);
  const atras = posarAntebraco(PEGADA_LANCA, BRACO_LANCA).y - 0.03;
  const giro = Math.atan2(direcao.z, direcao.y);
  const posicionar = (g) => {
    g.rotateX(giro);
    g.translate(PEGADA_LANCA.x, PEGADA_LANCA.y, PEGADA_LANCA.z);
    return g;
  };
  const comprimento = atras + LANCA.frente;
  const haste = new THREE.CylinderGeometry(LANCA.raio, LANCA.raio, comprimento, 6);
  haste.translate(0, (LANCA.frente - atras) / 2, 0);
  const ponta = new THREE.ConeGeometry(LANCA.raio * 2, LANCA.ponta, 6);
  ponta.translate(0, LANCA.frente + LANCA.ponta / 2, 0);
  const alvado = new THREE.CylinderGeometry(LANCA.raio * 1.5, LANCA.raio * 1.5, 0.06, 6);
  alvado.translate(0, LANCA.frente - 0.02, 0);
  return { haste: posicionar(haste), ponta: posicionar(ponta), alvado: posicionar(alvado) };
}

/** Escudo redondo preso ao antebraço esquerdo: aro de bronze, couro e umbo. */
function criarEscudo() {
  const xe = ARTICULACAO.ladoOmbro;
  const disco = (raio, espessura, x) => {
    const g = new THREE.CylinderGeometry(raio, raio, espessura, 14);
    g.rotateZ(Math.PI / 2);
    g.translate(x, ESCUDO.y, 0);
    return g;
  };
  return {
    aro: disco(ESCUDO.raio, 0.024, xe + 0.07),
    couro: disco(ESCUDO.raio * 0.9, 0.03, xe + 0.078),
    umbo: disco(0.075, 0.05, xe + 0.1),
  };
}

const molde = { a: 0, b: 0, osso: 0 };

/**
 * Prepara uma peça para o merge: atributos por vértice `aPeca` (osso, tipo de
 * cor, ferramenta, região) e `aMolde` (dois parâmetros livres da região, p.ex.
 * altura na saia ou peso do balanço do cabelo). `porVertice(x, y, z, molde)`
 * pode preencher `molde.a`, `molde.b` e trocar `molde.osso` vértice a vértice.
 */
export function peca(geo, osso, cor, ferramenta = FERRAMENTA.NENHUMA, regiao = REGIAO.RIGIDA, porVertice = null) {
  let g = geo;
  if (g.attributes.uv) g.deleteAttribute("uv");
  if (!g.index) {
    g.deleteAttribute("normal");
    g = mergeVertices(geo);
    geo.dispose();
    g.computeVertexNormals();
  }
  const pos = g.attributes.position;
  const n = pos.count;
  const dados = new Float32Array(n * 4);
  const moldes = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    molde.a = 0;
    molde.b = 0;
    molde.osso = osso;
    if (porVertice) porVertice(pos.getX(i), pos.getY(i), pos.getZ(i), molde);
    dados[i * 4] = molde.osso;
    dados[i * 4 + 1] = cor;
    dados[i * 4 + 2] = ferramenta;
    dados[i * 4 + 3] = regiao;
    moldes[i * 2] = molde.a;
    moldes[i * 2 + 1] = molde.b;
  }
  g.setAttribute("aPeca", new THREE.Float32BufferAttribute(dados, 4));
  g.setAttribute("aMolde", new THREE.Float32BufferAttribute(moldes, 2));
  return g;
}

export function bloco(sx, sy, sz, x, y, z) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}

export function cilindro(rTopo, rBase, altura, lados, x, y, z) {
  const g = new THREE.CylinderGeometry(rTopo, rBase, altura, lados);
  g.translate(x, y, z);
  return g;
}

/**
 * Ferramentas modeladas na mão em repouso (braço pendurado, punho reto, mão
 * em y ≈ 0,75, polegar para a frente). Cabos curtos atravessam o punho
 * fechado e saem para a frente; hastes longas seguem o antebraço.
 */
export function ferramentas() {
  const F = FERRAMENTA;
  const xd = -ARTICULACAO.ladoOmbro;
  const xe = ARTICULACAO.ladoOmbro;
  const D = OSSO.MAO_D;
  const E = OSSO.MAO_E;
  const flauta = new THREE.CylinderGeometry(0.016, 0.016, 0.46, 6);
  flauta.rotateX(Math.atan2(0.88, 0.48));
  flauta.translate(xd, 0.75 + 0.48 * 0.12, 0.01 + 0.88 * 0.12);
  const lanca = criarLanca();
  const escudo = criarEscudo();
  return [
    peca(lanca.haste, D, COR.MADEIRA, F.LANCA),
    peca(lanca.ponta, D, COR.METAL, F.LANCA),
    peca(lanca.alvado, D, COR.METAL, F.LANCA),
    peca(escudo.aro, OSSO.ANTEBRACO_E, COR.METAL, F.ESCUDO),
    peca(escudo.couro, OSSO.ANTEBRACO_E, COR.COURO, F.ESCUDO),
    peca(escudo.umbo, OSSO.ANTEBRACO_E, COR.OURO, F.ESCUDO),

    peca(criarHasteTocha(), E, COR.MADEIRA, F.TOCHA),

    peca(bloco(0.035, 0.035, 0.38, xd, 0.74, 0.13), D, COR.MADEIRA, F.MARTELO),
    peca(bloco(0.075, 0.2, 0.08, xd, 0.74, 0.31), D, COR.METAL, F.MARTELO),

    peca(bloco(0.05, 0.1, 0.1, xd, 0.72, 0.02), D, COR.MADEIRA, F.SERROTE),
    peca(bloco(0.012, 0.56, 0.13, xd, 0.4, 0.04), D, COR.METAL, F.SERROTE),

    peca(bloco(0.04, 1.3, 0.04, xd, 0.2, 0.02), D, COR.MADEIRA, F.VASSOURA),
    peca(bloco(0.24, 0.3, 0.09, xd, -0.55, 0.02), D, COR.PALHA, F.VASSOURA),

    peca(bloco(0.03, 0.62, 0.03, xd, 0.47, 0.02), D, COR.MADEIRA, F.CONCHA),
    peca(cilindro(0.06, 0.04, 0.05, 6, xd, 0.15, 0.03), D, COR.MADEIRA, F.CONCHA),

    peca(cilindro(0.095, 0.06, 0.07, 8, xd, 0.69, 0.08), D, COR.BARRO, F.TIGELA),
    peca(bloco(0.07, 0.04, 0.07, xd, 0.73, 0.08), D, COR.CARGA, F.TIGELA),

    peca(cilindro(0.045, 0.038, 0.12, 7, xd, 0.73, 0.07), D, COR.BARRO, F.COPO),

    peca(bloco(0.015, 0.17, 0.015, xd, 0.66, 0.03), D, COR.MADEIRA, F.ESTILETE),
    peca(bloco(0.17, 0.035, 0.23, xe, 0.71, 0.09), E, COR.BARRO, F.ESTILETE),

    peca(bloco(0.03, 0.13, 0.03, xd, 0.68, 0.02), D, COR.MADEIRA, F.COLHER_PEDREIRO),
    peca(bloco(0.13, 0.012, 0.18, xd, 0.6, 0.08), D, COR.METAL, F.COLHER_PEDREIRO),

    peca(flauta, D, COR.MADEIRA, F.FLAUTA),
  ];
}

/** Junta as peças num só BufferGeometry e descarta as originais. */
export function juntarPecas(partes) {
  const geo = mergeGeometries(partes);
  partes.forEach((p) => p.dispose());
  return geo;
}
