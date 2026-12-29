/** As nove personagens dos planetas do sistema solar. */
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarTrancasPlaneta } from "./cabelo-planetas.js";
import { criarCorpoPlaneta } from "./corpo-planetas.js";
import { definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { criarManequimLowPoly } from "./malha-manequim.js";
import { criarTrajePlaneta } from "./trajes-planetas.js";

const ROSTO_ESCURO = {
  esclera: "#efe6da",
  irisEscura: "#1a0e08",
  irisMedia: "#3e2414",
  irisClara: "#6a4226",
  contornoIris: "#100806",
  cilios: "#120a06",
  sobrancelha: "#1a0e0a",
  labio: "#5a2a22",
  contornoBoca: "#3a1a14",
};
const ROSTO_CLARO = { ...ROSTO_ESCURO, irisMedia: "#4a3a30", irisClara: "#8a7058", sobrancelha: "#6a7a88", labio: "#a06458", contornoBoca: "#6a3a30" };

const PRETO = { cor: 0x120d0b, brilho: [0.18, 0.15, 0.14] };
const PRATEADO = { cor: 0xb4b8c0, brilho: [0.6, 0.62, 0.68] };

/** Aparência de cada planeta, na ordem do sistema solar. */
export const PLANETAS = {
  mercurio: { nome: "Mercúrio", pele: 0x5e3622, cabelo: PRETO, expressao: "seria", trancas: { fim: 1.12, frente: 1 } },
  venus: { nome: "Vênus", pele: 0x7a4a30, cabelo: PRATEADO, expressao: "serena", trancas: { fim: 1.02, frente: 2, coroa: 2 } },
  terra: { nome: "Terra", pele: 0x5a3420, cabelo: PRETO, expressao: "confiante", trancas: { fim: 1.35, frenteFim: 1.36, frente: 3, contas: [0x2a50d0, 0xf0f0f0] } },
  marte: { nome: "Marte", pele: 0x6a3c26, cabelo: { cor: 0xc0441c, brilho: [0.6, 0.3, 0.15] }, expressao: "determinada", trancas: { fim: 1.0, frente: 2, coroa: 1 } },
  jupiter: { nome: "Júpiter", pele: 0x6e4028, cabelo: PRETO, expressao: "confiante", porte: "cheio", trancas: { fim: 1.08, frente: 0, recuo: 0.05, largura: 1.1 } },
  saturno: { nome: "Saturno", pele: 0x5c3420, cabelo: PRETO, expressao: "serena", trancas: { fim: 0.98, frente: 2, recuo: 0.015 } },
  urano: { nome: "Urano", pele: 0xc89a7a, rosto: ROSTO_CLARO, cabelo: { cor: 0x8cc4e0, brilho: [0.6, 0.8, 0.9] }, expressao: "serena", trancas: { fim: 1.0, frente: 2, coque: 0.045, recuo: 0.025 } },
  netuno: { nome: "Netuno", pele: 0x4e2c1c, cabelo: { cor: 0x3a2470, brilho: [0.45, 0.35, 0.8] }, expressao: "neutra", trancas: { fim: 1.0, frente: 2, coque: 0.045, recuo: 0.015 } },
  plutao: { nome: "Plutão", pele: 0x5a3420, cabelo: PRATEADO, expressao: "neutra", trancas: { fim: 1.0, frente: 2, coroa: 2 } },
};

/** Formas do corpo que aparecem quando a peça sai. */
function formasDe(id) {
  if (/^(top)-/.test(id)) return ["semTop"];
  if (/^(biquini|saia)-/.test(id)) return ["semCalca"];
  if (/^(vestido|macacao)-/.test(id)) return ["semTop", "semCalca"];
  return [];
}

/**
 * Personagem de um planeta, com tranças com física e o traje dele.
 * @param {keyof typeof PLANETAS} id
 */
export function criarPlaneta(id) {
  const def = PLANETAS[id];
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: def.rosto ?? ROSTO_ESCURO,
    tracoRosto: { espessuraSobrancelha: 1.1, asaCilio: 0.7 },
    expressao: def.expressao,
  });
  const { modelo, materialPele } = base;
  const sorteio = criarSorteio(300 + Object.keys(PLANETAS).indexOf(id));
  tingirPele(base, def.pele);
  esconderPenteado(base);
  tingirCabelo(base, def.cabelo.cor, { raiz: 0.2, tinta: 0.25, brilho: 0.1, corBrilho: def.cabelo.brilho });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const corpo = criarCorpoPlaneta(base, def.porte ?? "curvas");
  const traje = criarTrajePlaneta(base, corpo, id);
  const cabelo = criarTrancasPlaneta(base, sorteio, def.trancas);

  const pecas = Object.fromEntries(Object.entries(traje.malhas).map(([item, malhas]) => [item, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    for (const forma of formasDe(item)) definirFormaCorpo(corpo, forma, !vestida);
    traje.cobertura[item]?.(vestida);
  }]));

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = `planeta-${id}`;
  return {
    ...base,
    cabelo,
    fisicas: traje.saia ? [cabelo, traje.saia] : [cabelo],
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
