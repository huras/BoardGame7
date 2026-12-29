/**
 * Rikka, Sarni, Vexa e Korba: caçadoras goblin com o mesmo corpo atlético, traje de osso
 * entalhado e uma arma de osso na mão.
 */
import * as THREE from "three";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarArmasOsso, criarPegaOsso, visibilidadeArmas } from "./armas-osso.js";
import { criarCabeloCacadora } from "./cabelo-cacadoras.js";
import { moldarCorpoCheio } from "./corpo-chefe.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import {
  CORES_ROSTO,
  PIGMENTOS,
  criarMateriais,
  finalizar,
  trocarCabeca,
} from "./malha-goblins.js";
import { criarTrajeCacadoras } from "./traje-cacadoras.js";

/** Pele mais clara e verde do que a das outras goblins, como na arte. */
export const PELE_CACADORA = 0xb4c46a;

/* Seios pequenos, menores que o busto anterior e ainda com forma de seio. */
const SEIO = { x: 0.052, y: 1.212, z: 0.074 };
const FORMA = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.3, 1.02, 1.0, 1.01],
    [0.5, 1.02, 0.99, 1.0],
    [0.72, 0.99, 0.96, 0.97],
    [0.86, 0.98, 0.95, 0.96],
    [0.98, 0.95, 0.93, 0.95],
    [1.1, 0.98, 0.96, 0.98],
    [1.22, 1.03, 0.98, 1.01],
    [1.34, 1.02, 1.0, 1.01],
    [1.4, 1.0, 1.0, 1.0],
  ],
  seio: SEIO,
  busto: { dentro: 0.04, fora: 0.036, cima: 0.05, baixo: 0.042, rz: 0.038, inclinacao: 0.28 },
  torax: 0.95,
  nadegas: 0.002,
  bracos: 0.0045,
};

/** Corpo atlético compartilhado: mais magro e musculoso que o de Brekka e Brika. */
export function moldarCorpoCacadora(pontos, indices, pesos) {
  moldarCorpoCheio(pontos, indices, pesos, FORMA);
}

export const CACADORAS = {
  rikka: { nome: "Rikka", expressao: "determinada", semente: 53, arma: "espada", itemArma: "espada-osso" },
  sarni: { nome: "Sarni", expressao: "seria", semente: 59, arma: "faca", itemArma: "faca-osso" },
  vexa: { nome: "Vexa", expressao: "moleca", semente: 61, arma: "adagas", itemArma: "adagas-osso" },
  korba: { nome: "Korba", expressao: "confiante", semente: 67, arma: "clava", itemArma: "clava-osso" },
};

function materiaisTraje(base) {
  const mat = criarMateriais();
  const forroOsso = mat.forro;
  mat.forro = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.88, side: THREE.DoubleSide });
  mat.osso.color.set(0xf2e2c8);
  base.disposaveis.push(...Object.values(mat), forroOsso);
  return mat;
}

/** Corpo liso da caçadora, montado uma vez e copiado pelo molde. */
function criarCorpoCacadora(base) {
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, {
    liso: true,
    pigmentosLiso: PIGMENTOS,
    porte: { moldar: moldarCorpoCacadora, seio: SEIO, escalaMamilo: 0.86 },
    molde: "cacadora-seios-pequenos",
  });
  corpo.userData.porte = "cacadora";
  return corpo;
}

function pecasDe(base, traje, cabeloIds, armas, itemArma) {
  const corpo = base.grupo.getObjectByName("corpo-princesa");
  const pecas = {};
  for (const [id, malhas] of Object.entries(traje)) {
    pecas[id] = (vestida) => {
      for (const m of malhas) m.visible = vestida;
      if (id.startsWith("top-")) definirFormaCorpo(corpo, "semTop", !vestida);
      if (id.startsWith("tanga-")) definirFormaCorpo(corpo, "semCalca", !vestida);
    };
  }
  const cabeca = {
    "faixa-conchas": ["faixa-conchas", "conchas-faixa"],
    "cocar-penas": ["cocar-penas"],
  };
  for (const id of cabeloIds) {
    const nomes = cabeca[id];
    if (!nomes) continue;
    pecas[id] = (vestida) => {
      for (const n of nomes) {
        const m = base.grupo.getObjectByName(n);
        if (m) m.visible = vestida;
      }
    };
  }
  pecas[itemArma] = (vestida) => visibilidadeArmas(armas, vestida);
  return pecas;
}

/**
 * @param {keyof typeof CACADORAS} id
 */
export function criarCacadora(id) {
  const def = CACADORAS[id];
  if (!def) throw new Error(`Caçadora desconhecida: ${id}`);
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.1, asaCilio: 0.7 },
    expressao: def.expressao,
  });
  const { modelo, materialPele } = base;
  const sorteio = criarSorteio(def.semente);
  tingirPele(base, PELE_CACADORA);
  esconderPenteado(base);
  tingirCabelo(base, 0x1a120e, { raiz: 0.15, tinta: 0.25, brilho: 0.1, corBrilho: [0.28, 0.22, 0.18] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }

  const corpo = criarCorpoCacadora(base);
  const mat = materiaisTraje(base);
  const traje = criarTrajeCacadoras(base, corpo, mat);
  trocarCabeca(base, sorteio);
  const { cabelo } = criarCabeloCacadora(base, sorteio, id);
  base.grupo.updateMatrixWorld(true);
  const armas = criarArmasOsso(base, def.arma);
  const pega = criarPegaOsso(base, armas);
  const adornos = id === "rikka" ? ["faixa-conchas"] : id === "korba" ? ["cocar-penas"] : [];
  const pecas = pecasDe(base, traje, adornos, armas, def.itemArma);
  const fisicas = cabelo ? [cabelo] : [];
  return finalizar(base, id, { cabelo, pecas, fisicas, pega, armas });
}

export function criarRikka() {
  return criarCacadora("rikka");
}
export function criarSarni() {
  return criarCacadora("sarni");
}
export function criarVexa() {
  return criarCacadora("vexa");
}
export function criarKorba() {
  return criarCacadora("korba");
}
