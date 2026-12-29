import * as THREE from "three";
import { aneisEsfera, anelY, criarSorteio } from "./geometria.js";
import {
  aneisCasca,
  criarMaterialCircuito,
  criarMontador,
  inflar,
  malhaDeLinhas,
  pontoDoTronco,
  secaoEm,
  vestirTraje,
} from "./armadura-comum.js";
import { criarFonesComMicrofone, pontoNoPenteado } from "./acessorios-cabeca.js";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarBracoArmas } from "./braco-armas.js";
import { criarCalota, criarFranja } from "./cabelo.js";
import { criarCabeloFisico, raioPorTrechos, tuboDeCabelo } from "./cabelo-mechas.js";
import { SECOES_CORPO, anelPe, criarManequimLowPoly, espelhar } from "./malha-manequim.js";

/** Paleta: armadura laranja brilhante e branca sobre traje azul-marinho, luzes ciano e rosa. */
const CORES = {
  laranja: 0xf07a1e,
  branco: 0xf4f5f8,
  marinho: 0x1c2236,
  juntas: 0x3a3f4a,
  ciano: 0x3fe0e8,
  rosa: 0xff4fa8,
  cabelo: 0x2ec4c4,
  pele: 0xffece2,
};

/** Olhos azuis claros e sobrancelhas verde-água no rosto expressivo. */
const CORES_ROSTO = {
  irisEscura: "#0b3a6a",
  irisMedia: "#1f86d0",
  irisClara: "#8fe0ff",
  contornoIris: "#0a2040",
  sobrancelha: "#1f8f95",
};

/** Volume da calota do penteado (a tiara e o prendedor passam por cima dela). */
const VOLUME_CALOTA = 1.06;

/**
 * Painéis brancos do traje azul-marinho: laterais da cintura e do quadril e a metade de fora
 * das coxas. O azul forma o "V" da frente, o bumbum (que invade o quadril por trás) e o
 * interior das coxas.
 * @type {import("./armadura-comum.js").CampoPainel}
 */
const CAMPO_PAINEL_FOGUETE = Object.freeze({
  chave: "foguete",
  glsl: /* glsl */ `
float campoPainel( vec3 p ) {
  float ax = abs( p.x );
  float centroCoxa = mix( 0.066, 0.092, clamp( ( p.y - 0.505 ) / 0.387, 0.0, 1.0 ) );
  float limite = centroCoxa - 0.004;
  limite = mix( limite, 0.078, smoothstep( 0.86, 0.95, p.y ) );
  limite = mix( limite, 0.066, smoothstep( 0.95, 1.08, p.y ) );
  limite = mix( limite, 0.08, smoothstep( 1.08, 1.22, p.y ) );
  float bumbum = smoothstep( -0.01, -0.05, p.z ) * smoothstep( 0.74, 0.84, p.y ) * ( 1.0 - smoothstep( 0.95, 1.02, p.y ) );
  limite += 0.07 * bumbum;
  float faixa = min( p.y - 0.47, 1.22 - p.y );
  return min( faixa, ax - limite );
}
`,
});

/**
 * Rabo de cavalo alto: sobe do prendedor como um chafariz, arqueia para trás e cai em "S" até o
 * meio das costas. As duas mechas de apoio dividem a ponta em três.
 */
const RABO = {
  principal: [
    [0, 1.64, -0.122],
    [0, 1.676, -0.168],
    [0.01, 1.668, -0.238],
    [0.03, 1.6, -0.3],
    [0.05, 1.48, -0.322],
    [0.062, 1.35, -0.29],
    [0.046, 1.22, -0.236],
    [0.082, 1.1, -0.21],
  ],
  apoios: [
    [
      [0, 1.64, -0.122],
      [0.004, 1.674, -0.17],
      [0.018, 1.664, -0.24],
      [0.05, 1.59, -0.298],
      [0.1, 1.47, -0.3],
      [0.135, 1.35, -0.258],
      [0.16, 1.24, -0.215],
    ],
    [
      [0, 1.64, -0.122],
      [-0.004, 1.674, -0.17],
      [0.004, 1.664, -0.24],
      [0.008, 1.59, -0.302],
      [-0.012, 1.48, -0.312],
      [-0.034, 1.38, -0.272],
      [-0.038, 1.29, -0.228],
    ],
  ],
};

/** Raio do rabo ao longo do caminho: preso no prendedor, cheio no arco, afinando até a ponta. */
const raioRabo = raioPorTrechos([
  [0, 0.026],
  [0.1, 0.042],
  [0.3, 0.062],
  [0.55, 0.058],
  [0.8, 0.04],
  [1, 0.005],
]);
const raioApoio = (t) => raioRabo(t) * 0.62;

/** O arco do chafariz fica firme; só a queda balança. */
const FISICA_RABO = {
  gravidade: new THREE.Vector3(0, -5, 0),
  amortecimento: 0.9,
  rigidezRaiz: 0.6,
  rigidezPonta: 0.06,
  rigidezHorizontal: 0.5,
};

/** Mecha comprida da frente (x positivo = lado esquerdo): emoldura o rosto e desce até o peito. */
const MECHA_FRENTE = [
  [0.07, 1.63, 0.05],
  [0.1, 1.55, 0.066],
  [0.118, 1.46, 0.064],
  [0.124, 1.38, 0.056],
  [0.118, 1.3, 0.05],
];

const raioMechaFrente = raioPorTrechos([
  [0, 0.012],
  [0.25, 0.019],
  [0.6, 0.017],
  [1, 0.003],
]);

const FISICA_MECHA_FRENTE = {
  gravidade: new THREE.Vector3(0, -4.5, 0),
  amortecimento: 0.9,
  rigidezRaiz: 0.45,
  rigidezPonta: 0.08,
  rigidezHorizontal: 0.6,
};

/** Casca branca do braço (espaço da articulação do ombro). */
const CASCA_BRACO = [
  [-0.05, 0.006],
  [-0.1, 0.007],
  [-0.16, 0.006],
  [-0.178, 0.004],
];

/** Manopla larga em sino do antebraço (espaço da articulação). */
const MANOPLA = [
  { y: -0.02, rx: 0.034, zf: 0.036 },
  { y: -0.06, rx: 0.044, zf: 0.046 },
  { y: -0.14, rx: 0.05, zf: 0.052 },
  { y: -0.178, rx: 0.048, zf: 0.05 },
  { y: -0.192, rx: 0.041, zf: 0.043 },
];

/** Cano da bota sobre a canela: começa logo abaixo do joelho e abre bastante até o tornozelo. */
const CANO_BOTA = [
  [0.43, 0.02],
  [0.4, 0.027],
  [0.33, 0.033],
  [0.25, 0.04],
  [0.17, 0.047],
  [0.12, 0.05],
  [0.094, 0.047],
];

/** Bota no espaço do tornozelo, com a sola no chão: mais alta e larga que a das outras. */
const BOTA = [
  { z: -0.084, w: 0.04, h: 0.09 },
  { z: -0.07, w: 0.052, h: 0.124 },
  { z: -0.025, w: 0.058, h: 0.13 },
  { z: 0.015, w: 0.059, h: 0.108 },
  { z: 0.055, w: 0.06, h: 0.084 },
  { z: 0.088, w: 0.06, h: 0.066 },
  { z: 0.1, w: 0.06, h: 0.062 },
];

const BICO_BOTA = [
  { z: 0.096, w: 0.06, h: 0.062 },
  { z: 0.13, w: 0.057, h: 0.054 },
  { z: 0.158, w: 0.048, h: 0.04 },
  { z: 0.174, w: 0.032, h: 0.026 },
];

/** Sola laranja por baixo da bota, um pouco mais larga. */
const sola = (trecho) => trecho.map((s) => ({ z: s.z, w: s.w + 0.006, h: 0.03 }));

/** Bocal do propulsor no calcanhar: recuo atrás da bota e inclinação (o jato sai para baixo e para trás). */
const BOCAL = { z: -0.098, altura: 0.05, inclinacao: 0.42 };
/**
 * Bocal do dash no meio das costas, abaixo do rabo de cavalo: altura no tronco, folga e giro
 * (o -Y local aponta para trás e um pouco para baixo).
 */
const BOCAL_COSTAS = { y: 1.115, folga: 0.008, inclinacao: 1.27 };

function criarMateriais() {
  const padrao = (cor, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.3, metalness: 0.08, ...extra });
  const luz = (cor, intensidade = 2.2, extra = {}) =>
    padrao(0x0a1a20, { emissive: cor, emissiveIntensity: intensidade, roughness: 0.35, metalness: 0, ...extra });
  return {
    traje: criarMaterialCircuito({
      cor: CORES.marinho,
      corLinha: CORES.laranja,
      corPainel: CORES.branco,
      paineis: true,
      trilhas: false,
      campoPainel: CAMPO_PAINEL_FOGUETE,
      larguraBorda: 0.0055,
      intensidade: 0.9,
      roughness: 0.4,
      metalness: 0.05,
    }),
    laranja: new THREE.MeshPhysicalMaterial({
      color: CORES.laranja,
      roughness: 0.3,
      metalness: 0.05,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
    }),
    placaLaranja: new THREE.MeshPhysicalMaterial({
      color: CORES.laranja,
      roughness: 0.3,
      metalness: 0.05,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    }),
    branco: new THREE.MeshPhysicalMaterial({
      color: CORES.branco,
      roughness: 0.26,
      metalness: 0.04,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
    }),
    marinho: padrao(CORES.marinho, { roughness: 0.42 }),
    juntas: padrao(CORES.juntas, { roughness: 0.38, metalness: 0.4 }),
    bocal: padrao(CORES.juntas, { roughness: 0.38, metalness: 0.4, side: THREE.DoubleSide }),
    luva: padrao(CORES.branco, { roughness: 0.42 }),
    ciano: luz(CORES.ciano),
    fundoBocal: luz(CORES.ciano, 2.2, { side: THREE.DoubleSide }),
    rosa: luz(CORES.rosa, 2),
  };
}

/**
 * Placa fina sobre o tronco entre `yCima` e `yBaixo`, com meia largura `largura(t)` (t de 0 em
 * cima a 1 embaixo). Segue o contorno das seções, afastada `folga`.
 */
function placaNoTronco(secoes, yCima, yBaixo, largura, folga, { linhas = 8, colunas = 11, lado = 1 } = {}) {
  const grade = [];
  for (let i = 0; i < linhas; i += 1) {
    const t = i / (linhas - 1);
    const y = THREE.MathUtils.lerp(yCima, yBaixo, t);
    const meia = Math.max(largura(t), 0.0005);
    const linha = [];
    for (let k = 0; k < colunas; k += 1) {
      const x = THREE.MathUtils.lerp(-meia, meia, k / (colunas - 1)) * lado;
      linha.push(pontoDoTronco(secoes, x, y, folga, lado));
    }
    grade.push(linha);
  }
  return malhaDeLinhas(grade);
}

/**
 * Androide Foguete: traje azul-marinho com painéis brancos, armadura laranja brilhante no busto,
 * ombros e botas, manoplas em sino com luzes rosa e ciano, rabo de cavalo verde-água com física,
 * fones com microfone, um bocal de propulsor em cada calcanhar (`propulsores.botas`, do pulo) e
 * um nas costas (`propulsores.costas`, do dash), com o jato saindo pelo -Y local de cada âncora.
 * A mão direita vira arma (`braco`), como nas outras androides.
 * @returns {ReturnType<typeof criarManequimLowPoly> & {
 *   braco: ReturnType<typeof criarBracoArmas>,
 *   cabelo: ReturnType<typeof criarCabeloFisico>,
 *   propulsores: { botas: THREE.Object3D[], costas: THREE.Object3D[] },
 * }}
 */
export function criarAndroideFoguete() {
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.3, asaCilio: 0.6, arcoSobrancelha: 0.006 },
    expressao: "moleca",
    escalaSeio: 1.32,
  });
  const { articulacoes, modelo, disposaveis } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(73);
  const montador = criarMontador(disposaveis, sorteio);
  const { adicionar, deAneis, adicionarPrimitiva, faixa } = montador;

  vestirTraje(base, mat);
  for (const malha of base.seios.malhas) malha.material = mat.laranja;
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.16, tinta: 0.4, brilho: 0.5, corBrilho: [0.85, 1, 1] });
  tingirPele(base, CORES.pele);

  const { TORAX, ABDOMEN_ALTO, PESCOCO, BRACO, CANELA } = SECOES_CORPO;
  const cabeca = modelo.Head;

  /* ---------- fones, tiara e microfone ---------- */
  criarFonesComMicrofone(montador, cabeca, {
    concha: mat.branco,
    miolo: mat.juntas,
    luz: mat.ciano,
    centro: mat.ciano,
    tiara: mat.branco,
    haste: mat.juntas,
    ponta: mat.ciano,
  }, { ladoMicrofone: -1, tiara: { volume: VOLUME_CALOTA } });

  /* ---------- cabelo: rabo de cavalo, prendedor e mechas da frente ---------- */
  const caminho = (controles, lado = 1, passos = 28) =>
    new THREE.CatmullRomCurve3(controles.map(([x, y, z]) => new THREE.Vector3(x * lado, y, z))).getPoints(passos);
  const mechaRabo = (pontos, raio, lados) => ({
    pontos,
    geo: tuboDeCabelo(pontos, raio, { sorteio, lados, achatar: 0.8, listras: 10 }),
    soltaDesde: 8,
    nos: 7,
    fisica: FISICA_RABO,
    folgaColisao: 0.04,
  });
  const mechas = [
    mechaRabo(caminho(RABO.principal), raioRabo, 16),
    ...RABO.apoios.map((controles) => mechaRabo(caminho(controles, 1, 24), raioApoio, 12)),
    ...[1, -1].map((lado) => {
      const pontos = caminho(MECHA_FRENTE, lado, 14);
      return {
        pontos,
        geo: tuboDeCabelo(pontos, raioMechaFrente, { sorteio, lados: 8, achatar: 0.45, listras: 4 }),
        soltaDesde: 4,
        nos: 4,
        fisica: FISICA_MECHA_FRENTE,
        folgaColisao: 0.01,
      };
    }),
  ];

  const direcaoPrendedor = new THREE.Vector3(0, 0.72, -0.69).normalize();
  const prendedor = pontoNoPenteado(direcaoPrendedor, 0.004, VOLUME_CALOTA);
  const laco = adicionarPrimitiva(cabeca, new THREE.TorusGeometry(0.03, 0.012, 10, 24), mat.laranja, prendedor.toArray());
  laco.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direcaoPrendedor);
  adicionarPrimitiva(
    cabeca,
    new THREE.SphereGeometry(0.024, 16, 12),
    mat.laranja,
    prendedor.clone().addScaledVector(direcaoPrendedor, 0.012).add(new THREE.Vector3(0, 0.004, -0.012)).toArray(),
  );

  /* ---------- pescoço e busto ---------- */
  adicionar(modelo.Neck, deAneis(aneisCasca(PESCOCO, [[1.404, 0.003], [1.37, 0.004]], 12)), mat.marinho);
  faixa(modelo.Neck, PESCOCO, 1.384, 1.372, 0.007, mat.laranja, 12);

  const peito = modelo.Spine2;
  adicionar(
    peito,
    deAneis(aneisCasca(TORAX, [[1.372, 0.004], [1.36, 0.008], [1.33, 0.01], [1.27, 0.01], [1.215, 0.009], [1.2, 0.006]], 18)),
    mat.laranja,
  );
  faixa(peito, TORAX, 1.366, 1.358, 0.012, mat.marinho, 18);
  const joia = pontoDoTronco(TORAX, 0, 1.344, 0.016);
  adicionarPrimitiva(peito, new THREE.CylinderGeometry(0.016, 0.018, 0.008, 6), mat.juntas, joia.toArray(), [Math.PI / 2 - 0.35, 0, 0]);
  adicionarPrimitiva(peito, new THREE.OctahedronGeometry(0.012, 1), mat.ciano, joia.clone().add(new THREE.Vector3(0, 0, 0.005)).toArray(), [0, 0, 0], [1, 1, 0.55]);

  /* Placa em seta por baixo do busto, apontando para o umbigo. */
  adicionar(
    modelo.Spine1,
    placaNoTronco(ABDOMEN_ALTO, 1.19, 1.105, (t) => 0.078 * (1 - t) ** 1.15, 0.006),
    mat.placaLaranja,
  );

  /* Costas: placa hexagonal branca com moldura escura. */
  const costas = pontoDoTronco(TORAX, 0, 1.29, 0.014, -1);
  const giroCostas = [Math.PI / 2 + 0.12, 0, 0];
  adicionarPrimitiva(peito, new THREE.CylinderGeometry(0.05, 0.05, 0.006, 6), mat.juntas, costas.toArray(), giroCostas);
  adicionarPrimitiva(peito, new THREE.CylinderGeometry(0.043, 0.043, 0.008, 6), mat.branco, costas.clone().add(new THREE.Vector3(0, 0, -0.002)).toArray(), giroCostas);

  /* Bocal do dash: caixa laranja colada nas costas, sino escuro com fundo ciano e aro; a âncora
     fica na boca. */
  const dorso = new THREE.Group();
  dorso.position.copy(pontoDoTronco(ABDOMEN_ALTO, 0, BOCAL_COSTAS.y, BOCAL_COSTAS.folga, -1));
  dorso.rotation.x = BOCAL_COSTAS.inclinacao;
  modelo.Spine1.add(dorso);
  adicionarPrimitiva(dorso, new THREE.BoxGeometry(0.078, 0.03, 0.062), mat.laranja, [0, 0.004, 0]);
  adicionarPrimitiva(dorso, new THREE.BoxGeometry(0.086, 0.012, 0.018), mat.juntas, [0, -0.004, 0.028]);
  adicionarPrimitiva(dorso, new THREE.CylinderGeometry(0.024, 0.027, 0.012, 18), mat.bocal, [0, -0.014, 0]);
  adicionarPrimitiva(dorso, new THREE.CylinderGeometry(0.019, 0.027, 0.03, 18, 1, true), mat.bocal, [0, -0.033, 0]);
  adicionarPrimitiva(dorso, new THREE.CylinderGeometry(0.016, 0.023, 0.028, 18, 1, true), mat.bocal, [0, -0.033, 0]);
  adicionarPrimitiva(dorso, new THREE.TorusGeometry(0.027, 0.0035, 6, 22), mat.bocal, [0, -0.048, 0], [Math.PI / 2, 0, 0]);
  adicionarPrimitiva(dorso, new THREE.CircleGeometry(0.019, 18), mat.fundoBocal, [0, -0.021, 0], [Math.PI / 2, 0, 0]);
  adicionarPrimitiva(dorso, new THREE.CircleGeometry(0.016, 18), mat.fundoBocal, [0, -0.0204, 0], [-Math.PI / 2, 0, 0]);
  for (const lado of [1, -1]) {
    adicionarPrimitiva(dorso, new THREE.BoxGeometry(0.008, 0.012, 0.02), mat.ciano, [0.033 * lado, -0.012, -0.012]);
  }
  const ancoraCostas = new THREE.Object3D();
  ancoraCostas.name = "propulsor-costas";
  ancoraCostas.position.set(0, -0.048, 0);
  dorso.add(ancoraCostas);

  /* ---------- braços ---------- */
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const ombro = articulacoes[`${l}Arm`];
    adicionar(ombro, deAneis(aneisEsfera(0.062, { lados: 16, faixas: 9, ey: 0.9 })), mat.laranja, [0.01 * lado, 0, 0]);
    adicionarPrimitiva(ombro, new THREE.TorusGeometry(0.048, 0.008, 8, 24), mat.juntas, [0.008 * lado, -0.04, 0], [Math.PI / 2, 0, 0]);
    const braco = espelhar(BRACO, lado);
    adicionar(ombro, deAneis(CASCA_BRACO.map(([y, f]) => anelY(inflar(secaoEm(braco, y), f), 14, 2.4))), mat.branco);

    const antebraco = articulacoes[`${l}ForeArm`];
    adicionar(antebraco, deAneis(aneisEsfera(0.03, { lados: 12, faixas: 6 })), mat.juntas);
    const manopla = espelhar(MANOPLA, lado);
    adicionar(antebraco, deAneis(manopla.map((s) => anelY(s, 16, 2.6))), mat.branco);
    const aro = (trecho) => deAneis(trecho.map(([y, f]) => anelY(inflar(secaoEm(manopla, y), f), 16, 2.6)));
    adicionar(antebraco, aro([[-0.024, 0.004], [-0.046, 0.005]]), mat.laranja);
    adicionar(antebraco, aro([[-0.17, 0.005], [-0.19, 0.005]]), mat.laranja);
    adicionar(antebraco, deAneis([[-0.19, 0.036], [-0.212, 0.032]].map(([y, r]) => anelY({ y, rx: r, zf: r }, 14, 2.2))), mat.juntas);

    const sLado = secaoEm(manopla, -0.11);
    const xFora = (sLado.rx + 0.002) * lado;
    for (const y of [-0.085, -0.103, -0.121]) {
      adicionarPrimitiva(antebraco, new THREE.BoxGeometry(0.006, 0.011, 0.026), mat.rosa, [xFora, y, 0]);
    }
    adicionarPrimitiva(antebraco, new THREE.BoxGeometry(0.006, 0.02, 0.02), mat.ciano, [xFora, -0.148, 0]);
  }
  const braco = criarBracoArmas({
    antebraco: articulacoes.RightForeArm,
    mao: articulacoes.RightHand,
    materiais: { azul: mat.laranja, branco: mat.branco, juntas: mat.juntas, energia: mat.ciano },
  });
  disposaveis.push(...braco.disposaveis);

  /* ---------- pernas, botas e propulsores ---------- */
  base.grupo.updateMatrixWorld(true);
  const botas = [];
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const joelho = articulacoes[`${l}Leg`];
    adicionar(joelho, deAneis(aneisEsfera(0.046, { lados: 12, faixas: 6, ez: 0.62, ey: 1.2 })), mat.branco, [0, 0.004, 0.036]);

    const canela = espelhar(CANELA, lado);
    const pernaModelo = modelo[`${l}Leg`];
    adicionar(pernaModelo, deAneis(aneisCasca(canela, CANO_BOTA, 18, 2.8)), mat.branco);
    adicionar(pernaModelo, deAneis(aneisCasca(canela, [[0.436, 0.028], [0.408, 0.031]], 18, 2.8)), mat.laranja);
    adicionar(pernaModelo, deAneis(aneisCasca(canela, [[0.16, 0.05], [0.13, 0.053]], 18, 2.8)), mat.laranja);
    const sCostas = inflar(secaoEm(canela, 0.2), 0.047);
    adicionarPrimitiva(pernaModelo, new THREE.BoxGeometry(0.024, 0.014, 0.006), mat.ciano, [sCostas.cx, 0.2, sCostas.cz - sCostas.zb]);

    const pe = articulacoes[`${l}Foot`];
    const chao = -pe.getWorldPosition(new THREE.Vector3()).y;
    adicionar(pe, deAneis(BOTA.map((s) => anelPe(s, chao))), mat.branco);
    adicionar(pe, deAneis(sola(BOTA).map((s) => anelPe(s, chao))), mat.laranja);
    const dedos = modelo[`${l}ToeBase`];
    adicionar(dedos, deAneis(BICO_BOTA.map((s) => anelPe(s, chao))), mat.branco);
    adicionar(dedos, deAneis(sola(BICO_BOTA).map((s) => anelPe(s, chao))), mat.laranja);

    const xTornozelo = 0.056 * lado;
    const yTornozelo = chao + 0.07;
    const giroX = [0, 0, Math.PI / 2];
    adicionarPrimitiva(pe, new THREE.CylinderGeometry(0.03, 0.032, 0.012, 24), mat.branco, [xTornozelo, yTornozelo, -0.022], giroX);
    adicionarPrimitiva(pe, new THREE.TorusGeometry(0.022, 0.0042, 8, 24), mat.juntas, [xTornozelo + 0.006 * lado, yTornozelo, -0.022], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(pe, new THREE.SphereGeometry(0.017, 16, 10), mat.ciano, [xTornozelo + 0.004 * lado, yTornozelo, -0.022], [0, 0, 0], [0.55, 1, 1]);

    /* Calcanhar: bloco laranja com o bocal escuro; a âncora fica na boca do bocal. */
    const calcanhar = new THREE.Group();
    calcanhar.position.set(0, chao + BOCAL.altura, BOCAL.z);
    calcanhar.rotation.x = BOCAL.inclinacao;
    pe.add(calcanhar);
    adicionarPrimitiva(calcanhar, new THREE.BoxGeometry(0.064, 0.05, 0.036), mat.laranja, [0, 0.012, 0.01]);
    adicionarPrimitiva(calcanhar, new THREE.CylinderGeometry(0.019, 0.025, 0.026, 18, 1, true), mat.bocal, [0, -0.024, 0]);
    adicionarPrimitiva(calcanhar, new THREE.CylinderGeometry(0.016, 0.021, 0.024, 18, 1, true), mat.bocal, [0, -0.024, 0]);
    adicionarPrimitiva(calcanhar, new THREE.TorusGeometry(0.025, 0.003, 6, 20), mat.bocal, [0, -0.037, 0], [Math.PI / 2, 0, 0]);
    adicionarPrimitiva(calcanhar, new THREE.CircleGeometry(0.018, 18), mat.fundoBocal, [0, -0.012, 0], [Math.PI / 2, 0, 0]);
    adicionarPrimitiva(calcanhar, new THREE.CircleGeometry(0.015, 18), mat.fundoBocal, [0, -0.0114, 0], [-Math.PI / 2, 0, 0]);
    const ancora = new THREE.Object3D();
    ancora.name = `propulsor-${l}`;
    ancora.position.set(0, -0.037, 0);
    calcanhar.add(ancora);
    botas.push(ancora);
  }

  /* ---------- física do cabelo ---------- */
  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const centroCabeca = marcador(cabeca, 0, 1.52, -0.03);
  const colisores = [{ a: centroCabeca, b: centroCabeca, raio: 0.12 }];
  for (const x of [-0.045, 0.045]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.09 });
    colisores.push({ a: marcador(modelo.Hips, x * 1.3, 0.95, -0.012), b: marcador(modelo.Hips, x * 1.3, 0.84, -0.022), raio: 0.095 });
  }
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.065 });
  }
  const cabelo = criarCabeloFisico({
    cabeca,
    material: base.materialCabelo,
    sorteio,
    colisores,
    partesFixas: [criarCalota(sorteio, VOLUME_CALOTA), ...criarFranja(sorteio)],
    mechas,
  });
  disposaveis.push(...cabelo.disposaveis);

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "androide-foguete";
  return { ...base, braco, cabelo, propulsores: { botas, costas: [ancoraCostas] } };
}
