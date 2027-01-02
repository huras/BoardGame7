/** Chaves, o protagonista: jovem de cabelo ondulado, camiseta branca, jeans e tênis. */
import * as THREE from "three";
import { esconderPenteado, tingirCabelo } from "./aparencia.js";
import { criarCabeloChaves } from "./cabelo-chaves.js";
import { criarManequimLowPoly } from "./malha-manequim.js";
import { FORMA_MASCULINA } from "./malha-manequim-homem.js";
import { criarTrajeChaves } from "./traje-chaves.js";

const COR_PELE = new THREE.Color(0xc9a07e);
const COR_JUNTA = new THREE.Color(0xb88e70);
const COR_CABELO = 0x2a1c14;

const CORES_ROSTO = {
  esclera: "#f2eee6",
  irisEscura: "#2a1a10",
  irisMedia: "#5a3820",
  irisClara: "#8a5a34",
  contornoIris: "#140c08",
  cilios: "#1a120c",
  sobrancelha: "#2c1c14",
  labio: "#8a4a40",
  contornoBoca: "#5c2c26",
};

/** Silhueta um pouco mais esguia que o manequim, próxima das artes do protagonista. */
const FORMA_CHAVES = {
  ...FORMA_MASCULINA,
  nome: "chaves",
  corPele: COR_PELE,
  corJunta: COR_JUNTA,
  coresRosto: CORES_ROSTO,
  tracoRosto: { espessuraSobrancelha: 1.55, asaCilio: 0.28, arcoSobrancelha: 0.002 },
};

/** Chaves com o traje casual das artes e o cabelo bagunçado. */
export function criarChaves() {
  const base = criarManequimLowPoly({
    detalhesPele: true,
    coresRosto: CORES_ROSTO,
    tracoRosto: FORMA_CHAVES.tracoRosto,
    expressao: "confiante",
    forma: FORMA_CHAVES,
  });
  base.materialPele.roughness = 0.56;
  esconderPenteado(base);
  tingirCabelo(base, COR_CABELO, { raiz: 0.28, tinta: 0.32, brilho: 0.16, corBrilho: [0.28, 0.22, 0.18] });
  const brilho = base.materialCabelo.userData.uniformes;
  if (brilho) {
    brilho.uNitidez.value = 0.15;
    brilho.uExpoente.value = 80;
  }

  const cabelo = criarCabeloChaves(base);
  const traje = criarTrajeChaves(base);
  const pecas = Object.fromEntries(Object.entries(traje.malhas).map(([id, malhas]) => [id, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    traje.vestir(id, vestida);
  }]));

  base.grupo.updateMatrixWorld(true);
  base.grupo.name = "chaves";
  return {
    ...base,
    cabelo,
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
