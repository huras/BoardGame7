import * as THREE from "three";
import { tingirCabelo, tingirPele } from "../../../manequim-lowpoly/aparencia.js";
import { criarCorpoPrincesa } from "../../../manequim-lowpoly/corpo-princesa.js";
import { SECOES_CORPO, criarManequimLowPoly } from "../../../manequim-lowpoly/malha-manequim.js";
import { MACACAO_PRISAO, TRAJE_GLACIA, criarTrajeGlacia } from "../../../manequim-lowpoly/traje-glacia.js";

const EQUIPE = [
  { id: "estrategista", x: -1.6, z: -199.2, rumo: 0, pele: 0xc4a07a, cabelo: "chanel", cor: 0x2a2a32 },
  { id: "tecnica", x: 0, z: -198.4, rumo: 0, pele: 0x8a5a40, cabelo: "crespo", cor: 0x1a1210 },
  { id: "infiltradora", x: 1.6, z: -199.2, rumo: 0, pele: 0xe0c0a0, cabelo: "longo", cor: 0x3a2418 },
];

function criarEspecialista(cfg) {
  const base = criarManequimLowPoly({ detalhesPele: false });
  tingirPele(base, cfg.pele);
  base.trocarCabelo(cfg.cabelo);
  tingirCabelo(base, cfg.cor, { raiz: 0.2, tinta: 0.22, brilho: 0.1, corBrilho: [0.4, 0.4, 0.42] });
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, molde: `equipe-${cfg.id}` });
  const traje = criarTrajeGlacia(base, corpo);
  for (const malha of traje.malhas[TRAJE_GLACIA]) malha.visible = false;
  traje.cobrir(MACACAO_PRISAO);
  base.grupo.position.set(cfg.x, 0, cfg.z);
  base.grupo.rotation.y = cfg.rumo;
  base.grupo.name = `equipe-${cfg.id}`;
  return base;
}

/** Três especialistas sem nome no ponto de entrada do assalto. */
export function criarEquipeAssalto() {
  const lista = EQUIPE.map(criarEspecialista);
  const grupo = new THREE.Group();
  grupo.name = "equipe-assalto";
  for (const p of lista) grupo.add(p.grupo);
  return {
    grupo,
    liberar() {
      for (const p of lista) for (const item of p.disposaveis ?? []) item.dispose?.();
    },
  };
}
