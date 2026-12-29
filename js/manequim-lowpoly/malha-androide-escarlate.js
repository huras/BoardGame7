import * as THREE from "three";
import { aneisEsfera, anelY, criarSorteio } from "./geometria.js";
import {
  aneisCasca,
  criarMaterialCircuito,
  criarMontador,
  inflar,
  pontoDoTronco,
  secaoEm,
  vestirTraje,
} from "./armadura-comum.js";
import { FONE_PADRAO } from "./acessorios-cabeca.js";
import { tingirCabelo, tingirPele } from "./aparencia.js";
import { SECOES_CORPO, anelPe, criarManequimLowPoly, espelhar } from "./malha-manequim.js";

/** Paleta da folha de modelo: armadura vermelha brilhante, painéis brancos, frisos dourados. */
const CORES = {
  vermelho: 0xd3121c,
  vinho: 0x5a0b12,
  branco: 0xf1f2f4,
  dourado: 0xd9a03a,
  juntas: 0x2e3036,
  ciano: 0x3fe8e0,
  verde: 0x4dff6a,
  lamina: 0xff2a3a,
  cabelo: 0xe0161c,
  pele: 0xffe6d8,
};

/** Olhos vermelho-alaranjados e sobrancelhas vermelhas no rosto expressivo. */
const CORES_ROSTO = {
  irisEscura: "#5a0c0a",
  irisMedia: "#c2361c",
  irisClara: "#ffb26a",
  contornoIris: "#2a0605",
  sobrancelha: "#b3141a",
};

/**
 * Cauda mecânica: comprimento de cada segmento (m), da raiz à ponta, e raio no começo de cada um.
 * O último segmento é o emissor do laser.
 */
const CAUDA = {
  segmentos: [0.1, 0.098, 0.096, 0.094, 0.092, 0.09, 0.088, 0.085, 0.082, 0.079, 0.076, 0.085],
  raioRaiz: 0.036,
  raioPonta: 0.019,
  /** Encaixe nas costas, sobre o quadril (coordenadas do modelo). */
  encaixe: { y: 0.945, folga: 0.012 },
};

/** Manopla vermelha do antebraço (espaço da articulação). */
const MANOPLA = [
  { y: -0.02, rx: 0.033, zf: 0.035 },
  { y: -0.06, rx: 0.042, zf: 0.044 },
  { y: -0.14, rx: 0.045, zf: 0.047 },
  { y: -0.18, rx: 0.042, zf: 0.044 },
  { y: -0.196, rx: 0.035, zf: 0.037 },
];

/** Cano da bota sobre a canela, até logo abaixo do joelho. */
const CANO_BOTA = [
  [0.435, 0.02],
  [0.4, 0.027],
  [0.33, 0.032],
  [0.25, 0.037],
  [0.17, 0.042],
  [0.12, 0.046],
  [0.094, 0.044],
];

const BOTA = [
  { z: -0.082, w: 0.038, h: 0.086 },
  { z: -0.068, w: 0.05, h: 0.118 },
  { z: -0.025, w: 0.056, h: 0.124 },
  { z: 0.015, w: 0.057, h: 0.104 },
  { z: 0.055, w: 0.058, h: 0.08 },
  { z: 0.088, w: 0.058, h: 0.064 },
  { z: 0.1, w: 0.058, h: 0.06 },
];

const BICO_BOTA = [
  { z: 0.096, w: 0.058, h: 0.06 },
  { z: 0.128, w: 0.055, h: 0.052 },
  { z: 0.156, w: 0.046, h: 0.038 },
  { z: 0.172, w: 0.031, h: 0.025 },
];

/** Sola branca por baixo da bota, um pouco mais larga. */
const sola = (trecho) => trecho.map((s) => ({ z: s.z, w: s.w + 0.005, h: 0.028 }));

/**
 * Lâmina do antebraço: perfil no plano YZ (y para baixo ao longo do braço, z para a frente),
 * espessura em X. Começa no meio da manopla e passa da mão.
 */
const LAMINA = {
  perfil: [
    [-0.06, -0.012],
    [-0.08, 0.016],
    [-0.3, 0.026],
    [-0.42, 0.008],
    [-0.47, -0.004],
    [-0.36, -0.018],
    [-0.12, -0.022],
  ],
  espessura: 0.007,
  /** Afastamento para fora do antebraço (m). */
  lado: 0.05,
};

function criarMateriais() {
  const padrao = (cor, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.32, metalness: 0.06, ...extra });
  const verniz = (cor, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.24, metalness: 0.05, clearcoat: 0.85, clearcoatRoughness: 0.1, ...extra });
  const luz = (cor, intensidade = 2) =>
    padrao(0x061a14, { emissive: cor, emissiveIntensity: intensidade, roughness: 0.3, metalness: 0 });
  return {
    traje: criarMaterialCircuito({
      cor: CORES.vermelho,
      corLinha: CORES.dourado,
      paineis: false,
      trilhas: true,
      intensidade: 0.35,
      roughness: 0.3,
      metalness: 0.08,
    }),
    vermelho: verniz(CORES.vermelho),
    branco: verniz(CORES.branco),
    dourado: padrao(CORES.dourado, { roughness: 0.28, metalness: 0.8 }),
    juntas: padrao(CORES.juntas, { roughness: 0.38, metalness: 0.45 }),
    luva: padrao(CORES.juntas, { roughness: 0.45, metalness: 0.3 }),
    ciano: luz(CORES.ciano, 2.2),
    lamina: new THREE.MeshPhysicalMaterial({
      color: CORES.lamina,
      emissive: CORES.lamina,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.88,
    }),
    fio: new THREE.MeshBasicMaterial({ color: 0xffd6d6, toneMapped: false }),
    lente: new THREE.MeshStandardMaterial({
      color: 0x06240c,
      emissive: CORES.verde,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0,
      toneMapped: false,
    }),
  };
}

/** Geometria da lâmina extrudada a partir do perfil (plano YZ, espessura em X). */
function geometriaLamina() {
  const forma = new THREE.Shape();
  LAMINA.perfil.forEach(([y, z], i) => (i === 0 ? forma.moveTo(z, y) : forma.lineTo(z, y)));
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: LAMINA.espessura,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -LAMINA.espessura / 2);
  // Forma em XY com extrusão em Z: gira para o perfil ficar em YZ e a espessura em X.
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/**
 * Androide Escarlate: armadura vermelha brilhante com frisos dourados e painéis brancos, joia
 * ciano no peito, cabelo vermelho curto e espetado, fones vermelhos, lâminas vermelhas nos
 * antebraços (só visual) e uma cauda mecânica segmentada que sai das costas, sobre o quadril.
 * A ponta da cauda é o emissor do laser verde: o combate da cauda posa as juntas e atira dela.
 * @returns {ReturnType<typeof criarManequimLowPoly> & {
 *   cauda: { raiz: THREE.Object3D, juntas: THREE.Group[], comprimentos: number[], ponta: THREE.Object3D, materialLente: THREE.MeshStandardMaterial },
 * }}
 */
export function criarAndroideEscarlate() {
  const base = criarManequimLowPoly({ detalhesPele: false, coresRosto: CORES_ROSTO, expressao: "irritada" });
  const { articulacoes, modelo, disposaveis } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(137);
  const montador = criarMontador(disposaveis, sorteio);
  const { adicionar, deAneis, adicionarPrimitiva, faixa, linha } = montador;

  vestirTraje(base, mat);
  for (const malha of base.seios.malhas) malha.material = mat.vermelho;
  base.trocarCabelo("espetado");
  tingirCabelo(base, CORES.cabelo, { raiz: 0.35, tinta: 0.6, brilho: 0.5, corBrilho: [1, 0.78, 0.74] });
  tingirPele(base, CORES.pele);

  const { TORAX, ABDOMEN_ALTO, ABDOMEN_BAIXO, PESCOCO, QUADRIL, BRACO, COXA, CANELA } = SECOES_CORPO;
  const cabeca = modelo.Head;

  /* ---------- fones vermelhos com anel dourado e luz ciano ---------- */
  const giroFone = [0, 0, Math.PI / 2];
  for (const lado of [1, -1]) {
    const x = FONE_PADRAO.x * lado;
    const { y, z, raio, espessura } = FONE_PADRAO;
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(raio, raio * 1.06, espessura, 24), mat.vermelho, [x, y, z], giroFone);
    const xFora = x + (espessura / 2) * lado;
    adicionarPrimitiva(cabeca, new THREE.TorusGeometry(raio * 0.78, 0.0045, 8, 24), mat.dourado, [xFora, y, z], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(raio * 0.42, raio * 0.42, 0.005, 20), mat.ciano, [xFora, y, z], giroFone);
    adicionarPrimitiva(cabeca, new THREE.BoxGeometry(0.008, 0.05, 0.012), mat.juntas, [xFora - 0.004 * lado, y + 0.036, z - 0.01], [0.3, 0, 0]);
  }

  /* ---------- pescoço, peitoral e joia ---------- */
  adicionar(modelo.Neck, deAneis(aneisCasca(PESCOCO, [[1.41, 0.004], [1.37, 0.005]], 12)), mat.vermelho);
  faixa(modelo.Neck, PESCOCO, 1.386, 1.376, 0.008, mat.dourado, 12);

  const peito = modelo.Spine2;
  adicionar(
    peito,
    deAneis(aneisCasca(TORAX, [[1.372, 0.004], [1.362, 0.008], [1.34, 0.01], [1.3, 0.011], [1.26, 0.01], [1.215, 0.009], [1.2, 0.006]], 18)),
    mat.vermelho,
  );
  faixa(peito, TORAX, 1.368, 1.36, 0.012, mat.dourado, 18);
  faixa(peito, TORAX, 1.214, 1.204, 0.012, mat.dourado, 18);
  const joia = pontoDoTronco(TORAX, 0, 1.33, 0.016);
  adicionarPrimitiva(peito, new THREE.CylinderGeometry(0.018, 0.02, 0.008, 6), mat.dourado, joia.toArray(), [Math.PI / 2 - 0.3, 0, 0]);
  adicionarPrimitiva(peito, new THREE.OctahedronGeometry(0.013, 1), mat.ciano, joia.clone().add(new THREE.Vector3(0, 0, 0.006)).toArray(), [0, 0, 0], [1, 1.2, 0.55]);

  /* Cintura: cinta dourada fina e frisos laterais. */
  faixa(modelo.Spine1, ABDOMEN_ALTO, 1.16, 1.15, 0.006, mat.dourado, 18);
  faixa(modelo.Spine, ABDOMEN_BAIXO, 1.0, 0.985, 0.006, mat.dourado, 20);

  /* Costas: espinha dourada descendo até o encaixe da cauda. */
  const costasAlto = pontoDoTronco(TORAX, 0, 1.3, 0.014, -1);
  const costasBaixo = pontoDoTronco(TORAX, 0, 1.18, 0.012, -1);
  linha(peito, costasAlto, costasBaixo, 0.006, mat.dourado);

  /* ---------- quadril e encaixe da cauda ---------- */
  faixa(modelo.Hips, QUADRIL, 0.955, 0.94, 0.007, mat.dourado, 20);

  const encaixe = new THREE.Group();
  encaixe.name = "encaixe-cauda";
  encaixe.position.copy(pontoDoTronco(QUADRIL, 0, CAUDA.encaixe.y, CAUDA.encaixe.folga, -1));
  // +Y local da cauda aponta para trás e para baixo enquanto ninguém posa as juntas.
  encaixe.rotation.x = -2.0;
  modelo.Hips.add(encaixe);
  adicionarPrimitiva(encaixe, new THREE.CylinderGeometry(0.05, 0.054, 0.016, 20), mat.vermelho, [0, -0.004, 0]);
  adicionarPrimitiva(encaixe, new THREE.TorusGeometry(0.044, 0.005, 8, 24), mat.dourado, [0, 0.004, 0], [Math.PI / 2, 0, 0]);

  const juntas = [];
  const n = CAUDA.segmentos.length;
  const raioEm = (i) => THREE.MathUtils.lerp(CAUDA.raioRaiz, CAUDA.raioPonta, i / n);
  let pai = encaixe;
  let deslocamento = 0;
  for (let i = 0; i < n; i += 1) {
    const junta = new THREE.Group();
    junta.name = `cauda-${i}`;
    junta.position.set(0, deslocamento, 0);
    if (i > 0) junta.rotation.x = -0.06;
    pai.add(junta);
    juntas.push(junta);

    const comprimento = CAUDA.segmentos[i];
    const r0 = raioEm(i);
    const r1 = raioEm(i + 1);
    adicionarPrimitiva(junta, new THREE.SphereGeometry(r0 * 0.92, 14, 8), mat.juntas, [0, 0, 0]);
    adicionarPrimitiva(junta, new THREE.TorusGeometry(r0 * 0.96, r0 * 0.16, 6, 18), mat.juntas, [0, 0.006, 0], [Math.PI / 2, 0, 0]);
    if (i < n - 1) {
      const casco = adicionarPrimitiva(
        junta,
        new THREE.CylinderGeometry(r1 * 1.04, r0 * 1.06, comprimento * 0.72, 16),
        mat.vermelho,
        [0, comprimento * 0.5, 0],
      );
      casco.receiveShadow = true;
      if (i % 2 === 0) {
        adicionarPrimitiva(junta, new THREE.TorusGeometry(r0 * 1.04, r0 * 0.12, 6, 18), mat.dourado, [0, comprimento * 0.2, 0], [Math.PI / 2, 0, 0]);
      }
    } else {
      /* Emissor: carcaça escura em cone, colar dourado e lente verde na boca. */
      adicionarPrimitiva(junta, new THREE.CylinderGeometry(r0 * 1.25, r0 * 1.05, comprimento * 0.55, 16), mat.vermelho, [0, comprimento * 0.3, 0]);
      adicionarPrimitiva(junta, new THREE.TorusGeometry(r0 * 1.26, r0 * 0.16, 6, 18), mat.dourado, [0, comprimento * 0.58, 0], [Math.PI / 2, 0, 0]);
      adicionarPrimitiva(junta, new THREE.CylinderGeometry(r0 * 0.7, r0 * 1.2, comprimento * 0.3, 16), mat.juntas, [0, comprimento * 0.72, 0]);
      adicionarPrimitiva(junta, new THREE.SphereGeometry(r0 * 0.72, 16, 10), mat.lente, [0, comprimento * 0.88, 0], [0, 0, 0], [1, 0.7, 1]);
    }
    pai = junta;
    deslocamento = comprimento;
  }
  const ponta = new THREE.Object3D();
  ponta.name = "ponta-cauda";
  ponta.position.set(0, CAUDA.segmentos[n - 1] * 0.98, 0);
  juntas[n - 1].add(ponta);

  /* ---------- braços: ombreira vermelha, braço branco, manopla vermelha e lâmina ---------- */
  const geoLamina = geometriaLamina();
  disposaveis.push(geoLamina);
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const ombro = articulacoes[`${l}Arm`];
    adicionar(ombro, deAneis(aneisEsfera(0.064, { lados: 18, faixas: 10, ey: 0.95 })), mat.vermelho, [0.012 * lado, 0.002, 0]);
    adicionarPrimitiva(ombro, new THREE.TorusGeometry(0.048, 0.006, 8, 24), mat.dourado, [0.006 * lado, -0.04, 0], [Math.PI / 2, 0, 0]);
    adicionarPrimitiva(ombro, new THREE.CylinderGeometry(0.032, 0.034, 0.012, 24), mat.juntas, [0.07 * lado, -0.004, 0], [0, 0, Math.PI / 2]);
    const braco = espelhar(BRACO, lado);
    adicionar(ombro, deAneis([[-0.06, 0.006], [-0.1, 0.007], [-0.15, 0.006], [-0.17, 0.004]].map(([y, f]) => anelY(inflar(secaoEm(braco, y), f), 14, 2.4))), mat.branco);

    const antebraco = articulacoes[`${l}ForeArm`];
    adicionar(antebraco, deAneis(aneisEsfera(0.03, { lados: 12, faixas: 6 })), mat.juntas);
    const manopla = espelhar(MANOPLA, lado);
    adicionar(antebraco, deAneis(manopla.map((s) => anelY(s, 16, 2.5))), mat.vermelho);
    const aro = (trecho) => deAneis(trecho.map(([y, f]) => anelY(inflar(secaoEm(manopla, y), f), 16, 2.5)));
    adicionar(antebraco, aro([[-0.03, 0.004], [-0.05, 0.005]]), mat.dourado);
    adicionar(antebraco, aro([[-0.176, 0.005], [-0.194, 0.005]]), mat.dourado);

    /* Lâmina presa por um suporte escuro no lado de fora da manopla. */
    const xFora = LAMINA.lado * lado;
    adicionarPrimitiva(antebraco, new THREE.BoxGeometry(0.014, 0.07, 0.03), mat.juntas, [xFora * 0.92, -0.1, 0]);
    const lamina = new THREE.Mesh(geoLamina, mat.lamina);
    lamina.position.set(xFora, 0, 0);
    lamina.castShadow = true;
    antebraco.add(lamina);
    const [yA, zA] = LAMINA.perfil[1];
    const [yB, zB] = LAMINA.perfil[4];
    linha(antebraco, new THREE.Vector3(xFora, yA, zA), new THREE.Vector3(xFora, yB, zB), 0.0018, mat.fio, 4);
  }

  /* ---------- pernas: coxa branca, joelheira, bota vermelha alta ---------- */
  base.grupo.updateMatrixWorld(true);
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const coxa = espelhar(COXA, lado);
    adicionar(modelo[`${l}UpLeg`], deAneis(aneisCasca(coxa, [[0.78, 0.004], [0.7, 0.005], [0.6, 0.005], [0.53, 0.004]], 18, 2.4)), mat.branco);
    adicionar(modelo[`${l}UpLeg`], deAneis(aneisCasca(coxa, [[0.79, 0.006], [0.775, 0.006]], 18, 2.4)), mat.dourado);
    adicionar(articulacoes[`${l}Leg`], deAneis(aneisEsfera(0.046, { lados: 12, faixas: 6, ez: 0.62, ey: 1.2 })), mat.juntas, [0, 0.004, 0.034]);

    const canela = espelhar(CANELA, lado);
    const pernaModelo = modelo[`${l}Leg`];
    adicionar(pernaModelo, deAneis(aneisCasca(canela, CANO_BOTA, 18, 2.7)), mat.vermelho);
    adicionar(pernaModelo, deAneis(aneisCasca(canela, [[0.44, 0.027], [0.42, 0.029]], 18, 2.7)), mat.dourado);
    adicionar(pernaModelo, deAneis(aneisCasca(canela, [[0.2, 0.043], [0.186, 0.044]], 18, 2.7)), mat.dourado);

    const pe = articulacoes[`${l}Foot`];
    const chao = -pe.getWorldPosition(new THREE.Vector3()).y;
    adicionar(pe, deAneis(BOTA.map((s) => anelPe(s, chao))), mat.vermelho);
    adicionar(pe, deAneis(sola(BOTA).map((s) => anelPe(s, chao))), mat.branco);
    const dedos = modelo[`${l}ToeBase`];
    adicionar(dedos, deAneis(BICO_BOTA.map((s) => anelPe(s, chao))), mat.branco);
    adicionar(dedos, deAneis(sola(BICO_BOTA).map((s) => anelPe(s, chao))), mat.vermelho);
    adicionarPrimitiva(pe, new THREE.CylinderGeometry(0.024, 0.026, 0.012, 20), mat.dourado, [0.054 * lado, chao + 0.066, -0.022], [0, 0, Math.PI / 2]);
  }

  base.grupo.updateMatrixWorld(true);
  base.grupo.name = "androide-escarlate";
  return {
    ...base,
    cauda: {
      raiz: encaixe,
      juntas,
      comprimentos: [...CAUDA.segmentos],
      ponta,
      materialLente: mat.lente,
    },
  };
}
