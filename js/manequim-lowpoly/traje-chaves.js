/**
 * Roupa do Chaves: camiseta branca de manga curta, calça jeans escura e tênis branco.
 * As peças seguem as seções do corpo masculino e ficam presas às mesmas articulações.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { anelY, criarSorteio, malhaDeAneis, suavizarGeometria } from "./geometria.js";
import { anelPe, espelhar } from "./malha-manequim.js";
import { FORMA_MASCULINA } from "./malha-manequim-homem.js";

const { TORAX, ABDOMEN_ALTO, ABDOMEN_BAIXO, QUADRIL, COXA, CANELA, BRACO } = FORMA_MASCULINA.secoes;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const CORES_TRAJE = {
  camiseta: 0xf4f1ea,
  gola: 0xe8e4da,
  jeans: 0x1c3348,
  costura: 0x2a4a66,
  tenis: 0xf3f1ec,
  sola: 0xb7b1a6,
  cadarco: 0xe8e4dc,
};

const LADOS_TRONCO = 18;
const LADOS_MEMBRO = 14;
const FOLGA_CAMISETA = 0.016;
const FOLGA_JEANS = 0.016;
const CHAO_PE = -0.088;

function inflar(secao, folga) {
  return {
    ...secao,
    rx: secao.rx + folga,
    zf: secao.zf + folga,
    zb: (secao.zb ?? secao.zf) + folga,
  };
}

function geoDeSecoes(secoes, lados, folga, cor, sorteio, extra = {}) {
  const aneis = secoes.map((s) => anelY(inflar(s, folga), lados));
  return malhaDeAneis(aneis, { cor: new THREE.Color(cor), sorteio, variacao: 0.035, ...extra });
}

function juntar(geos) {
  if (geos.length === 1) return geos[0];
  const lista = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    n.deleteAttribute("uv");
    return n;
  });
  const geo = mergeGeometries(lista);
  for (const g of lista) g.dispose();
  return geo;
}

function malhaLisa(geo, material, nome) {
  const lisa = suavizarGeometria(geo);
  geo.dispose();
  const malha = new THREE.Mesh(lisa, material);
  malha.name = nome;
  malha.castShadow = true;
  malha.receiveShadow = true;
  return malha;
}

function anexar(base, pai, geo, material, nome) {
  const malha = malhaLisa(geo, material, nome);
  pai.add(malha);
  base.disposaveis.push(malha.geometry);
  return malha;
}

function malhasPele(no, materialPele) {
  return no.children.filter((o) => o.isMesh && o.material === materialPele);
}

function criarMateriais(base) {
  const mat = (cor, extra = {}) => new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.72,
    metalness: 0,
    side: THREE.DoubleSide,
    ...extra,
  });
  const materiais = {
    camiseta: mat(CORES_TRAJE.camiseta, { roughness: 0.78 }),
    jeans: mat(CORES_TRAJE.jeans, { roughness: 0.88 }),
    tenis: mat(CORES_TRAJE.tenis, { roughness: 0.52 }),
    sola: mat(CORES_TRAJE.sola, { roughness: 0.92 }),
  };
  base.disposaveis.push(...Object.values(materiais));
  return materiais;
}

function gola(cor, sorteio) {
  const secoes = [
    { y: 1.392, rx: 0.05, zf: 0.05, zb: 0.048, cz: -0.01 },
    { y: 1.372, rx: 0.056, zf: 0.054, zb: 0.052, cz: -0.01 },
    { y: 1.352, rx: 0.062, zf: 0.058, zb: 0.054, cz: -0.012 },
  ];
  return geoDeSecoes(secoes, 16, 0.004, cor, sorteio);
}

function barraCamiseta(cor, sorteio) {
  const secoes = [
    { y: 0.988, rx: 0.132, zf: 0.084, zb: 0.1 },
    { y: 0.96, rx: 0.136, zf: 0.088, zb: 0.106 },
    { y: 0.932, rx: 0.136, zf: 0.086, zb: 0.108 },
    { y: 0.908, rx: 0.134, zf: 0.084, zb: 0.106 },
  ];
  return geoDeSecoes(secoes, LADOS_TRONCO, 0.004, cor, sorteio);
}

function punhoManga(lado, cor, sorteio) {
  const secoes = espelhar([
    { y: -0.168, rx: 0.04, zf: 0.044 },
    { y: -0.188, rx: 0.042, zf: 0.046 },
    { y: -0.204, rx: 0.04, zf: 0.044 },
  ], lado);
  return geoDeSecoes(secoes, 12, 0.003, cor, sorteio);
}

function cinturaJeans(cor, sorteio) {
  const secoes = [
    { y: 1.028, rx: 0.118, zf: 0.07, zb: 0.074 },
    { y: 1.012, rx: 0.122, zf: 0.074, zb: 0.08 },
    { y: 0.996, rx: 0.124, zf: 0.076, zb: 0.084 },
  ];
  return geoDeSecoes(secoes, LADOS_TRONCO, 0.006, cor, sorteio);
}

function bolsoTras(lado, cor, sorteio) {
  const x = 0.055 * lado;
  const aneis = [0.0, 0.012, 0.024].map((t) => {
    const y = 0.93 - t * 1.6;
    return [
      new THREE.Vector3(x - 0.028, y, -0.09 - t * 0.004),
      new THREE.Vector3(x + 0.028, y, -0.09 - t * 0.004),
      new THREE.Vector3(x + 0.026, y - 0.002, -0.078),
      new THREE.Vector3(x - 0.026, y - 0.002, -0.078),
    ];
  });
  return malhaDeAneis(aneis, { cor: new THREE.Color(cor), sorteio, variacao: 0.03 });
}

function cadarco(lado, z, y, sorteio) {
  return malhaDeAneis(
    [
      [V(-0.02 * lado, y, z - 0.004), V(0.02 * lado, y, z - 0.004), V(0.02 * lado, y, z + 0.004), V(-0.02 * lado, y, z + 0.004)],
      [V(-0.018 * lado, y + 0.006, z - 0.004), V(0.018 * lado, y + 0.006, z - 0.004), V(0.018 * lado, y + 0.006, z + 0.004), V(-0.018 * lado, y + 0.006, z + 0.004)],
    ],
    { cor: new THREE.Color(CORES_TRAJE.cadarco), sorteio, variacao: 0.02 },
  );
}

function tenisDoPe(lado, mats, sorteio) {
  const solaAneis = [];
  const corpoAneis = [];
  const secoes = [
    { z: -0.076, w: 0.036, h: 0.1 },
    { z: -0.05, w: 0.044, h: 0.112 },
    { z: -0.014, w: 0.048, h: 0.1 },
    { z: 0.024, w: 0.05, h: 0.07 },
    { z: 0.064, w: 0.052, h: 0.054 },
    { z: 0.106, w: 0.054, h: 0.042 },
    { z: 0.146, w: 0.05, h: 0.034 },
    { z: 0.178, w: 0.038, h: 0.026 },
    { z: 0.2, w: 0.022, h: 0.016 },
  ];
  for (const s of secoes) {
    solaAneis.push(anelPe({ z: s.z, w: s.w + 0.007, h: 0.022 }, CHAO_PE - 0.008));
    corpoAneis.push(anelPe({ z: s.z, w: s.w, h: s.h }, CHAO_PE + 0.01));
  }
  const sola = malhaDeAneis(solaAneis, { cor: new THREE.Color(CORES_TRAJE.sola), sorteio, variacao: 0.03 });
  const corpo = malhaDeAneis(corpoAneis, { cor: new THREE.Color(CORES_TRAJE.tenis), sorteio, variacao: 0.03 });
  const lingueta = malhaDeAneis(
    [
      [V(-0.018 * lado, 0.036, 0.012), V(0.018 * lado, 0.036, 0.012), V(0.016 * lado, 0.04, 0.078), V(-0.016 * lado, 0.04, 0.078)],
      [V(-0.016 * lado, 0.062, 0.01), V(0.016 * lado, 0.062, 0.01), V(0.014 * lado, 0.066, 0.076), V(-0.014 * lado, 0.066, 0.076)],
    ],
    { cor: new THREE.Color(CORES_TRAJE.tenis), sorteio, variacao: 0.02 },
  );
  const lacos = [
    cadarco(lado, 0.028, 0.05, sorteio),
    cadarco(lado, 0.05, 0.046, sorteio),
    cadarco(lado, 0.072, 0.04, sorteio),
  ];
  return { sola, corpo: juntar([corpo, lingueta, ...lacos]) };
}

/**
 * Veste o Chaves e devolve as malhas de cada peça do inventário.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 */
export function criarTrajeChaves(base) {
  const { modelo, articulacoes, materialPele } = base;
  const mats = criarMateriais(base);
  const sorteio = criarSorteio(61);
  const corCamiseta = CORES_TRAJE.camiseta;
  const corJeans = CORES_TRAJE.jeans;

  const camiseta = [];
  camiseta.push(anexar(base, modelo.Spine2, juntar([
    geoDeSecoes(TORAX, LADOS_TRONCO, FOLGA_CAMISETA, corCamiseta, sorteio),
    gola(CORES_TRAJE.gola, sorteio),
  ]), mats.camiseta, "camiseta-chaves-peito"));
  camiseta.push(anexar(base, modelo.Spine1, geoDeSecoes(ABDOMEN_ALTO, LADOS_TRONCO, FOLGA_CAMISETA, corCamiseta, sorteio), mats.camiseta, "camiseta-chaves-abdomen"));
  camiseta.push(anexar(base, modelo.Spine, geoDeSecoes(ABDOMEN_BAIXO, LADOS_TRONCO, FOLGA_CAMISETA + 0.008, corCamiseta, sorteio), mats.camiseta, "camiseta-chaves-cintura"));
  camiseta.push(anexar(base, modelo.Hips, barraCamiseta(corCamiseta, sorteio), mats.camiseta, "camiseta-chaves-barra"));

  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    camiseta.push(anexar(
      base,
      articulacoes[`${l}Arm`],
      juntar([
        geoDeSecoes(espelhar(BRACO, lado), LADOS_MEMBRO, 0.008, corCamiseta, sorteio),
        punhoManga(lado, corCamiseta, sorteio),
      ]),
      mats.camiseta,
      `camiseta-chaves-manga-${l.toLowerCase()}`,
    ));
  }

  const jeans = [];
  jeans.push(anexar(base, modelo.Hips, juntar([
    geoDeSecoes(QUADRIL, LADOS_TRONCO, FOLGA_JEANS, corJeans, sorteio),
    cinturaJeans(CORES_TRAJE.costura, sorteio),
    bolsoTras(1, corJeans, sorteio),
    bolsoTras(-1, corJeans, sorteio),
  ]), mats.jeans, "calca-chaves-quadril"));
  jeans.push(anexar(base, modelo.Spine, geoDeSecoes(ABDOMEN_BAIXO.slice(-2), LADOS_TRONCO, FOLGA_JEANS - 0.002, corJeans, sorteio), mats.jeans, "calca-chaves-cos"));

  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
      const coxa = [
      { y: 0.93, cx: 0.09, rx: 0.078, zf: 0.078, zb: 0.09, inclX: 0.4 },
      ...COXA,
      { y: 0.455, cx: 0.064, rx: 0.058, zf: 0.06, zb: 0.056, cz: -0.02 },
    ];
    const canela = [
      { y: 0.5, cx: 0.064, rx: 0.056, zf: 0.056, zb: 0.058, cz: -0.02 },
      ...CANELA,
      { y: 0.102, cx: 0.058, rx: 0.04, zf: 0.042, zb: 0.042, cz: -0.044 },
    ];
    jeans.push(anexar(base, modelo[`${l}UpLeg`], geoDeSecoes(espelhar(coxa, lado), LADOS_MEMBRO, FOLGA_JEANS, corJeans, sorteio), mats.jeans, `calca-chaves-coxa-${l.toLowerCase()}`));
    jeans.push(anexar(base, modelo[`${l}Leg`], geoDeSecoes(espelhar(canela, lado), LADOS_MEMBRO, FOLGA_JEANS - 0.002, corJeans, sorteio), mats.jeans, `calca-chaves-canela-${l.toLowerCase()}`));
  }

  const tenis = [];
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const pecas = tenisDoPe(lado, mats, sorteio);
    tenis.push(anexar(base, articulacoes[`${l}Foot`], pecas.sola, mats.sola, `tenis-chaves-sola-${l.toLowerCase()}`));
    tenis.push(anexar(base, articulacoes[`${l}Foot`], pecas.corpo, mats.tenis, `tenis-chaves-${l.toLowerCase()}`));
  }

  const pele = {
    camiseta: [
      ...malhasPele(modelo.Spine, materialPele),
      ...malhasPele(modelo.Spine1, materialPele),
      ...malhasPele(modelo.Spine2, materialPele),
      ...malhasPele(articulacoes.LeftArm, materialPele),
      ...malhasPele(articulacoes.RightArm, materialPele),
    ],
    jeans: [
      ...malhasPele(modelo.Hips, materialPele),
      ...malhasPele(modelo.LeftUpLeg, materialPele),
      ...malhasPele(modelo.RightUpLeg, materialPele),
      ...malhasPele(modelo.LeftLeg, materialPele),
      ...malhasPele(modelo.RightLeg, materialPele),
      ...malhasPele(articulacoes.LeftLeg, materialPele),
      ...malhasPele(articulacoes.RightLeg, materialPele),
    ],
    tenis: [
      ...malhasPele(articulacoes.LeftFoot, materialPele),
      ...malhasPele(articulacoes.RightFoot, materialPele),
      ...malhasPele(modelo.LeftToeBase, materialPele),
      ...malhasPele(modelo.RightToeBase, materialPele),
    ],
  };

  const estado = { camiseta: true, jeans: true, tenis: true };
  const aplicarPele = () => {
    for (const m of pele.camiseta) m.visible = !estado.camiseta;
    for (const m of pele.jeans) m.visible = !estado.jeans;
    for (const m of pele.tenis) m.visible = !estado.tenis;
  };
  aplicarPele();

  return {
    malhas: {
      "camiseta-chaves": camiseta,
      "calca-chaves": jeans,
      "tenis-chaves": tenis,
    },
    vestir(id, vestida) {
      if (id === "camiseta-chaves") estado.camiseta = vestida;
      if (id === "calca-chaves") estado.jeans = vestida;
      if (id === "tenis-chaves") estado.tenis = vestida;
      aplicarPele();
    },
  };
}
