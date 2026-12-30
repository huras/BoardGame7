/**
 * Super-vilãs detentas nas celas especiais do corredor.
 */
import * as THREE from "three";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";
import { tingirCabelo, tingirPele } from "../../../manequim-lowpoly/aparencia.js";
import { criarCorpoPrincesa } from "../../../manequim-lowpoly/corpo-princesa.js";
import { criarOlharCabeca } from "../../../manequim-lowpoly/expressao/olhar-cabeca.js";
import { SECOES_CORPO, criarManequimLowPoly } from "../../../manequim-lowpoly/malha-manequim.js";
import { capturarPose, criarRetargetMixamo, lerFonteMixamo } from "../../../manequim-lowpoly/retarget-mixamo.js";
import { MACACAO_PRISAO, TRAJE_GLACIA, criarTrajeGlacia } from "../../../manequim-lowpoly/traje-glacia.js";
import { criarGrafoLocomocao } from "../../animacao/grafo-locomocao.js";
import { escalarClipes } from "../../animacao/preparar-clipes.js";
import { DETENTAS } from "./layout-prisao.js";
import { criarPasseioCela } from "./passeio-detenta.js";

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
    semente: 11,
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
    semente: 23,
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
    semente: 37,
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
    semente: 41,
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

function guardarPasso(articulacoes) {
  const nomes = ["Hips", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "LeftArm", "RightArm", "Spine2"];
  return Object.fromEntries(nomes.map((nome) => {
    const o = articulacoes[nome];
    return [nome, { y: o.position.y, rx: o.rotation.x, rz: o.rotation.z }];
  }));
}

function aplicarPasso(articulacoes, pose, fase, andando, braco) {
  const seno = Math.sin(fase);
  const balanco = andando ? seno * 0.48 : 0;
  articulacoes.LeftUpLeg.rotation.x = pose.LeftUpLeg.rx + balanco;
  articulacoes.RightUpLeg.rotation.x = pose.RightUpLeg.rx - balanco;
  articulacoes.LeftLeg.rotation.x = pose.LeftLeg.rx + Math.max(0, -seno) * (andando ? 0.35 : 0);
  articulacoes.RightLeg.rotation.x = pose.RightLeg.rx + Math.max(0, seno) * (andando ? 0.35 : 0);
  articulacoes.LeftArm.rotation.x = pose.LeftArm.rx - balanco * 0.7;
  articulacoes.RightArm.rotation.x = pose.RightArm.rx + balanco * 0.7;
  articulacoes.LeftArm.rotation.z = pose.LeftArm.rz + braco;
  articulacoes.RightArm.rotation.z = pose.RightArm.rz - braco;
  articulacoes.Hips.position.y = pose.Hips.y + (andando ? Math.abs(seno) * 0.018 : Math.sin(fase * 0.35) * 0.004);
  articulacoes.Spine2.rotation.x = pose.Spine2.rx + (andando ? 0.04 : Math.sin(fase * 0.35) * 0.01);
}

function criarAnimacaoMixamo(base, animacao) {
  if (!animacao?.molde || !animacao?.analise) return null;
  try {
    const poseRepouso = capturarPose(base.articulacoes);
    const olhar = criarOlharCabeca(base.articulacoes);
    const raizFonte = clonarEsqueleto(animacao.molde);
    const retarget = criarRetargetMixamo({ grupo: base.grupo, articulacoes: base.articulacoes }, lerFonteMixamo(raizFonte), { poseRepouso });
    const grafo = criarGrafoLocomocao(raizFonte, escalarClipes(animacao.analise, retarget.escala));
    const local = { x: 0, z: 0 };
    const entrada = { velocidadeLocal: local, modoMira: false, apoiado: true, velocidadeVertical: 0, agachado: false };
    return { olhar, retarget, grafo, local, entrada };
  } catch {
    return null;
  }
}

function criarDetenta(cfg, animacao) {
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

  base.rosto.definirSeguirCursor?.(false);
  base.grupo.position.set(cfg.x, cfg.y ?? 0, cfg.z);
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

  const mixamo = criarAnimacaoMixamo(base, animacao);
  if (!mixamo) {
    base.articulacoes.LeftArm.rotation.z = visual.braco;
    base.articulacoes.RightArm.rotation.z = -visual.braco;
  }

  return {
    ...base,
    id: cfg.id,
    visual,
    passeio: criarPasseioCela(cfg.area, cfg, visual.semente),
    posePasso: guardarPasso(base.articulacoes),
    fase: visual.semente,
    piso: cfg.y ?? 0,
    extraida: false,
    mixamo,
  };
}

/** Monta as quatro detentas, com passeio e pausas no chão livre de cada cela. */
export function criarDetentasPrisao(animacao = null) {
  const lista = DETENTAS.map((cfg) => criarDetenta(cfg, animacao));
  const grupo = new THREE.Group();
  grupo.name = "detentas";
  for (const detenta of lista) grupo.add(detenta.grupo);
  const alvoOlhar = new THREE.Vector3();
  return {
    grupo,
    libertar(id) {
      const detenta = lista.find((d) => d.id === id);
      if (detenta) detenta.extraida = true;
    },
    atualizar(dt, foco) {
      alvoOlhar.set(foco.x, 1.45, foco.z);
      for (const detenta of lista) {
        const passeio = detenta.passeio;
        if (detenta.extraida) {
          const dx = foco.x - passeio.x;
          const dz = foco.z - passeio.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.6) {
            const passo = Math.min(d - 1.4, 2.4 * dt);
            passeio.moverPara(passeio.x + (dx / d) * passo, passeio.z + (dz / d) * passo, Math.atan2(dx, dz), 2.4);
          } else {
            passeio.moverPara(passeio.x, passeio.z, passeio.rumo, 0);
          }
          detenta.piso = Math.max(0, foco.y);
        } else {
          passeio.atualizar(dt);
        }
        detenta.grupo.position.set(passeio.x, detenta.piso, passeio.z);
        detenta.grupo.rotation.y = passeio.rumo;
        detenta.fase += dt * (passeio.andando ? 8.2 : 1.6);

        if (detenta.mixamo) {
          const { grafo, retarget, olhar, local, entrada } = detenta.mixamo;
          const c = Math.cos(passeio.rumo);
          const s = Math.sin(passeio.rumo);
          local.x = passeio.vx * c - passeio.vz * s;
          local.z = passeio.vx * s + passeio.vz * c;
          grafo.atualizar(dt, entrada);
          detenta.grupo.updateWorldMatrix(true, false);
          olhar.desfazer();
          retarget.aplicar(false);
          detenta.grupo.updateMatrixWorld(true);
          detenta.rosto.definirAlvoOlhar?.(olhar.medirAlvo(alvoOlhar));
          olhar.aplicar(detenta.rosto.atualizar(dt).cabeca);
        } else {
          aplicarPasso(detenta.articulacoes, detenta.posePasso, detenta.fase, passeio.andando, detenta.visual.braco);
          detenta.rosto.definirAlvoOlhar?.(alvoOlhar);
          detenta.rosto.atualizar(dt);
        }
      }
    },
    liberar() {
      for (const detenta of lista) {
        detenta.mixamo?.grafo.liberar?.();
        for (const item of detenta.disposaveis) item.dispose?.();
      }
    },
  };
}
