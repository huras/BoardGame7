import * as THREE from "three";
import { aneisEsfera, anelY, criarSorteio } from "./geometria.js";
import {
  aneisCasca,
  criarMaterialCircuito,
  criarMontador,
  inflar,
  malhaDeLinhas,
  perfilCabecaEm,
  pontoDaSecao,
  pontoDoTronco,
  secaoEm,
  vestirTraje,
} from "./armadura-comum.js";
import { criarBracoArmas } from "./braco-armas.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { SECOES_CORPO, anelPe, criarManequimLowPoly, espelhar } from "./malha-manequim.js";

/** Paleta: metal prateado com recortes azul-marinho e trilhas de energia azuis. */
const CORES = {
  traje: 0xdfe3ea,
  armadura: 0xf2f4f7,
  marinho: 0x2e3d6e,
  juntas: 0x4a5266,
  luva: 0xbcc3ce,
  energia: 0x49a6ff,
  cabelo: 0xf6f8fc,
};

/** Cor pintada nos fios pelo gerador de cabelo, para calcular o tingimento. */
const COR_CABELO_ORIGINAL = new THREE.Color(0x85604c);

/** Visor: da testa até abaixo dos olhos, com a ponta de baixo no meio do rosto. */
const VISOR = { topo: 1.552, base: 1.452, subidaLados: 0.024, abertura: 1.75, folga: 0.022, colunas: 19, linhas: 7 };

/** Cápsula das orelhas: altura, distância do centro e raio. */
const FONE = { y: 1.49, x: 0.133, z: -0.012, raio: 0.032, espessura: 0.028 };

/** Manopla do antebraço (espaço da articulação), mais justa que a luva-canhão da androide azul. */
const MANOPLA = [
  { y: -0.03, rx: 0.03, zf: 0.032 },
  { y: -0.07, rx: 0.035, zf: 0.037 },
  { y: -0.15, rx: 0.037, zf: 0.039 },
  { y: -0.186, rx: 0.035, zf: 0.037 },
  { y: -0.2, rx: 0.031, zf: 0.033 },
];

/** Cano da bota sobre a canela: altura e folga, alargando para baixo (bota grande e quadrada). */
const CANO_BOTA = [
  [0.425, 0.016],
  [0.4, 0.022],
  [0.33, 0.027],
  [0.25, 0.032],
  [0.17, 0.038],
  [0.12, 0.042],
  [0.094, 0.04],
];

/** Bota no espaço do tornozelo, com a sola no chão. */
const BOTA = [
  { z: -0.078, w: 0.036, h: 0.08 },
  { z: -0.066, w: 0.047, h: 0.112 },
  { z: -0.025, w: 0.052, h: 0.118 },
  { z: 0.015, w: 0.053, h: 0.1 },
  { z: 0.055, w: 0.054, h: 0.078 },
  { z: 0.088, w: 0.055, h: 0.062 },
  { z: 0.1, w: 0.055, h: 0.058 },
];

const BICO_BOTA = [
  { z: 0.096, w: 0.055, h: 0.058 },
  { z: 0.128, w: 0.052, h: 0.05 },
  { z: 0.154, w: 0.044, h: 0.037 },
  { z: 0.168, w: 0.03, h: 0.024 },
];

/** Sola escura por baixo da bota: um pouco mais larga e baixa. */
const sola = (trecho) => trecho.map((s) => ({ z: s.z, w: s.w + 0.005, h: 0.024 }));

/** Meia largura da sola no meio do pé, onde ficam os frisos de luz. */
const LARGURA_SOLA = 0.0585;

/** Placa hexagonal do peito: vértices (x, y) sobre o tórax. */
const HEXAGONO_PEITO = [
  [-0.03, 1.342],
  [0.03, 1.342],
  [0.054, 1.31],
  [0.03, 1.278],
  [-0.03, 1.278],
  [-0.054, 1.31],
];

function criarMateriais() {
  const padrao = (cor, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.28, metalness: 0.12, ...extra });
  return {
    traje: criarMaterialCircuito({ cor: CORES.traje, corLinha: CORES.energia, corPainel: CORES.marinho, paineis: true }),
    armadura: criarMaterialCircuito({ cor: CORES.armadura, corLinha: CORES.energia, roughness: 0.24 }),
    liso: padrao(CORES.armadura, { roughness: 0.22 }),
    marinho: padrao(CORES.marinho, { roughness: 0.4 }),
    juntas: padrao(CORES.juntas, { roughness: 0.35, metalness: 0.45 }),
    luva: padrao(CORES.luva),
    energia: padrao(0x0a1f3a, { emissive: CORES.energia, emissiveIntensity: 2.4, roughness: 0.4, metalness: 0 }),
    visor: padrao(0x0b1d48, {
      emissive: 0x2a78ff,
      emissiveIntensity: 1.5,
      roughness: 0.12,
      transparent: true,
      opacity: 0.93,
      side: THREE.DoubleSide,
    }),
  };
}

/** Seção da cabeça em `y` no mesmo formato da malha da cabeça, inflada por `folga`. */
function secaoCabeca(y, folga) {
  const { rx, zf, zb } = perfilCabecaEm(y);
  const centro = Math.max(Math.min(0.02, (zf + zb) / 2 + 0.03), (zf + zb) / 2);
  return { y, rx: rx + folga, zf: zf - centro + folga, zb: centro - zb + folga, cz: centro };
}

/** Linhas do visor, de cima para baixo; cada linha vai de um lado do rosto ao outro. */
function linhasVisor() {
  const { topo, base, subidaLados, abertura, folga, colunas, linhas } = VISOR;
  const resultado = [];
  for (let i = 0; i < linhas; i += 1) {
    const t = i / (linhas - 1);
    const linha = [];
    for (let k = 0; k < colunas; k += 1) {
      const ang = THREE.MathUtils.lerp(-abertura, abertura, k / (colunas - 1));
      const lado = Math.abs(ang) / abertura;
      const y = THREE.MathUtils.lerp(topo - 0.01 * lado, base + subidaLados * lado ** 1.2, t);
      const nariz = 0.012 * Math.exp(-((ang / 0.4) ** 2)) * THREE.MathUtils.smoothstep(y, 1.5, 1.465);
      linha.push(pontoDaSecao(secaoCabeca(y, folga + nariz), ang, 2.3));
    }
    resultado.push(linha);
  }
  return resultado;
}

/** Aleta alta da orelha: lâmina que sobe e varre para trás (forma no plano: x = para trás, y = para cima). */
function geometriaAleta() {
  const forma = new THREE.Shape();
  forma.moveTo(-0.02, 0);
  forma.lineTo(0.024, 0);
  forma.lineTo(0.078, 0.176);
  forma.lineTo(0.064, 0.182);
  forma.lineTo(-0.006, 0.05);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.0035);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Androide prateada: o mesmo esqueleto do manequim, traje de metal com trilhas de circuito
 * acesas e recortes azul-marinho, visor azul, cabelo longo com física e botas grandes.
 * A mão direita vira arma (`braco`), como na androide azul. A fábrica não sabe nada de
 * jogador: o mesmo corpo serve para um inimigo.
 * @returns {ReturnType<typeof criarManequimLowPoly> & {
 *   braco: ReturnType<typeof criarBracoArmas>,
 *   cabelo: ReturnType<typeof criarCabeloFisico>,
 * }}
 */
export function criarAndroidePrata() {
  const base = criarManequimLowPoly({ detalhesPele: false, expressao: "neutra", escalaSeio: 0.32, escalaGluteo: 0.86 });
  const { articulacoes, modelo, disposaveis } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(41);
  const { adicionar, deAneis, adicionarPrimitiva, faixa, linha } = criarMontador(disposaveis, sorteio);

  vestirTraje(base, mat);
  cobrirCabeca(base, mat);
  tingirCabelo(base);

  const { TORAX, PESCOCO, CANELA } = SECOES_CORPO;

  /* ---------- cabeça ---------- */
  const cabeca = modelo.Head;
  const visor = linhasVisor();
  adicionar(cabeca, malhaDeLinhas(visor), mat.visor);
  for (const borda of [visor[0], visor[visor.length - 1]]) {
    adicionarPrimitiva(cabeca, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(borda), 36, 0.0032, 6), mat.liso, [0, 0, 0]);
  }
  for (const lado of [1, -1]) {
    const x = FONE.x * lado;
    const giro = [0, 0, Math.PI / 2];
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(FONE.raio, FONE.raio * 1.08, FONE.espessura, 20), mat.liso, [x, FONE.y, FONE.z], giro);
    const xFora = x + (FONE.espessura / 2) * lado;
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(0.022, 0.022, 0.004, 20), mat.marinho, [xFora, FONE.y, FONE.z], giro);
    adicionarPrimitiva(cabeca, new THREE.TorusGeometry(0.02, 0.0035, 8, 24), mat.energia, [xFora + 0.001 * lado, FONE.y, FONE.z], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(0.009, 0.009, 0.006, 16), mat.energia, [xFora, FONE.y, FONE.z], giro);
    const aleta = adicionarPrimitiva(cabeca, geometriaAleta(), mat.armadura, [x - 0.004 * lado, FONE.y + FONE.raio * 0.6, FONE.z + 0.006]);
    aleta.rotation.z = -0.16 * lado;
  }

  adicionar(modelo.Neck, deAneis(aneisCasca(PESCOCO, [[1.404, 0.003], [1.37, 0.004]], 12)), mat.marinho);
  faixa(modelo.Neck, PESCOCO, 1.392, 1.386, 0.006, mat.energia, 12);

  /* ---------- tronco ---------- */
  const peito = modelo.Spine2;
  const cantos = HEXAGONO_PEITO.map(([x, y]) => pontoDoTronco(TORAX, x, y, 0.004));
  cantos.forEach((a, i) => linha(peito, a, cantos[(i + 1) % cantos.length], 0.0028, mat.energia));
  const centroPeito = pontoDoTronco(TORAX, 0, 1.31, 0.006);
  adicionarPrimitiva(peito, new THREE.CylinderGeometry(0.011, 0.012, 0.006, 6), mat.energia, centroPeito.toArray(), [Math.PI / 2 - 0.2, 0, 0]);
  faixa(peito, TORAX, 1.366, 1.356, 0.004, mat.marinho, 16);

  /* ---------- braços ---------- */
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    adicionar(
      articulacoes[`${l}Arm`],
      deAneis(aneisEsfera(0.054, { lados: 14, faixas: 8, ey: 0.9 })),
      mat.armadura,
      [0.008 * lado, -0.002, 0],
    );
    const antebraco = articulacoes[`${l}ForeArm`];
    adicionar(antebraco, deAneis(aneisEsfera(0.03, { lados: 12, faixas: 6 })), mat.marinho);
    const manopla = espelhar(MANOPLA, lado);
    adicionar(antebraco, deAneis(manopla.map((s) => anelY(s, 14, 2.6))), mat.armadura);
    adicionar(antebraco, deAneis([[-0.172, 0.007], [-0.198, 0.007]].map(([y, f]) => anelY(inflar(secaoEm(manopla, y), f), 14, 2.6))), mat.juntas);
    adicionar(antebraco, deAneis([[-0.158, 0.003], [-0.164, 0.003]].map(([y, f]) => anelY(inflar(secaoEm(manopla, y), f), 14, 2.6))), mat.energia);
  }
  const braco = criarBracoArmas({
    antebraco: articulacoes.RightForeArm,
    mao: articulacoes.RightHand,
    materiais: { azul: mat.marinho, branco: mat.armadura, juntas: mat.juntas, energia: mat.energia },
  });
  disposaveis.push(...braco.disposaveis);

  /* ---------- pernas ---------- */
  base.grupo.updateMatrixWorld(true);
  const joelheira = new THREE.CylinderGeometry(0.04, 0.044, 0.02, 6).rotateX(Math.PI / 2);
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    adicionarPrimitiva(articulacoes[`${l}Leg`], joelheira.clone(), mat.armadura, [0, -0.004, 0.05]);
    adicionarPrimitiva(articulacoes[`${l}Leg`], new THREE.CylinderGeometry(0.012, 0.012, 0.004, 6).rotateX(Math.PI / 2), mat.energia, [0, -0.004, 0.061]);

    const canela = espelhar(CANELA, lado);
    adicionar(modelo[`${l}Leg`], deAneis(aneisCasca(canela, CANO_BOTA, 16, 3.2)), mat.armadura);
    adicionar(modelo[`${l}Leg`], deAneis(aneisCasca(canela, [[0.432, 0.024], [0.41, 0.026]], 16, 3.2)), mat.marinho);

    const pe = articulacoes[`${l}Foot`];
    const chao = -pe.getWorldPosition(new THREE.Vector3()).y;
    adicionar(pe, deAneis(BOTA.map((s) => anelPe(s, chao))), mat.armadura);
    adicionar(pe, deAneis(sola(BOTA).map((s) => anelPe(s, chao))), mat.juntas);
    const dedos = modelo[`${l}ToeBase`];
    adicionar(dedos, deAneis(BICO_BOTA.map((s) => anelPe(s, chao))), mat.armadura);
    adicionar(dedos, deAneis(sola(BICO_BOTA).map((s) => anelPe(s, chao))), mat.juntas);

    const xTornozelo = 0.05 * lado;
    const yTornozelo = chao + 0.062;
    const giroX = [0, 0, Math.PI / 2];
    adicionarPrimitiva(pe, new THREE.CylinderGeometry(0.026, 0.028, 0.012, 20), mat.marinho, [xTornozelo, yTornozelo, -0.022], giroX);
    adicionarPrimitiva(pe, new THREE.TorusGeometry(0.018, 0.003, 8, 24), mat.energia, [xTornozelo + 0.006 * lado, yTornozelo, -0.022], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(pe, new THREE.CylinderGeometry(0.008, 0.008, 0.004, 16), mat.energia, [xTornozelo + 0.006 * lado, yTornozelo, -0.022], giroX);
    for (const ladoSola of [1, -1]) {
      for (const z of [-0.035, 0.035]) {
        adicionarPrimitiva(pe, new THREE.BoxGeometry(0.003, 0.006, 0.03), mat.energia, [LARGURA_SOLA * ladoSola, chao + 0.011, z]);
      }
    }
  }
  joelheira.dispose();

  /* ---------- cabelo ---------- */
  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  for (const x of [-0.045, 0.045]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.08 });
    colisores.push({ a: marcador(modelo.Hips, x * 1.3, 0.95, -0.012), b: marcador(modelo.Hips, x * 1.3, 0.84, -0.022), raio: 0.095 });
  }
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });
  }
  const cabelo = criarCabeloFisico({ cabeca, material: base.materialCabelo, sorteio, colisores });
  disposaveis.push(...cabelo.disposaveis);

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "androide-prata";
  return { ...base, braco, cabelo };
}

/** Cabeça vira máscara lisa: rosto expressivo e penteado do manequim somem (o visor e o cabelo novo entram). */
function cobrirCabeca(base, mat) {
  base.rosto.grupo.visible = false;
  base.articulacoes.Head.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material === base.materialPele) o.material = mat.liso;
    else if (o.material === base.materialCabelo) o.visible = false;
  });
}

/**
 * A cor do material multiplica a cor pintada nos fios, então o tingimento é a razão entre as duas.
 * Cabelo prateado: raiz quase sem escurecer e brilho frio.
 */
function tingirCabelo(base) {
  const alvo = new THREE.Color(CORES.cabelo);
  base.materialCabelo.color.setRGB(
    alvo.r / COR_CABELO_ORIGINAL.r,
    alvo.g / COR_CABELO_ORIGINAL.g,
    alvo.b / COR_CABELO_ORIGINAL.b,
  );
  const uniformes = base.materialCabelo.userData.uniformes;
  if (!uniformes) return;
  uniformes.uRaiz.value = 0.18;
  uniformes.uTinta.value = 0.35;
  uniformes.uBrilho.value = 0.45;
  uniformes.uCorBrilho.value.setRGB(0.88, 0.94, 1);
}
