import * as THREE from "three";
import {
  aneisEsfera,
  anelY,
  criarSorteio,
  malhaDeAneis,
  pousarNaSuperficie,
  suavizarGeometria,
} from "./geometria.js";
import {
  criarGeometriaGluteo,
  criarGeometriaMamilo,
  criarGeometriaMamiloHomem,
  criarGeometriaSeio,
  criarGeometriasUmbigo,
  pesarSeio,
} from "./detalhes-corpo.js";
import { criarGeometriaCabelo } from "./cabelo.js";
import { criarMaterialCabelo } from "./material-cabelo.js";
import { criarGeometriaCabeca, criarGeometriaNariz, criarGeometriaOrelha } from "./rosto.js";
import { criarRostoExpressivo } from "./expressao/rosto-expressivo.js";
import { pesarGeometriaNaRegiao } from "./regiao-tecido.js";

const COR_PELE = new THREE.Color(0xe3c0aa);
const COR_JUNTA = new THREE.Color(0xd3aa93);
/** Quinas das mechas mais fechadas que isto continuam vincadas na versão lisa do cabelo. */
const ANGULO_DOBRA_CABELO = THREE.MathUtils.degToRad(55);

/**
 * Tronco em três peças, uma por vértebra do esqueleto do Mixamo. Cada peça entra um pouco,
 * mais fina, dentro da vizinha para não abrir fresta quando a coluna dobra.
 */
const TORAX = [
  { y: 1.372, rx: 0.042, zf: 0.034, zb: 0.04, cz: -0.012 },
  { y: 1.358, rx: 0.084, zf: 0.044, zb: 0.05, cz: -0.01 },
  { y: 1.325, rx: 0.1, zf: 0.058, zb: 0.062, cz: -0.006 },
  { y: 1.27, rx: 0.105, zf: 0.068, zb: 0.07 },
  { y: 1.21, rx: 0.104, zf: 0.07, zb: 0.068 },
  { y: 1.17, rx: 0.099, zf: 0.07, zb: 0.064 },
  { y: 1.15, rx: 0.087, zf: 0.059, zb: 0.055 },
];

const ABDOMEN_ALTO = [
  { y: 1.19, rx: 0.094, zf: 0.064, zb: 0.058 },
  { y: 1.17, rx: 0.099, zf: 0.07, zb: 0.064 },
  { y: 1.145, rx: 0.093, zf: 0.062, zb: 0.06 },
  { y: 1.085, rx: 0.084, zf: 0.062, zb: 0.05 },
  { y: 1.065, rx: 0.08, zf: 0.058, zb: 0.047 },
];

const ABDOMEN_BAIXO = [
  { y: 1.105, rx: 0.079, zf: 0.057, zb: 0.045 },
  { y: 1.085, rx: 0.084, zf: 0.062, zb: 0.05 },
  { y: 1.03, rx: 0.098, zf: 0.067, zb: 0.056 },
  { y: 0.985, rx: 0.12, zf: 0.077, zb: 0.075, curva: 0.008 },
  { y: 0.94, rx: 0.14, zf: 0.086, zb: 0.084, curva: 0.02, curvaTras: 0.022 },
];

const PESCOCO = [
  { y: 1.435, rx: 0.031, zf: 0.034, cz: -0.008 },
  { y: 1.395, rx: 0.031, zf: 0.033, cz: -0.012 },
  { y: 1.36, rx: 0.038, zf: 0.036, cz: -0.014 },
];

const QUADRIL = [
  { y: 0.955, rx: 0.122, zf: 0.064, zb: 0.080 },
  { y: 0.93, rx: 0.138, zf: 0.074, zb: 0.102 },
  { y: 0.905, rx: 0.130, zf: 0.076, zb: 0.100, sulcoTras: { profundidade: 0.012, largura: 0.032 } },
  { y: 0.87, rx: 0.088, zf: 0.074, zb: 0.092, sulcoTras: { profundidade: 0.02, largura: 0.032 } },
  { y: 0.84, rx: 0.046, zf: 0.064, zb: 0.076, sulcoTras: { profundidade: 0.02, largura: 0.026 } },
  { y: 0.818, rx: 0.018, zf: 0.042, zb: 0.050 },
];

const COXA = [
  { y: 0.892, cx: 0.092, rx: 0.056, zf: 0.054, zb: 0.074, inclX: 0.75 },
  { y: 0.872, cx: 0.091, rx: 0.07, zf: 0.07, zb: 0.08, inclX: 0.62 },
  { y: 0.83, cx: 0.09, rx: 0.078, zf: 0.079, zb: 0.088, inclX: 0.36 },
  { y: 0.775, cx: 0.09, rx: 0.079, zf: 0.081, zb: 0.094, inclX: 0.1 },
  { y: 0.7, cx: 0.086, rx: 0.076, zf: 0.078, zb: 0.078, cz: -0.003 },
  { y: 0.6, cx: 0.076, rx: 0.063, zf: 0.066, zb: 0.062, cz: -0.01 },
  { y: 0.505, cx: 0.066, rx: 0.051, zf: 0.054, zb: 0.052, cz: -0.018 },
];

const CANELA = [
  { y: 0.449, cx: 0.065, rx: 0.044, zf: 0.044, zb: 0.044, cz: -0.022 },
  { y: 0.43, cx: 0.065, rx: 0.047, zf: 0.046, zb: 0.05, cz: -0.024 },
  { y: 0.36, cx: 0.065, rx: 0.046, zf: 0.042, zb: 0.058, cz: -0.028 },
  { y: 0.27, cx: 0.063, rx: 0.038, zf: 0.036, zb: 0.048, cz: -0.034 },
  { y: 0.18, cx: 0.061, rx: 0.03, zf: 0.031, zb: 0.034, cz: -0.04 },
  { y: 0.108, cx: 0.06, rx: 0.027, zf: 0.029, zb: 0.029, cz: -0.044 },
];

const BRACO = [
  { y: 0.026, rx: 0.022, zf: 0.028, inclX: -0.25 },
  { y: 0.008, rx: 0.031, zf: 0.038, inclX: -0.2 },
  { y: -0.05, rx: 0.034, zf: 0.04 },
  { y: -0.12, rx: 0.032, zf: 0.036 },
  { y: -0.196, rx: 0.028, zf: 0.031, inclX: 0.12 },
];

const ANTEBRACO = [
  { y: -0.012, rx: 0.027, zf: 0.029, inclX: 0.12 },
  { y: -0.055, rx: 0.03, zf: 0.032 },
  { y: -0.12, rx: 0.025, zf: 0.028 },
  { y: -0.196, rx: 0.017, zf: 0.021 },
];

const PALMA = [
  { y: -0.004, rx: 0.01, zf: 0.015 },
  { y: -0.026, rx: 0.013, zf: 0.024 },
  { y: -0.058, rx: 0.012, zf: 0.029 },
  { y: -0.078, rx: 0.009, zf: 0.028 },
];

/** Dedos na ordem do Mixamo: posição em Z na palma, comprimento e raio. */
const DEDOS = [
  { nome: "Index", z: 0.0215, y: -0.072, comprimento: 0.062, raio: 0.0074 },
  { nome: "Middle", z: 0.0072, y: -0.075, comprimento: 0.07, raio: 0.0077 },
  { nome: "Ring", z: -0.0072, y: -0.074, comprimento: 0.064, raio: 0.0073 },
  { nome: "Pinky", z: -0.0208, y: -0.07, comprimento: 0.05, raio: 0.0064 },
];

/** Fração do comprimento do dedo em cada falange. */
const FALANGES = [0.45, 0.33, 0.22];

const PE = [
  { z: -0.05, w: 0.015, h: 0.034 },
  { z: -0.036, w: 0.023, h: 0.058 },
  { z: -0.008, w: 0.026, h: 0.07 },
  { z: 0.028, w: 0.027, h: 0.06 },
  { z: 0.068, w: 0.031, h: 0.041 },
  { z: 0.104, w: 0.034, h: 0.025 },
];

/** Dedos do pé, do dedão para fora: x, meia largura, comprimento, altura. */
const DEDOS_PE = [
  { x: -0.0235, w: 0.0098, comprimento: 0.04, h: 0.021 },
  { x: -0.006, w: 0.0072, comprimento: 0.037, h: 0.018 },
  { x: 0.0075, w: 0.0066, comprimento: 0.032, h: 0.017 },
  { x: 0.0195, w: 0.0062, comprimento: 0.026, h: 0.016 },
  { x: 0.0295, w: 0.0056, comprimento: 0.019, h: 0.015 },
];

/** Seções do corpo, para quem monta peças por cima do manequim (armaduras, roupas rígidas). */
export const SECOES_CORPO = {
  TORAX,
  ABDOMEN_ALTO,
  ABDOMEN_BAIXO,
  PESCOCO,
  QUADRIL,
  COXA,
  CANELA,
  BRACO,
  ANTEBRACO,
  PALMA,
  PE,
};

const JUNTAS_FEMININAS = { ombro: 0.026, cotovelo: 0.025, punho: 0.015, joelho: 0.039, tornozelo: 0.025 };

/** Forma padrão do construtor: o manequim feminino. Outro corpo passa a própria forma. */
export const FORMA_FEMININA = {
  nome: "manequim-lowpoly",
  corPele: COR_PELE,
  corJunta: COR_JUNTA,
  secoes: { ...SECOES_CORPO, DEDOS, DEDOS_PE },
  juntas: JUNTAS_FEMININAS,
  peito: "seios",
  perfilGluteo: null,
  cabelo: "coque",
  perfilCabeca: null,
  aneisNariz: null,
  orelha: { x: 0.084, escala: 1 },
  coresRosto: {},
  tracoRosto: null,
};

export function espelhar(secoes, lado) {
  return secoes.map((s) => ({
    ...s,
    cx: (s.cx ?? 0) * lado,
    inclX: (s.inclX ?? 0) * lado,
  }));
}

/** Anel no plano XY com a sola reta no chão. */
export function anelPe({ z, w, h, x = 0 }, base = 0) {
  return [
    [-0.85, 0],
    [0.85, 0],
    [1, 0.35],
    [0.62, 0.84],
    [0, 1],
    [-0.62, 0.84],
    [-1, 0.35],
  ].map(([a, b]) => new THREE.Vector3(x + a * w, base + b * h, z));
}

/**
 * @param {{
 *   detalhesPele?: boolean, coresRosto?: Record<string, string>, tracoRosto?: Record<string, number>,
 *   expressao?: string, escalaSeio?: number, escalaGluteo?: number,
 *   forma?: typeof FORMA_FEMININA,
 * }} [opcoes]
 *   detalhesPele: umbigo e mamilos (desligar para corpos sintéticos)
 *   coresRosto: troca cores da paleta do rosto (íris, sobrancelhas...)
 *   tracoRosto: ajusta sobrancelha e cílio
 *   expressao: expressão de repouso do rosto
 *   escalaSeio/escalaGluteo: volume do peito e dos glúteos (1 = o corpo padrão)
 *   forma: seções, juntas, cabeça e cabelo; sem ela vale o corpo feminino
 * @returns {{
 *   grupo: THREE.Group,
 *   articulacoes: Record<string, THREE.Group>, nomes iguais aos ossos do Mixamo, pais antes dos filhos
 *   modelo: Record<string, THREE.Group>, nó interno das articulações do tronco, pernas e cabeça,
 *     em coordenadas do modelo (as mesmas das tabelas de seção)
 *   materialPele: THREE.MeshStandardMaterial, materialCabelo: THREE.MeshStandardMaterial,
 *   disposaveis: { dispose: () => void }[],
 *   trocarCabelo: (id: string) => void,
 *   definirSuave: (suave: boolean) => void, pele lisa (padrão) ou facetada
 *   seios: { lados: THREE.Bone[][], malhas: THREE.SkinnedMesh[] }, para a física dos seios
 *   gluteos: { lados: { primario: THREE.Bone, centroLocal: THREE.Vector3, tamanho: number }[] }, para a física dos glúteos
 * }}
 */
export function criarManequimLowPoly({
  detalhesPele = true,
  coresRosto = {},
  tracoRosto = {},
  expressao,
  escalaSeio = 1,
  escalaGluteo = 1,
  forma = FORMA_FEMININA,
} = {}) {
  const sorteio = criarSorteio(7);
  const grupo = new THREE.Group();
  grupo.name = forma.nome;
  const {
    TORAX, ABDOMEN_ALTO, ABDOMEN_BAIXO, PESCOCO, QUADRIL, COXA, CANELA, BRACO, ANTEBRACO, PALMA, PE, DEDOS, DEDOS_PE,
  } = forma.secoes;
  const corPele = forma.corPele;
  const corJunta = forma.corJunta;
  /** @type {Record<string, THREE.Group>} */
  const articulacoes = {};
  /** @type {Record<string, THREE.Group>} */
  const modelo = {};
  const disposaveis = [];

  const matPele = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0,
    flatShading: true,
  });
  const matCabelo = criarMaterialCabelo();
  disposaveis.push(matPele, matCabelo);
  /** Cabelo atual nas duas versões; a lisa é criada quando pedida. */
  const geosCabelo = { facetada: null, lisa: null };
  /** @type {THREE.Mesh | null} */
  let cabelo = null;
  let peleSuave = true;

  /** Peças de pele com a geometria facetada original e a lisa (criada na primeira vez). */
  const pecasPele = [];
  /** Malhas com pesos de pele, ligadas ao esqueleto no fim, quando todas as matrizes de mundo existem. */
  const pendentesLigacao = [];
  const adicionarMalha = (pai, geo, material = matPele, esqueleto = null) => {
    const malha = esqueleto ? new THREE.SkinnedMesh(geo, material) : new THREE.Mesh(geo, material);
    if (esqueleto) pendentesLigacao.push({ malha, esqueleto });
    malha.castShadow = true;
    malha.receiveShadow = true;
    pai.add(malha);
    disposaveis.push(geo);
    if (material === matPele) pecasPele.push({ malha, facetada: geo, lisa: null });
    return malha;
  };
  const definirSuave = (suave) => {
    for (const peca of pecasPele) {
      if (suave && !peca.lisa) {
        peca.lisa = suavizarGeometria(peca.facetada);
        disposaveis.push(peca.lisa);
      }
      peca.malha.geometry = suave ? peca.lisa : peca.facetada;
    }
    matPele.flatShading = !suave;
    matPele.needsUpdate = true;
    peleSuave = suave;
    aplicarCabelo();
  };
  const aplicarCabelo = () => {
    if (!cabelo) return;
    if (peleSuave && !geosCabelo.lisa) geosCabelo.lisa = suavizarGeometria(geosCabelo.facetada, ANGULO_DOBRA_CABELO);
    cabelo.geometry = peleSuave ? geosCabelo.lisa : geosCabelo.facetada;
    matCabelo.flatShading = !peleSuave;
    matCabelo.needsUpdate = true;
  };
  const adicionarPeca = (pai, aneis, cor = corPele, variacao = 0.035) =>
    adicionarMalha(pai, malhaDeAneis(aneis, { cor, sorteio, variacao }));
  const adicionarSegmento = (pai, secoes, lados = 12) =>
    adicionarPeca(pai, secoes.map((s) => anelY(s, lados)));
  const adicionarJunta = (pai, raio, posicao, forma) => {
    const malha = adicionarPeca(pai, aneisEsfera(raio, forma), corJunta);
    malha.position.set(...posicao);
    malha.userData.junta = true;
  };
  const criarArticulacao = (nome, pai, x, y, z) => {
    const no = new THREE.Group();
    no.name = nome;
    no.position.set(x, y, z);
    pai.add(no);
    articulacoes[nome] = no;
    return no;
  };

  /*
   * Seções do tronco, pernas e cabeça estão em coordenadas do modelo.
   * O nó interno desfaz o deslocamento para o pivô ficar na articulação.
   */
  const criarArticulacaoModelo = (nome, pai, origemPai, pivo) => {
    const no = criarArticulacao(
      nome,
      pai,
      pivo[0] - origemPai[0],
      pivo[1] - origemPai[1],
      pivo[2] - origemPai[2],
    );
    const interno = new THREE.Group();
    interno.position.set(-pivo[0], -pivo[1], -pivo[2]);
    no.add(interno);
    modelo[nome] = interno;
    return { no, interno };
  };

  /** Ponta sem malha: o Mixamo usa para saber para onde o osso aponta. */
  const criarPonta = (nome, pai, x, y, z) => criarArticulacao(nome, pai, x, y, z);

  const falange = (no, comprimento, raioBase, raioPonta) =>
    adicionarSegmento(
      no,
      [
        { y: 0.003, rx: raioBase, zf: raioBase },
        { y: -comprimento * 0.55, rx: raioBase * 0.96, zf: raioBase * 0.94 },
        { y: -comprimento, rx: raioPonta, zf: raioPonta },
      ],
      6,
    );

  /** Cria as três falanges e a ponta, cada uma com sua articulação. */
  const criarDedo = (prefixo, pai, posicao, giroX, comprimentos, raio, lado) => {
    let no = criarArticulacao(`${prefixo}1`, pai, ...posicao);
    no.rotation.x = giroX;
    comprimentos.forEach((comprimento, i) => {
      const ultima = i === comprimentos.length - 1;
      const raioBase = raio * (1 - i * 0.1);
      falange(no, comprimento, raioBase, ultima ? raioBase * 0.45 : raioBase * 0.92);
      const proximo = `${prefixo}${i + 2}`;
      no = ultima
        ? criarPonta(proximo, no, 0, -comprimento, 0)
        : criarArticulacao(proximo, no, 0, -comprimento, 0);
      if (!ultima) no.rotation.z = -lado * (i === 0 ? 0.12 : 0.1);
    });
  };

  const zero = [0, 0, 0];
  const pivoQuadril = [0, 0.93, 0];
  const pivoColuna = [0, 0.97, 0];
  const pivoColuna1 = [0, 1.085, 0];
  const pivoColuna2 = [0, 1.17, 0];
  const pivoPescoco = [0, 1.365, -0.012];
  const pivoCabeca = [0, 1.41, -0.012];

  const quadril = criarArticulacaoModelo("Hips", grupo, zero, pivoQuadril);
  adicionarSegmento(quadril.interno, QUADRIL, 16);

  const coluna = criarArticulacaoModelo("Spine", quadril.no, pivoQuadril, pivoColuna);
  const geoAbdomen = adicionarSegmento(coluna.interno, ABDOMEN_BAIXO, 16).geometry;
  const umbigo = detalhesPele && pousarNaSuperficie(geoAbdomen, 0, 1.035, new THREE.Vector3(0, 0, -1));
  if (umbigo) {
    for (const geo of criarGeometriasUmbigo(umbigo.ponto, umbigo.normal, corPele, sorteio)) {
      adicionarMalha(coluna.interno, geo);
    }
  }

  const coluna1 = criarArticulacaoModelo("Spine1", coluna.no, pivoColuna, pivoColuna1);
  adicionarSegmento(coluna1.interno, ABDOMEN_ALTO, 16);

  const coluna2 = criarArticulacaoModelo("Spine2", coluna1.no, pivoColuna1, pivoColuna2);
  const geoTorax = adicionarSegmento(coluna2.interno, TORAX, 16).geometry;
  /** Esquerdo primeiro (lado 1, como o "Left" do Mixamo); cada um com âncora no tórax e osso de mola na base. */
  const seios = { lados: [], malhas: [] };
  if (forma.peito === "peitoral") {
    if (detalhesPele) {
      for (const lado of [1, -1]) {
        const toque = pousarNaSuperficie(geoTorax, lado * 0.058, 1.248, new THREE.Vector3(0, 0, -1));
        if (toque) adicionarMalha(coluna2.interno, criarGeometriaMamiloHomem(toque.ponto, toque.normal, sorteio));
      }
    }
  } else {
    for (const lado of [1, -1]) {
      const seio = criarGeometriaSeio(lado, corPele, sorteio, escalaSeio);
      const ancora = new THREE.Bone();
      const osso = new THREE.Bone();
      osso.name = lado > 0 ? "SeioEsquerdo" : "SeioDireito";
      ancora.position.copy(seio.base);
      osso.position.copy(seio.base);
      coluna2.interno.add(ancora, osso);
      const esqueleto = new THREE.Skeleton([ancora, osso]);
      const geos = detalhesPele ? [seio.geo, criarGeometriaMamilo(seio.apice, seio.direcao, sorteio)] : [seio.geo];
      for (const geo of geos) {
        seios.malhas.push(adicionarMalha(coluna2.interno, pesarSeio(geo, seio), matPele, esqueleto));
      }
      seios.lados.push([osso]);
    }
  }
  /** Preenchido nas pernas, esquerda primeiro; ossos na origem do nó interno, então o centro já é local. */
  const gluteos = { lados: [] };

  const pescoco = criarArticulacaoModelo("Neck", coluna2.no, pivoColuna2, pivoPescoco);
  adicionarSegmento(pescoco.interno, PESCOCO, 10);

  const cabeca = criarArticulacaoModelo("Head", pescoco.no, pivoPescoco, pivoCabeca);
  criarPonta("HeadTop_End", cabeca.no, 0, 0.25, -0.008);
  const geoCabeca = criarGeometriaCabeca(corPele, sorteio, forma.perfilCabeca ?? undefined);
  adicionarMalha(cabeca.interno, geoCabeca);
  adicionarMalha(cabeca.interno, criarGeometriaNariz(corPele, sorteio, forma.aneisNariz ?? undefined));
  for (const lado of [-1, 1]) {
    adicionarMalha(cabeca.interno, criarGeometriaOrelha(lado, corPele, sorteio, forma.orelha));
  }
  const rosto = criarRostoExpressivo(geoCabeca, {
    cores: { ...forma.coresRosto, ...coresRosto },
    traco: { ...forma.tracoRosto, ...tracoRosto },
    ...(expressao ? { emocaoInicial: expressao } : {}),
  });
  cabeca.interno.add(rosto.grupo);
  disposaveis.push(...rosto.disposaveis);
  const liberarCabelo = () => {
    geosCabelo.facetada?.dispose();
    geosCabelo.lisa?.dispose();
    geosCabelo.lisa = null;
  };
  geosCabelo.facetada = criarGeometriaCabelo(forma.cabelo);
  cabelo = new THREE.Mesh(geosCabelo.facetada, matCabelo);
  cabelo.castShadow = true;
  cabelo.receiveShadow = true;
  cabeca.interno.add(cabelo);
  disposaveis.push({ dispose: liberarCabelo });
  const trocarCabelo = (id) => {
    liberarCabelo();
    geosCabelo.facetada = criarGeometriaCabelo(id);
    aplicarCabelo();
  };

  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";

    const clavicula = criarArticulacao(
      `${l}Shoulder`,
      coluna2.no,
      0.03 * lado,
      1.33 - pivoColuna2[1],
      -0.008,
    );

    const ombro = criarArticulacao(`${l}Arm`, clavicula, 0.104 * lado, -0.002, 0.002);
    ombro.rotation.z = 0.34 * lado;
    adicionarSegmento(ombro, espelhar(BRACO, lado), 10);
    adicionarJunta(ombro, forma.juntas.ombro, [-0.012 * lado, 0, 0]);

    const cotovelo = criarArticulacao(`${l}ForeArm`, ombro, 0, -0.208, 0);
    cotovelo.rotation.set(-0.06, 0, 0.13 * lado);
    adicionarJunta(cotovelo, forma.juntas.cotovelo, [0, 0, 0]);
    adicionarSegmento(cotovelo, espelhar(ANTEBRACO, lado), 10);

    const punho = criarArticulacao(`${l}Hand`, cotovelo, 0, -0.205, 0);
    punho.rotation.z = 0.04 * lado;
    adicionarJunta(punho, forma.juntas.punho, [0, 0, 0]);
    adicionarSegmento(punho, PALMA, 10);
    criarDedo(
      `${l}HandThumb`,
      punho,
      [-0.002 * lado, -0.022, 0.017],
      -0.72,
      [0.03, 0.02, 0.016],
      0.0088,
      lado,
    );
    for (const { nome, z, y, comprimento, raio } of DEDOS) {
      criarDedo(
        `${l}Hand${nome}`,
        punho,
        [0, y, z],
        -z * 6.5,
        FALANGES.map((f) => comprimento * f),
        raio,
        lado,
      );
    }

    const pivoCoxa = [0.09 * lado, 0.87, 0];
    const pivoJoelho = [0.0655 * lado, 0.477, -0.02];
    const pivoTornozelo = [0.06 * lado, 0.088, -0.045];

    const coxa = criarArticulacaoModelo(`${l}UpLeg`, quadril.no, pivoQuadril, pivoCoxa);
    adicionarSegmento(coxa.interno, espelhar(COXA, lado), 14);
    /** Glúteo preso à coxa por uma âncora; a metade de trás vai para o osso de mola. */
    const geoGluteo = criarGeometriaGluteo(lado, corPele, sorteio, escalaGluteo, forma.perfilGluteo ?? undefined);
    const centroGluteo = pesarGeometriaNaRegiao(geoGluteo, {
      centro: new THREE.Vector3((0.064 + (escalaGluteo - 1) * 0.01) * lado, 0.885, -0.06 - (escalaGluteo - 1) * 0.012),
      raios: new THREE.Vector3(0.1 * escalaGluteo, 0.1, 0.07 * escalaGluteo),
      normal: new THREE.Vector3(0, 0, -1),
      forca: 1,
    });
    const ancoraGluteo = new THREE.Bone();
    const ossoGluteo = new THREE.Bone();
    ossoGluteo.name = lado > 0 ? "GluteoEsquerdo" : "GluteoDireito";
    coxa.interno.add(ancoraGluteo, ossoGluteo);
    adicionarMalha(coxa.interno, geoGluteo, matPele, new THREE.Skeleton([ancoraGluteo, ossoGluteo]));
    gluteos.lados.push({ primario: ossoGluteo, centroLocal: centroGluteo, tamanho: 0.1 * escalaGluteo });

    const joelho = criarArticulacaoModelo(`${l}Leg`, coxa.no, pivoCoxa, pivoJoelho);
    adicionarJunta(joelho.no, forma.juntas.joelho, [0, 0, 0], { ey: 0.95 });
    adicionarSegmento(joelho.interno, espelhar(CANELA, lado), 12);

    const tornozelo = criarArticulacaoModelo(`${l}Foot`, joelho.no, pivoJoelho, pivoTornozelo);
    tornozelo.no.rotation.y = 0.1 * lado;
    adicionarJunta(tornozelo.no, forma.juntas.tornozelo, [0, 0, 0]);
    const chao = -pivoTornozelo[1];
    adicionarPeca(tornozelo.no, PE.map((s) => anelPe(s, chao)));

    const inicioDedos = 0.099;
    const pivoDedos = [0, chao + 0.012, inicioDedos];
    const dedosPe = criarArticulacaoModelo(`${l}ToeBase`, tornozelo.no, zero, pivoDedos);
    criarPonta(`${l}Toe_End`, dedosPe.no, 0, 0, 0.042);
    for (const { x, w, comprimento, h } of DEDOS_PE) {
      adicionarPeca(
        dedosPe.interno,
        [
          { z: inicioDedos, w, h: h * 1.05 },
          { z: inicioDedos + comprimento * 0.6, w, h },
          { z: inicioDedos + comprimento, w: w * 0.7, h: h * 0.6 },
        ].map((s) => anelPe({ ...s, x: x * lado }, chao)),
      );
    }
  }

  grupo.updateMatrixWorld(true);
  for (const { malha, esqueleto } of pendentesLigacao) malha.bind(esqueleto);
  definirSuave(true);
  return {
    grupo,
    articulacoes,
    modelo,
    materialPele: matPele,
    materialCabelo: matCabelo,
    disposaveis,
    trocarCabelo,
    definirSuave,
    rosto,
    seios,
    gluteos,
    cabeloPadrao: forma.cabelo,
  };
}
