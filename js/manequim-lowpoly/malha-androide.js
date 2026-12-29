import * as THREE from "three";
import { aneisEsfera, anelY, criarSorteio, malhaDeAneis, suavizarGeometria } from "./geometria.js";
import {
  aneisCasca,
  anelPerpendicular,
  criarMontador,
  inflar,
  perfilCabecaEm,
  secaoEm,
  vestirTraje,
} from "./armadura-comum.js";
import { criarBracoArmas } from "./braco-armas.js";
import { SECOES_CORPO, anelPe, criarManequimLowPoly, espelhar } from "./malha-manequim.js";
import { PERFIL_CABECA } from "./rosto.js";

/** Paleta: armadura branca com azul, traje escuro por baixo, linhas de energia ciano e gemas vermelhas. */
const CORES = {
  traje: 0x262a36,
  juntas: 0x434a5c,
  branco: 0xeef2f8,
  azul: 0x2f6fe4,
  luva: 0x24479c,
  energia: 0x3ee6ff,
  gema: 0xff2244,
  cabelo: 0xf7dc8c,
};

const ANGULO_DOBRA_CABELO = THREE.MathUtils.degToRad(55);

/** Capacete: folga sobre a cabeça e a altura da testa, abaixo da qual a frente entra no rosto e some. */
const CAPACETE = { folga: 0.02, testa: 1.53, topo: 1.652 };

/** Cor pintada nos fios pelo gerador de cabelo, para calcular o tingimento. */
const COR_CABELO_ORIGINAL = new THREE.Color(0x85604c);

function criarMateriais() {
  const padrao = (cor, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.3, metalness: 0.08, ...extra });
  return {
    traje: padrao(CORES.traje, { roughness: 0.5, metalness: 0.25 }),
    juntas: padrao(CORES.juntas, { roughness: 0.35, metalness: 0.45 }),
    branco: padrao(CORES.branco, { roughness: 0.26 }),
    azul: padrao(CORES.azul),
    luva: padrao(CORES.luva, { roughness: 0.4 }),
    energia: padrao(0x0a2a33, { emissive: CORES.energia, emissiveIntensity: 2.2, roughness: 0.4 }),
    gema: padrao(0xc0102c, { emissive: CORES.gema, emissiveIntensity: 0.9, roughness: 0.12 }),
  };
}

/**
 * Capacete com abertura para o rosto: da testa para cima a frente passa por fora da cabeça;
 * abaixo dela a frente afunda dentro do rosto, e só as laterais (protetores das bochechas)
 * e a nuca ficam à vista.
 */
function aneisCapacete() {
  const { folga, testa, topo } = CAPACETE;
  const alturas = [topo, 1.644, 1.63, 1.612, 1.59, 1.57, 1.55, testa + 0.004, testa - 0.004, 1.51, 1.488, 1.466, 1.448];
  const altoPerfil = PERFIL_CABECA[0].y;
  return alturas.map((y) => {
    const p = perfilCabecaEm(y);
    const encolher = y > altoPerfil ? 1 - ((y - altoPerfil) / (topo - altoPerfil + 0.004)) ** 1.6 : 1;
    const meio = (p.zf + p.zb) / 2;
    const frente = y >= testa ? p.zf + folga : p.zf - 0.075;
    const tras = p.zb - folga;
    const centro = THREE.MathUtils.lerp(meio, (frente + tras) / 2, encolher);
    return anelY(
      {
        y,
        rx: (p.rx + folga) * encolher,
        zf: (frente - centro) * encolher,
        zb: (centro - tras) * encolher,
        cz: centro,
      },
      24,
      2.3,
    );
  });
}

/** Rabo de cavalo: centro e raio ao longo do caminho, da nuca do capacete até a ponta. */
const RABO_DE_CAVALO = [
  { p: [0, 1.578, -0.1], r: 0.024 },
  { p: [0, 1.572, -0.142], r: 0.03 },
  { p: [0, 1.545, -0.178], r: 0.036 },
  { p: [0, 1.48, -0.2], r: 0.037 },
  { p: [0, 1.4, -0.203], r: 0.032 },
  { p: [0, 1.32, -0.19], r: 0.024 },
  { p: [0, 1.255, -0.172], r: 0.013 },
  { p: [0, 1.22, -0.162], r: 0.003 },
];

function aneisRaboDeCavalo(lados = 12) {
  const centros = RABO_DE_CAVALO.map(({ p }) => new THREE.Vector3(...p));
  return RABO_DE_CAVALO.map(({ r }, i) => {
    const tangente = centros[Math.min(centros.length - 1, i + 1)]
      .clone()
      .sub(centros[Math.max(0, i - 1)])
      .normalize();
    return anelPerpendicular(centros[i], tangente, r, lados);
  });
}

/** Faixa em volta do capacete logo acima da testa, um pouco saltada dele. */
function aneisFaixaCapacete(saliencia = 0.004) {
  const { folga, testa } = CAPACETE;
  return [testa + 0.016, testa + 0.002].map((y) => {
    const p = perfilCabecaEm(y);
    const frente = p.zf + folga + saliencia;
    const tras = p.zb - folga - saliencia;
    const centro = (frente + tras) / 2;
    return anelY({ y, rx: p.rx + folga + saliencia, zf: frente - centro, zb: centro - tras, cz: centro }, 24, 2.3);
  });
}

/** Bota: casca do pé no espaço do tornozelo, com a sola no chão. */
const BOTA = [
  { z: -0.07, w: 0.03, h: 0.07 },
  { z: -0.06, w: 0.039, h: 0.1 },
  { z: -0.025, w: 0.044, h: 0.104 },
  { z: 0.015, w: 0.045, h: 0.088 },
  { z: 0.055, w: 0.046, h: 0.066 },
  { z: 0.088, w: 0.047, h: 0.052 },
  { z: 0.1, w: 0.047, h: 0.048 },
];

const BICO_BOTA = [
  { z: 0.096, w: 0.047, h: 0.048 },
  { z: 0.125, w: 0.044, h: 0.042 },
  { z: 0.148, w: 0.037, h: 0.031 },
  { z: 0.158, w: 0.026, h: 0.02 },
];

/** Cano da bota sobre a canela: altura e folga, alargando para baixo. */
const CANO_BOTA = [
  [0.405, 0.013],
  [0.37, 0.015],
  [0.3, 0.019],
  [0.22, 0.024],
  [0.15, 0.029],
  [0.11, 0.031],
  [0.09, 0.03],
];

/** Luva-canhão no antebraço (espaço da articulação), larga no punho. */
const LUVA = [
  { y: -0.035, rx: 0.031, zf: 0.033 },
  { y: -0.062, rx: 0.037, zf: 0.039 },
  { y: -0.12, rx: 0.043, zf: 0.045 },
  { y: -0.172, rx: 0.047, zf: 0.049 },
  { y: -0.2, rx: 0.046, zf: 0.048 },
  { y: -0.208, rx: 0.036, zf: 0.038 },
];

/**
 * Androide no estilo das garotas reploides de Mega Man: o mesmo esqueleto do manequim
 * (anima igual), corpo num traje escuro e armadura rígida presa às articulações.
 * A mão direita vira arma (`braco`: canhão, mísseis, granadas ou metralhadora).
 * @returns {ReturnType<typeof criarManequimLowPoly> & { braco: ReturnType<typeof criarBracoArmas> }}
 */
export function criarAndroideLowPoly() {
  const base = criarManequimLowPoly({ detalhesPele: false, expressao: "determinada" });
  const { articulacoes, modelo, disposaveis } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(23);

  vestirTraje(base, mat);
  tingirCabelo(base);

  const { adicionar, deAneis, adicionarPrimitiva, faixa } = criarMontador(disposaveis, sorteio);

  const { TORAX, ABDOMEN_ALTO, ABDOMEN_BAIXO, PESCOCO, QUADRIL, CANELA } = SECOES_CORPO;

  /* ---------- cabeça ---------- */
  const cabeca = modelo.Head;
  adicionar(cabeca, deAneis(aneisCapacete()), mat.branco);
  adicionar(cabeca, deAneis(aneisFaixaCapacete()), mat.azul);
  const yGema = CAPACETE.testa + 0.01;
  adicionarPrimitiva(
    cabeca,
    new THREE.OctahedronGeometry(0.013, 0),
    mat.gema,
    [0, yGema, perfilCabecaEm(yGema).zf + CAPACETE.folga + 0.008],
    [0, 0, 0],
    [0.8, 1.25, 0.55],
  );
  for (const lado of [1, -1]) {
    const yFone = 1.488;
    const xFace = perfilCabecaEm(yFone).rx + CAPACETE.folga;
    const espessura = 0.026;
    const x = (xFace + espessura / 2 - 0.004) * lado;
    const giro = [0, 0, Math.PI / 2];
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(0.033, 0.035, espessura, 20), mat.azul, [x, yFone, -0.014], giro);
    const xFora = x + (espessura / 2) * lado;
    adicionarPrimitiva(cabeca, new THREE.TorusGeometry(0.021, 0.0035, 8, 24), mat.energia, [xFora, yFone, -0.014], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(0.014, 0.014, 0.004, 16), mat.branco, [xFora, yFone, -0.014], giro);
    adicionarPrimitiva(
      cabeca,
      new THREE.BoxGeometry(0.007, 0.085, 0.03),
      mat.azul,
      [x, yFone + 0.055, -0.05],
      [-0.75, 0, 0.12 * lado],
    );
  }
  const geoRabo = malhaDeAneis(aneisRaboDeCavalo(), {
    cor: COR_CABELO_ORIGINAL,
    sorteio,
    variacao: 0.07,
    fios: { listras: 6 },
  });
  const rabo = new THREE.Mesh(suavizarGeometria(geoRabo, ANGULO_DOBRA_CABELO), base.materialCabelo);
  geoRabo.dispose();
  rabo.castShadow = true;
  rabo.receiveShadow = true;
  cabeca.add(rabo);
  disposaveis.push(rabo.geometry);
  const [, presilha] = RABO_DE_CAVALO;
  adicionarPrimitiva(
    cabeca,
    new THREE.TorusGeometry(presilha.r * 1.02, 0.008, 8, 18),
    mat.azul,
    presilha.p,
    [-0.4, 0, 0],
    [1.1, 0.85, 1],
  );

  faixa(modelo.Neck, PESCOCO, 1.402, 1.394, 0.005, mat.juntas, 12);
  faixa(modelo.Neck, PESCOCO, 1.384, 1.376, 0.006, mat.juntas, 12);

  /* ---------- tronco ---------- */
  const peito = modelo.Spine2;
  adicionar(
    peito,
    deAneis(aneisCasca(TORAX, [[1.35, 0.006], [1.325, 0.009], [1.27, 0.009], [1.21, 0.009], [1.172, 0.008], [1.162, 0.004]])),
    mat.branco,
  );
  const yNucleo = 1.305;
  const sNucleo = secaoEm(TORAX, yNucleo);
  adicionarPrimitiva(
    peito,
    new THREE.CylinderGeometry(0.012, 0.014, 0.008, 18),
    mat.energia,
    [0, yNucleo, sNucleo.cz + sNucleo.zf + 0.011],
    [Math.PI / 2 - 0.25, 0, 0],
  );
  for (const malha of base.seios.malhas) malha.material = mat.branco;

  faixa(modelo.Spine1, ABDOMEN_ALTO, 1.124, 1.116, 0.005, mat.energia);
  faixa(modelo.Spine1, ABDOMEN_ALTO, 1.098, 1.088, 0.004, mat.juntas);

  faixa(modelo.Spine, ABDOMEN_BAIXO, 0.978, 0.95, 0.012, mat.azul);
  const yFivela = 0.964;
  const sFivela = secaoEm(ABDOMEN_BAIXO, yFivela);
  adicionarPrimitiva(
    modelo.Spine,
    new THREE.OctahedronGeometry(0.014, 0),
    mat.gema,
    [0, yFivela, sFivela.cz + sFivela.zf + 0.016],
    [0, 0, 0],
    [1.2, 0.9, 0.5],
  );
  adicionar(
    modelo.Hips,
    deAneis(aneisCasca(QUADRIL, [[0.935, 0.007], [0.905, 0.007], [0.87, 0.007], [0.84, 0.006], [0.818, 0.005]])),
    mat.branco,
  );

  /* ---------- braços ---------- */
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    adicionar(
      articulacoes[`${l}Arm`],
      deAneis(aneisEsfera(0.05, { lados: 14, faixas: 8 })),
      mat.azul,
      [0.006 * lado, -0.004, 0],
    );
    const antebraco = articulacoes[`${l}ForeArm`];
    const luva = espelhar(LUVA, lado);
    adicionar(antebraco, deAneis(luva.map((s) => anelY(s, 14, 2.6))), mat.azul);
    adicionar(antebraco, deAneis([[-0.165, 0.004], [-0.2, 0.004]].map(([y, f]) => anelY(inflar(secaoEm(luva, y), f), 14, 2.6))), mat.branco);
    adicionar(antebraco, deAneis([[-0.104, 0.003], [-0.112, 0.003]].map(([y, f]) => anelY(inflar(secaoEm(luva, y), f), 14, 2.6))), mat.energia);
  }
  const braco = criarBracoArmas({ antebraco: articulacoes.RightForeArm, mao: articulacoes.RightHand, materiais: mat });
  disposaveis.push(...braco.disposaveis);

  /* ---------- pernas ---------- */
  base.grupo.updateMatrixWorld(true);
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    adicionar(
      articulacoes[`${l}Leg`],
      deAneis(aneisEsfera(0.046, { lados: 12, faixas: 6, ez: 0.75, ey: 1.1 })),
      mat.branco,
      [0, 0.008, 0.024],
    );
    const canela = espelhar(CANELA, lado);
    adicionar(modelo[`${l}Leg`], deAneis(aneisCasca(canela, CANO_BOTA, 14, 2.4)), mat.azul);
    adicionar(modelo[`${l}Leg`], deAneis(aneisCasca(canela, [[0.41, 0.02], [0.375, 0.02]], 14, 2.4)), mat.branco);

    const pe = articulacoes[`${l}Foot`];
    const chao = -pe.getWorldPosition(new THREE.Vector3()).y;
    adicionar(pe, deAneis(BOTA.map((s) => anelPe(s, chao))), mat.azul);
    adicionar(modelo[`${l}ToeBase`], deAneis(BICO_BOTA.map((s) => anelPe(s, chao))), mat.azul);
  }

  base.grupo.name = "androide-lowpoly";
  return { ...base, braco };
}

/**
 * O penteado do manequim não cabe no capacete: some, e no lugar sai um rabo de cavalo pela nuca.
 * A cor do material multiplica a cor pintada nos fios, então o tingimento é a razão entre as duas.
 */
function tingirCabelo(base) {
  base.grupo.traverse((o) => {
    if (o.isMesh && o.material === base.materialCabelo) o.visible = false;
  });
  const alvo = new THREE.Color(CORES.cabelo);
  base.materialCabelo.color.setRGB(
    alvo.r / COR_CABELO_ORIGINAL.r,
    alvo.g / COR_CABELO_ORIGINAL.g,
    alvo.b / COR_CABELO_ORIGINAL.b,
  );
}
