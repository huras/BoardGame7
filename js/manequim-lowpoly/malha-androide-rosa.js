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
import { criarFonesComMicrofone } from "./acessorios-cabeca.js";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarBracoArmas } from "./braco-armas.js";
import { criarCalota, criarFranja } from "./cabelo.js";
import { criarCabeloFisico, raioPorTrechos, tuboDeCabelo } from "./cabelo-mechas.js";
import { SECOES_CORPO, anelPe, criarManequimLowPoly, espelhar } from "./malha-manequim.js";

/** Paleta: armadura branca com recortes rosa, luzes rosa e juntas lilás. */
const CORES = {
  branco: 0xf5f6f9,
  rosa: 0xf08ab8,
  juntas: 0x8d6f8c,
  energia: 0xff5fa8,
  cabelo: 0xf7a6c9,
  /** Pele clara de boneca. */
  pele: 0xfff0e8,
};

/** Olhos azuis e sobrancelhas rosa no rosto expressivo. */
const CORES_ROSTO = {
  irisEscura: "#0b2250",
  irisMedia: "#1f5fb8",
  irisClara: "#7cc4ff",
  contornoIris: "#0a1a3c",
  sobrancelha: "#d0638f",
};

/** Volume da calota do penteado (a tiara passa por cima dela). */
const VOLUME_CALOTA = 1.06;

/**
 * Maria-chiquinha esquerda (x positivo): sai do alto da cabeça, abre para fora e cai até a coxa.
 * O espelho dá a direita.
 */
const MARIA_CHIQUINHA = [
  [0.095, 1.626, -0.046],
  [0.15, 1.655, -0.07],
  [0.215, 1.61, -0.088],
  [0.25, 1.49, -0.09],
  [0.265, 1.33, -0.08],
  [0.258, 1.15, -0.07],
  [0.24, 0.98, -0.06],
  [0.228, 0.85, -0.05],
];

/** Raio da maria-chiquinha ao longo do caminho: fina no laço, cheia no meio, pontuda no fim. */
const raioChiquinha = raioPorTrechos([
  [0, 0.028],
  [0.1, 0.04],
  [0.28, 0.068],
  [0.5, 0.074],
  [0.75, 0.056],
  [0.92, 0.03],
  [1, 0.006],
]);

const FISICA_CHIQUINHA = {
  gravidade: new THREE.Vector3(0, -5, 0),
  amortecimento: 0.9,
  rigidezRaiz: 0.5,
  rigidezPonta: 0.08,
  rigidezHorizontal: 0.6,
};

/** Manopla do antebraço (espaço da articulação), mais cheia que a da androide prateada. */
const MANOPLA = [
  { y: -0.03, rx: 0.031, zf: 0.033 },
  { y: -0.07, rx: 0.038, zf: 0.04 },
  { y: -0.15, rx: 0.041, zf: 0.043 },
  { y: -0.186, rx: 0.038, zf: 0.04 },
  { y: -0.2, rx: 0.032, zf: 0.034 },
];

/** Cano da bota sobre a canela: altura e folga, redondo e largo embaixo. */
const CANO_BOTA = [
  [0.425, 0.018],
  [0.4, 0.024],
  [0.33, 0.028],
  [0.25, 0.033],
  [0.17, 0.038],
  [0.12, 0.042],
  [0.094, 0.04],
];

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

/** Plataforma rosa por baixo da bota: mais larga e alta que uma sola comum. */
const plataforma = (trecho) => trecho.map((s) => ({ z: s.z, w: s.w + 0.006, h: 0.036 }));

function criarMateriais() {
  const padrao = (cor, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.32, metalness: 0.05, ...extra });
  return {
    traje: criarMaterialCircuito({
      cor: CORES.branco,
      corLinha: CORES.energia,
      corPainel: CORES.rosa,
      paineis: true,
      trilhas: false,
      intensidade: 0.45,
      roughness: 0.34,
      metalness: 0.05,
    }),
    branco: padrao(CORES.branco, { roughness: 0.28 }),
    rosa: padrao(CORES.rosa),
    juntas: padrao(CORES.juntas, { roughness: 0.35, metalness: 0.2 }),
    luva: padrao(CORES.branco, { roughness: 0.4 }),
    energia: padrao(0x3a0a22, { emissive: CORES.energia, emissiveIntensity: 1.8, roughness: 0.35, metalness: 0 }),
  };
}

/**
 * Androide médica rosa e branca: o mesmo esqueleto do manequim com o rosto à mostra (olhos azuis),
 * maria-chiquinhas grandes com física, fones com microfone, cruz rosa no peito e nas costas e
 * botas com plataforma. A mão direita vira arma (`braco`), como nas outras androides.
 * @returns {ReturnType<typeof criarManequimLowPoly> & {
 *   braco: ReturnType<typeof criarBracoArmas>,
 *   cabelo: ReturnType<typeof criarCabeloFisico>,
 * }}
 */
export function criarAndroideRosa() {
  const base = criarManequimLowPoly({ detalhesPele: false, coresRosto: CORES_ROSTO, expressao: "fofa", escalaGluteo: 1.28 });
  const { articulacoes, modelo, disposaveis } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(57);
  const montador = criarMontador(disposaveis, sorteio);
  const { adicionar, deAneis, adicionarPrimitiva, faixa } = montador;

  vestirTraje(base, mat);
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.12, tinta: 0.35, brilho: 0.4, corBrilho: [1, 0.92, 0.96] });
  tingirPele(base, CORES.pele);

  const { TORAX, PESCOCO, QUADRIL, CANELA } = SECOES_CORPO;
  const cabeca = modelo.Head;

  /* ---------- fones, tiara e microfone ---------- */
  criarFonesComMicrofone(montador, cabeca, {
    concha: mat.branco,
    miolo: mat.rosa,
    luz: mat.energia,
    centro: mat.branco,
    tiara: mat.branco,
    haste: mat.juntas,
    ponta: mat.energia,
  }, { tiara: { volume: VOLUME_CALOTA } });

  /* ---------- cabelo ---------- */
  const presilhas = [];
  const mechas = [1, -1].map((lado) => {
    const curva = new THREE.CatmullRomCurve3(MARIA_CHIQUINHA.map(([x, y, z]) => new THREE.Vector3(x * lado, y, z)));
    const pontos = curva.getPoints(26);
    presilhas.push({ centro: curva.getPoint(0.035), tangente: curva.getTangent(0.035) });
    return {
      pontos,
      geo: tuboDeCabelo(pontos, raioChiquinha, { sorteio, lados: 14, achatar: 0.72, listras: 10 }),
      soltaDesde: 3,
      nos: 6,
      fisica: FISICA_CHIQUINHA,
      folgaColisao: 0.04,
    };
  });
  for (const { centro, tangente } of presilhas) {
    const presilha = adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(0.036, 0.034, 0.03, 20), mat.branco, centro.toArray());
    presilha.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangente);
    const anel = adicionarPrimitiva(cabeca, new THREE.TorusGeometry(0.036, 0.0045, 8, 24), mat.energia, centro.clone().addScaledVector(tangente, 0.012).toArray());
    anel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangente);
  }

  faixa(modelo.Neck, PESCOCO, 1.404, 1.37, 0.004, mat.branco, 12);
  faixa(modelo.Neck, PESCOCO, 1.38, 1.374, 0.006, mat.rosa, 12);

  /* ---------- tronco: cruz no peito e nas costas, luzes no quadril ---------- */
  const cruz = (pai, ponto, rotacaoY, inclinacao) => {
    const grupo = new THREE.Group();
    grupo.position.copy(ponto);
    grupo.rotation.set(inclinacao, rotacaoY, 0, "YXZ");
    pai.add(grupo);
    adicionarPrimitiva(grupo, new THREE.BoxGeometry(0.056, 0.056, 0.008), mat.rosa, [0, 0, 0]);
    adicionarPrimitiva(grupo, new THREE.BoxGeometry(0.046, 0.046, 0.004), mat.energia, [0, 0, 0.004]);
    adicionarPrimitiva(grupo, new THREE.BoxGeometry(0.034, 0.011, 0.004), mat.branco, [0, 0, 0.007]);
    adicionarPrimitiva(grupo, new THREE.BoxGeometry(0.011, 0.034, 0.004), mat.branco, [0, 0, 0.007]);
  };
  const peito = modelo.Spine2;
  cruz(peito, pontoDoTronco(TORAX, 0, 1.318, 0.004), 0, -0.2);
  cruz(peito, pontoDoTronco(TORAX, 0, 1.27, 0.004, -1), Math.PI, 0);
  faixa(peito, TORAX, 1.366, 1.356, 0.004, mat.rosa, 16);

  const yLuzQuadril = 0.9;
  const sQuadril = secaoEm(QUADRIL, yLuzQuadril);
  for (const lado of [1, -1]) {
    const x = (sQuadril.rx + 0.004) * lado;
    const giro = [0, 0, Math.PI / 2];
    adicionarPrimitiva(modelo.Hips, new THREE.CylinderGeometry(0.026, 0.028, 0.01, 24), mat.branco, [x, yLuzQuadril, sQuadril.cz], giro);
    adicionarPrimitiva(modelo.Hips, new THREE.CylinderGeometry(0.017, 0.017, 0.004, 20), mat.energia, [x + 0.005 * lado, yLuzQuadril, sQuadril.cz], giro);
  }

  /* ---------- braços ---------- */
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const ombro = articulacoes[`${l}Arm`];
    adicionar(ombro, deAneis(aneisEsfera(0.056, { lados: 14, faixas: 8, ey: 0.95 })), mat.branco, [0.008 * lado, -0.002, 0]);
    adicionarPrimitiva(ombro, new THREE.TorusGeometry(0.045, 0.007, 8, 24), mat.rosa, [0.006 * lado, -0.034, 0], [Math.PI / 2, 0, 0]);
    const antebraco = articulacoes[`${l}ForeArm`];
    adicionar(antebraco, deAneis(aneisEsfera(0.029, { lados: 12, faixas: 6 })), mat.rosa);
    const manopla = espelhar(MANOPLA, lado);
    adicionar(antebraco, deAneis(manopla.map((s) => anelY(s, 14, 2.4))), mat.branco);
    adicionar(antebraco, deAneis([[-0.166, 0.006], [-0.198, 0.006]].map(([y, f]) => anelY(inflar(secaoEm(manopla, y), f), 14, 2.4))), mat.rosa);
  }
  const braco = criarBracoArmas({
    antebraco: articulacoes.RightForeArm,
    mao: articulacoes.RightHand,
    materiais: { azul: mat.rosa, branco: mat.branco, juntas: mat.juntas, energia: mat.energia },
  });
  disposaveis.push(...braco.disposaveis);

  /* ---------- pernas ---------- */
  base.grupo.updateMatrixWorld(true);
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    adicionar(
      articulacoes[`${l}Leg`],
      deAneis(aneisEsfera(0.044, { lados: 12, faixas: 6, ez: 0.65, ey: 1.25 })),
      mat.rosa,
      [0, 0.004, 0.032],
    );

    const canela = espelhar(CANELA, lado);
    const pernaModelo = modelo[`${l}Leg`];
    adicionar(pernaModelo, deAneis(aneisCasca(canela, CANO_BOTA, 18, 2.6)), mat.branco);
    adicionar(pernaModelo, deAneis(aneisCasca(canela, [[0.43, 0.026], [0.41, 0.028]], 18, 2.6)), mat.rosa);
    for (const [y, altura] of [[0.3, 0.1], [0.16, 0.05]]) {
      const s = inflar(secaoEm(canela, y), 0.034 + (0.3 - y) * 0.05);
      adicionarPrimitiva(pernaModelo, new THREE.BoxGeometry(0.03, altura, 0.008), mat.rosa, [s.cx, y, s.cz + s.zf]);
    }

    const pe = articulacoes[`${l}Foot`];
    const chao = -pe.getWorldPosition(new THREE.Vector3()).y;
    adicionar(pe, deAneis(BOTA.map((s) => anelPe(s, chao))), mat.branco);
    adicionar(pe, deAneis(plataforma(BOTA).map((s) => anelPe(s, chao))), mat.rosa);
    const dedos = modelo[`${l}ToeBase`];
    adicionar(dedos, deAneis(BICO_BOTA.map((s) => anelPe(s, chao))), mat.branco);
    adicionar(dedos, deAneis(plataforma(BICO_BOTA).map((s) => anelPe(s, chao))), mat.rosa);

    const xTornozelo = 0.05 * lado;
    const yTornozelo = chao + 0.066;
    const giroX = [0, 0, Math.PI / 2];
    adicionarPrimitiva(pe, new THREE.CylinderGeometry(0.027, 0.029, 0.012, 24), mat.branco, [xTornozelo, yTornozelo, -0.022], giroX);
    adicionarPrimitiva(pe, new THREE.TorusGeometry(0.019, 0.0032, 8, 24), mat.rosa, [xTornozelo + 0.006 * lado, yTornozelo, -0.022], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(pe, new THREE.CylinderGeometry(0.012, 0.012, 0.004, 20), mat.energia, [xTornozelo + 0.006 * lado, yTornozelo, -0.022], giroX);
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
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.08 });
    colisores.push({ a: marcador(modelo.Hips, x * 1.3, 0.95, -0.012), b: marcador(modelo.Hips, x * 1.3, 0.84, -0.022), raio: 0.095 });
  }
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.055 });
    colisores.push({ a: articulacoes[`${l}UpLeg`], b: articulacoes[`${l}Leg`], raio: 0.075 });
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
  base.grupo.name = "androide-rosa";
  return { ...base, braco, cabelo };
}
