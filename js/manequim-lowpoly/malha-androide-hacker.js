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
import { criarCalota, criarFranja } from "./cabelo.js";
import { criarCabeloFisico, raioPorTrechos, tuboDeCabelo } from "./cabelo-mechas.js";
import { SECOES_CORPO, anelPe, criarManequimLowPoly, espelhar } from "./malha-manequim.js";

/** Paleta da folha de modelo: armadura branca e verde-lima sobre traje preto, lentes ciano. */
const CORES = {
  branco: 0xf3f5f7,
  lima: 0x9fdc2a,
  preto: 0x15171c,
  cinza: 0x8b939c,
  juntas: 0x2c3038,
  ciano: 0x35e6ff,
  cabelo: 0xf2cf62,
  pele: 0xffeadf,
};

/** Olhos verdes e sobrancelhas loiras no rosto expressivo. */
const CORES_ROSTO = {
  irisEscura: "#12401a",
  irisMedia: "#3c9a2c",
  irisClara: "#b6f26a",
  contornoIris: "#0b2a10",
  sobrancelha: "#c99a2e",
};

const VOLUME_CALOTA = 1.07;

/**
 * Rabo de cavalo espetado: sai alto do prendedor e abre em pontas duras (cada mecha afina até
 * uma ponta). Todas partem do mesmo ponto; a física balança só a metade de fora.
 */
const PONTAS_RABO = [
  [[0, 1.64, -0.122], [0, 1.686, -0.17], [0, 1.68, -0.25], [0.01, 1.6, -0.322], [0.022, 1.48, -0.342], [0.034, 1.36, -0.3], [0.044, 1.25, -0.255]],
  [[0, 1.64, -0.122], [0.01, 1.684, -0.17], [0.042, 1.676, -0.245], [0.1, 1.622, -0.3], [0.17, 1.556, -0.33], [0.235, 1.5, -0.338]],
  [[0, 1.64, -0.122], [-0.01, 1.684, -0.17], [-0.036, 1.672, -0.25], [-0.092, 1.604, -0.31], [-0.152, 1.524, -0.33], [-0.205, 1.452, -0.318]],
  [[0, 1.64, -0.122], [0, 1.69, -0.172], [0.005, 1.694, -0.262], [0.01, 1.654, -0.362], [0.012, 1.586, -0.442], [0.01, 1.52, -0.5]],
  [[0, 1.64, -0.122], [0.006, 1.68, -0.17], [0.022, 1.662, -0.245], [0.062, 1.572, -0.31], [0.1, 1.442, -0.322], [0.122, 1.33, -0.28]],
  [[0, 1.64, -0.122], [-0.006, 1.68, -0.17], [-0.02, 1.662, -0.245], [-0.05, 1.562, -0.316], [-0.08, 1.422, -0.316], [-0.096, 1.302, -0.272]],
];

const raioPrincipal = raioPorTrechos([
  [0, 0.026],
  [0.12, 0.044],
  [0.35, 0.056],
  [0.7, 0.03],
  [1, 0.002],
]);
const raioPonta = raioPorTrechos([
  [0, 0.02],
  [0.15, 0.034],
  [0.45, 0.036],
  [0.8, 0.014],
  [1, 0.0015],
]);

/** Cabelo espetado é duro: a ponta quase não cai e volta rápido. */
const FISICA_RABO = {
  gravidade: new THREE.Vector3(0, -3.2, 0),
  amortecimento: 0.88,
  rigidezRaiz: 0.7,
  rigidezPonta: 0.2,
  rigidezHorizontal: 0.55,
};

/** Mechas espetadas que emolduram o rosto (x positivo = lado esquerdo). */
const MECHA_FRENTE = [
  [0.066, 1.64, 0.055],
  [0.098, 1.57, 0.07],
  [0.114, 1.5, 0.068],
  [0.118, 1.44, 0.058],
];
const raioMechaFrente = raioPorTrechos([
  [0, 0.013],
  [0.3, 0.019],
  [0.7, 0.012],
  [1, 0.0015],
]);
const FISICA_MECHA_FRENTE = {
  gravidade: new THREE.Vector3(0, -3.5, 0),
  amortecimento: 0.9,
  rigidezRaiz: 0.55,
  rigidezPonta: 0.16,
  rigidezHorizontal: 0.6,
};

/** Manopla branca do antebraço (espaço da articulação). */
const MANOPLA = [
  { y: -0.03, rx: 0.032, zf: 0.034 },
  { y: -0.07, rx: 0.04, zf: 0.042 },
  { y: -0.15, rx: 0.043, zf: 0.045 },
  { y: -0.186, rx: 0.04, zf: 0.042 },
  { y: -0.2, rx: 0.033, zf: 0.035 },
];

/** Cano da bota sobre a canela. */
const CANO_BOTA = [
  [0.425, 0.018],
  [0.4, 0.025],
  [0.33, 0.03],
  [0.25, 0.035],
  [0.17, 0.04],
  [0.12, 0.044],
  [0.094, 0.042],
];

const BOTA = [
  { z: -0.08, w: 0.037, h: 0.082 },
  { z: -0.067, w: 0.048, h: 0.114 },
  { z: -0.025, w: 0.054, h: 0.12 },
  { z: 0.015, w: 0.055, h: 0.1 },
  { z: 0.055, w: 0.056, h: 0.078 },
  { z: 0.088, w: 0.056, h: 0.062 },
  { z: 0.1, w: 0.056, h: 0.058 },
];

const BICO_BOTA = [
  { z: 0.096, w: 0.056, h: 0.058 },
  { z: 0.128, w: 0.053, h: 0.05 },
  { z: 0.155, w: 0.045, h: 0.037 },
  { z: 0.17, w: 0.03, h: 0.024 },
];

const sola = (trecho) => trecho.map((s) => ({ z: s.z, w: s.w + 0.005, h: 0.026 }));

function criarMateriais() {
  const padrao = (cor, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.32, metalness: 0.06, ...extra });
  const verniz = (cor, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.28, metalness: 0.04, clearcoat: 0.7, clearcoatRoughness: 0.15, ...extra });
  return {
    traje: criarMaterialCircuito({
      cor: CORES.preto,
      corLinha: CORES.lima,
      paineis: false,
      trilhas: true,
      intensidade: 0.55,
      roughness: 0.45,
      metalness: 0.08,
    }),
    branco: verniz(CORES.branco),
    placaBranca: verniz(CORES.branco, { side: THREE.DoubleSide }),
    lima: verniz(CORES.lima),
    cinza: padrao(CORES.cinza, { roughness: 0.3, metalness: 0.75 }),
    juntas: padrao(CORES.juntas, { roughness: 0.38, metalness: 0.4 }),
    luva: padrao(CORES.branco, { roughness: 0.42 }),
    lente: new THREE.MeshPhysicalMaterial({
      color: 0x06303a,
      emissive: CORES.ciano,
      emissiveIntensity: 1.6,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
  };
}

/** Placa fina sobre o tronco entre `yCima` e `yBaixo` com meia largura `largura(t)`. */
function placaNoTronco(secoes, yCima, yBaixo, largura, folga, { linhas = 8, colunas = 11 } = {}) {
  const grade = [];
  for (let i = 0; i < linhas; i += 1) {
    const t = i / (linhas - 1);
    const y = THREE.MathUtils.lerp(yCima, yBaixo, t);
    const meia = Math.max(largura(t), 0.0005);
    const linha = [];
    for (let k = 0; k < colunas; k += 1) linha.push(pontoDoTronco(secoes, THREE.MathUtils.lerp(-meia, meia, k / (colunas - 1)), y, folga));
    grade.push(linha);
  }
  return malhaDeLinhas(grade);
}

/**
 * Androide Hacker: traje preto com trilhas lima, armadura branca e verde-lima, ombreiras
 * redondas com disco cinza, lentes ciano no peito, no quadril e nas botas, luvas brancas,
 * tiara com fones e rabo de cavalo loiro espetado com física. Não tem arma no braço: quem
 * luta e invade painéis é o drone (`drone: true` liga o companheiro no jogo). Nas costas fica
 * o encaixe do drone.
 * @returns {ReturnType<typeof criarManequimLowPoly> & { cabelo: ReturnType<typeof criarCabeloFisico> }}
 */
export function criarAndroideHacker() {
  const base = criarManequimLowPoly({ detalhesPele: false, coresRosto: CORES_ROSTO, expressao: "seria" });
  const { articulacoes, modelo, disposaveis } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(91);
  const montador = criarMontador(disposaveis, sorteio);
  const { adicionar, deAneis, adicionarPrimitiva, faixa } = montador;

  vestirTraje(base, mat);
  for (const malha of base.seios.malhas) malha.material = mat.branco;
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.2, tinta: 0.45, brilho: 0.55, corBrilho: [1, 0.97, 0.82] });
  tingirPele(base, CORES.pele);

  const { TORAX, ABDOMEN_ALTO, PESCOCO, QUADRIL, BRACO, CANELA } = SECOES_CORPO;
  const cabeca = modelo.Head;

  /** Lente ciano: aro cinza, domo aceso. `eixo` é a normal para fora. */
  const lente = (pai, centro, eixo, raio) => {
    const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), eixo);
    const aro = adicionarPrimitiva(pai, new THREE.CylinderGeometry(raio * 1.35, raio * 1.45, raio * 0.5, 24), mat.cinza, centro.toArray());
    aro.quaternion.copy(giro);
    const domo = adicionarPrimitiva(
      pai,
      new THREE.SphereGeometry(raio, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      mat.lente,
      centro.clone().addScaledVector(eixo, raio * 0.2).toArray(),
      [0, 0, 0],
      [1, 0.55, 1],
    );
    domo.quaternion.copy(giro);
  };

  /* ---------- tiara e fones ---------- */
  criarFonesComMicrofone(montador, cabeca, {
    concha: mat.branco,
    miolo: mat.lima,
    luz: mat.lente,
    centro: mat.cinza,
    tiara: mat.lima,
    haste: mat.juntas,
    ponta: mat.lente,
  }, { ladoMicrofone: 1, tiara: { volume: VOLUME_CALOTA, raio: 0.008 } });

  /* ---------- cabelo ---------- */
  const caminho = (controles, lado = 1, passos = 24) =>
    new THREE.CatmullRomCurve3(controles.map(([x, y, z]) => new THREE.Vector3(x * lado, y, z))).getPoints(passos);
  const mechas = [
    ...PONTAS_RABO.map((controles, k) => {
      const pontos = caminho(controles, 1, k === 0 ? 28 : 22);
      return {
        pontos,
        geo: tuboDeCabelo(pontos, k === 0 ? raioPrincipal : raioPonta, { sorteio, lados: k === 0 ? 16 : 11, achatar: 0.75, listras: 8 }),
        soltaDesde: 8,
        nos: 6,
        fisica: FISICA_RABO,
        folgaColisao: 0.035,
      };
    }),
    ...[1, -1].map((lado) => {
      const pontos = caminho(MECHA_FRENTE, lado, 12);
      return {
        pontos,
        geo: tuboDeCabelo(pontos, raioMechaFrente, { sorteio, lados: 8, achatar: 0.45, listras: 4 }),
        soltaDesde: 3,
        nos: 4,
        fisica: FISICA_MECHA_FRENTE,
        folgaColisao: 0.01,
      };
    }),
  ];

  const direcaoPrendedor = new THREE.Vector3(0, 0.72, -0.69).normalize();
  const prendedor = pontoNoPenteado(direcaoPrendedor, 0.004, VOLUME_CALOTA);
  const presilha = adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(0.03, 0.034, 0.03, 20), mat.lima, prendedor.toArray());
  presilha.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direcaoPrendedor);
  const anelPresilha = adicionarPrimitiva(
    cabeca,
    new THREE.TorusGeometry(0.031, 0.004, 8, 24),
    mat.lente,
    prendedor.clone().addScaledVector(direcaoPrendedor, 0.012).toArray(),
  );
  anelPresilha.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direcaoPrendedor);

  /* ---------- pescoço, busto e lente do peito ---------- */
  adicionar(modelo.Neck, deAneis(aneisCasca(PESCOCO, [[1.404, 0.003], [1.37, 0.004]], 12)), mat.juntas);
  faixa(modelo.Neck, PESCOCO, 1.386, 1.374, 0.007, mat.lima, 12);

  const peito = modelo.Spine2;
  adicionar(
    peito,
    deAneis(aneisCasca(TORAX, [[1.372, 0.004], [1.362, 0.008], [1.34, 0.01], [1.3, 0.011], [1.26, 0.01], [1.215, 0.009], [1.2, 0.006]], 18)),
    mat.branco,
  );
  faixa(peito, TORAX, 1.368, 1.36, 0.012, mat.lima, 18);
  faixa(peito, TORAX, 1.214, 1.204, 0.012, mat.lima, 18);
  const centroPeito = pontoDoTronco(TORAX, 0, 1.338, 0.016);
  lente(peito, centroPeito, new THREE.Vector3(0, 0.35, 1).normalize(), 0.017);

  /* Placa lima em "V" sob o busto. */
  adicionar(modelo.Spine1, placaNoTronco(ABDOMEN_ALTO, 1.19, 1.11, (t) => 0.07 * (1 - t) ** 1.2, 0.006), mat.placaBranca);
  adicionar(modelo.Spine1, placaNoTronco(ABDOMEN_ALTO, 1.184, 1.14, (t) => 0.03 * (1 - t), 0.008), mat.lima);

  /* Costas: encaixe do drone (disco branco, anel lima e luz ciano). */
  const costas = pontoDoTronco(TORAX, 0, 1.28, 0.014, -1);
  const giroCostas = [Math.PI / 2 + 0.12, 0, 0];
  adicionarPrimitiva(peito, new THREE.CylinderGeometry(0.056, 0.058, 0.012, 28), mat.branco, costas.toArray(), giroCostas);
  adicionarPrimitiva(peito, new THREE.TorusGeometry(0.046, 0.005, 8, 28), mat.lima, costas.clone().add(new THREE.Vector3(0, 0.001, -0.007)).toArray(), [0.12, 0, 0]);
  adicionarPrimitiva(peito, new THREE.CylinderGeometry(0.022, 0.022, 0.006, 20), mat.lente, costas.clone().add(new THREE.Vector3(0, 0.001, -0.008)).toArray(), giroCostas);
  for (const lado of [1, -1]) {
    adicionarPrimitiva(peito, new THREE.BoxGeometry(0.01, 0.05, 0.012), mat.juntas, costas.clone().add(new THREE.Vector3(0.066 * lado, 0, 0.002)).toArray(), [0.12, 0, 0]);
  }

  /* ---------- cinto e lentes do quadril ---------- */
  faixa(modelo.Hips, QUADRIL, 0.99, 0.972, 0.007, mat.branco, 20);
  faixa(modelo.Hips, QUADRIL, 0.976, 0.97, 0.009, mat.lima, 20);
  const yLente = 0.915;
  const sQuadril = secaoEm(QUADRIL, yLente);
  for (const lado of [1, -1]) {
    const x = (sQuadril.rx + 0.003) * lado;
    adicionarPrimitiva(modelo.Hips, new THREE.CylinderGeometry(0.03, 0.032, 0.012, 24), mat.branco, [x, yLente, sQuadril.cz], [0, 0, Math.PI / 2]);
    lente(modelo.Hips, new THREE.Vector3(x + 0.006 * lado, yLente, sQuadril.cz), new THREE.Vector3(lado, 0, 0), 0.016);
  }

  /* ---------- braços: ombreira lima com disco cinza, manopla branca, luva ---------- */
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const ombro = articulacoes[`${l}Arm`];
    adicionar(ombro, deAneis(aneisEsfera(0.066, { lados: 18, faixas: 10, ey: 0.92 })), mat.lima, [0.012 * lado, 0, 0]);
    adicionarPrimitiva(ombro, new THREE.CylinderGeometry(0.04, 0.042, 0.012, 28), mat.cinza, [0.07 * lado, -0.004, 0], [0, 0, Math.PI / 2]);
    adicionarPrimitiva(ombro, new THREE.CylinderGeometry(0.024, 0.024, 0.014, 24), mat.juntas, [0.073 * lado, -0.004, 0], [0, 0, Math.PI / 2]);
    adicionarPrimitiva(ombro, new THREE.TorusGeometry(0.032, 0.003, 6, 28), mat.branco, [0.077 * lado, -0.004, 0], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(ombro, new THREE.TorusGeometry(0.05, 0.008, 8, 24), mat.juntas, [0.008 * lado, -0.044, 0], [Math.PI / 2, 0, 0]);
    const braco = espelhar(BRACO, lado);
    adicionar(ombro, deAneis([[-0.13, 0.005], [-0.165, 0.005]].map(([y, f]) => anelY(inflar(secaoEm(braco, y), f), 14, 2.4))), mat.branco);

    const antebraco = articulacoes[`${l}ForeArm`];
    adicionar(antebraco, deAneis(aneisEsfera(0.03, { lados: 12, faixas: 6 })), mat.juntas);
    const manopla = espelhar(MANOPLA, lado);
    adicionar(antebraco, deAneis(manopla.map((s) => anelY(s, 16, 2.5))), mat.branco);
    const aro = (trecho) => deAneis(trecho.map(([y, f]) => anelY(inflar(secaoEm(manopla, y), f), 16, 2.5)));
    adicionar(antebraco, aro([[-0.03, 0.004], [-0.05, 0.005]]), mat.lima);
    adicionar(antebraco, aro([[-0.172, 0.005], [-0.196, 0.005]]), mat.lima);
    const sLado = secaoEm(manopla, -0.11);
    adicionarPrimitiva(antebraco, new THREE.BoxGeometry(0.005, 0.05, 0.018), mat.lente, [(sLado.rx + 0.002) * lado, -0.11, 0]);
  }

  /* ---------- pernas e botas ---------- */
  base.grupo.updateMatrixWorld(true);
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    adicionar(articulacoes[`${l}Leg`], deAneis(aneisEsfera(0.046, { lados: 12, faixas: 6, ez: 0.62, ey: 1.2 })), mat.lima, [0, 0.004, 0.034]);

    const canela = espelhar(CANELA, lado);
    const pernaModelo = modelo[`${l}Leg`];
    adicionar(pernaModelo, deAneis(aneisCasca(canela, CANO_BOTA, 18, 2.7)), mat.branco);
    adicionar(pernaModelo, deAneis(aneisCasca(canela, [[0.432, 0.027], [0.41, 0.029]], 18, 2.7)), mat.lima);
    adicionar(pernaModelo, deAneis(aneisCasca(canela, [[0.2, 0.04], [0.185, 0.041]], 18, 2.7)), mat.lima);

    const pe = articulacoes[`${l}Foot`];
    const chao = -pe.getWorldPosition(new THREE.Vector3()).y;
    adicionar(pe, deAneis(BOTA.map((s) => anelPe(s, chao))), mat.branco);
    adicionar(pe, deAneis(sola(BOTA).map((s) => anelPe(s, chao))), mat.lima);
    const dedos = modelo[`${l}ToeBase`];
    adicionar(dedos, deAneis(BICO_BOTA.map((s) => anelPe(s, chao))), mat.branco);
    adicionar(dedos, deAneis(sola(BICO_BOTA).map((s) => anelPe(s, chao))), mat.lima);

    const xTornozelo = 0.053 * lado;
    const yTornozelo = chao + 0.068;
    adicionarPrimitiva(pe, new THREE.CylinderGeometry(0.028, 0.03, 0.012, 24), mat.branco, [xTornozelo, yTornozelo, -0.022], [0, 0, Math.PI / 2]);
    lente(pe, new THREE.Vector3(xTornozelo + 0.006 * lado, yTornozelo, -0.022), new THREE.Vector3(lado, 0, 0), 0.015);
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
  }
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.07 });
  }
  const cabelo = criarCabeloFisico({
    cabeca,
    material: base.materialCabelo,
    sorteio,
    colisores,
    partesFixas: [criarCalota(sorteio, VOLUME_CALOTA), ...criarFranja(sorteio, { laterais: false })],
    mechas,
  });
  disposaveis.push(...cabelo.disposaveis);

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "androide-hacker";
  return { ...base, cabelo };
}
