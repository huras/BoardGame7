/**
 * Super-vilãs detentas nas celas especiais do corredor.
 */
import * as THREE from "three";
import { tingirCabelo, tingirPele } from "../../../manequim-lowpoly/aparencia.js";
import { criarCorpoPrincesa } from "../../../manequim-lowpoly/corpo-princesa.js";
import { SECOES_CORPO, criarManequimLowPoly } from "../../../manequim-lowpoly/malha-manequim.js";
import { MACACAO_PRISAO, TRAJE_GLACIA, criarTrajeGlacia } from "../../../manequim-lowpoly/traje-glacia.js";
import { DETENTAS } from "./layout-prisao.js";

const VISUAIS = {
  brasa: {
    pele: 0xb86a42,
    cabelo: "espetado",
    corCabelo: 0xc43210,
    brilhoCabelo: [0.72, 0.22, 0.08],
    expressao: "determinada",
    braco: 0.2,
    escalaSeio: 0.96,
    escalaGluteo: 0.98,
    rosto: {
      irisEscura: "#3a1008",
      irisMedia: "#a03010",
      irisClara: "#f07030",
      contornoIris: "#1a0804",
      sobrancelha: "#3a1810",
      labio: "#6a2820",
      contornoBoca: "#3a1410",
    },
  },
  fulmina: {
    pele: 0xe0b888,
    cabelo: "longo",
    corCabelo: 0xf0d24a,
    brilhoCabelo: [0.85, 0.75, 0.28],
    expressao: "confiante",
    braco: 0.16,
    escalaSeio: 0.94,
    escalaGluteo: 0.96,
    rosto: {
      irisEscura: "#2a2408",
      irisMedia: "#8a7810",
      irisClara: "#e8d050",
      contornoIris: "#141004",
      sobrancelha: "#4a3a12",
      labio: "#8a4a40",
      contornoBoca: "#4a2420",
    },
  },
  rocha: {
    pele: 0x6a4030,
    cabelo: "crespo",
    corCabelo: 0x1a1210,
    brilhoCabelo: [0.22, 0.16, 0.12],
    expressao: "seria",
    braco: 0.24,
    escala: 1.1,
    escalaSeio: 1.04,
    escalaGluteo: 1.06,
    rosto: {
      irisEscura: "#1a100c",
      irisMedia: "#4a3020",
      irisClara: "#7a5438",
      contornoIris: "#0c0806",
      sobrancelha: "#1a100c",
      labio: "#4a2824",
      contornoBoca: "#2a1412",
    },
  },
  fenda: {
    pele: 0xd4c0dc,
    cabelo: "chanel",
    corCabelo: 0x6a2a9a,
    brilhoCabelo: [0.48, 0.28, 0.72],
    expressao: "serena",
    braco: 0.14,
    escalaSeio: 0.92,
    escalaGluteo: 0.94,
    rosto: {
      irisEscura: "#240a2a",
      irisMedia: "#7a2a8a",
      irisClara: "#d070e0",
      contornoIris: "#120414",
      sobrancelha: "#2a1830",
      labio: "#6a3058",
      contornoBoca: "#3a1830",
    },
  },
};

function esconderPeleOriginal(base) {
  const { modelo, materialPele, seios } = base;
  for (const seio of seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
}

function criarDetenta(cfg) {
  const visual = VISUAIS[cfg.id];
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: visual.rosto,
    expressao: visual.expressao,
    escalaSeio: visual.escalaSeio,
    escalaGluteo: visual.escalaGluteo,
  });
  tingirPele(base, visual.pele);
  base.trocarCabelo(visual.cabelo);
  tingirCabelo(base, visual.corCabelo, { raiz: 0.2, tinta: 0.22, brilho: 0.12, corBrilho: visual.brilhoCabelo });
  esconderPeleOriginal(base);

  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, molde: `detenta-${cfg.id}` });
  const traje = criarTrajeGlacia(base, corpo);
  for (const malha of traje.malhas[TRAJE_GLACIA]) malha.visible = false;
  traje.cobrir(MACACAO_PRISAO);

  base.articulacoes.LeftArm.rotation.z = visual.braco;
  base.articulacoes.RightArm.rotation.z = -visual.braco;
  base.rosto.definirSeguirCursor?.(false);
  base.grupo.position.set(cfg.x, 0, cfg.z);
  base.grupo.rotation.y = cfg.rumo;
  base.grupo.scale.setScalar(visual.escala ?? 1);
  base.grupo.name = `detenta-${cfg.id}`;
  base.grupo.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  base.grupo.updateMatrixWorld(true);
  return base;
}

/** Monta as quatro detentas e acompanha o olhar delas pelo corredor. */
export function criarDetentasPrisao() {
  const lista = DETENTAS.map(criarDetenta);
  const grupo = new THREE.Group();
  grupo.name = "detentas";
  for (const detenta of lista) grupo.add(detenta.grupo);
  const alvo = new THREE.Vector3();
  return {
    grupo,
    atualizar(dt, foco) {
      alvo.set(foco.x, 1.45, foco.z);
      for (const detenta of lista) {
        detenta.rosto.definirAlvoOlhar?.(alvo);
        detenta.rosto.atualizar(dt);
      }
    },
    liberar() {
      for (const detenta of lista) for (const item of detenta.disposaveis) item.dispose?.();
    },
  };
}
