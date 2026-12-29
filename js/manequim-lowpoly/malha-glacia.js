/** Glacia, a prisioneira com poderes de gelo. */
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarCabeloGlacia } from "./cabelo-glacia.js";
import { moldarCorpoCheio } from "./corpo-chefe.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { MACACAO_PRISAO, TRAJE_GLACIA, criarTrajeGlacia } from "./traje-glacia.js";

export const PELE_GLACIA = { presa: 0xf0c8c2, livre: 0xcfe4ff };

const CORES_ROSTO = {
  esclera: "#eef2f8",
  irisEscura: "#0a1a48",
  irisMedia: "#1e4aa8",
  irisClara: "#6aa0f0",
  contornoIris: "#060c24",
  cilios: "#0a0c18",
  sobrancelha: "#141c38",
  labio: "#4a1424",
  contornoBoca: "#1a040a",
};

const PIGMENTOS = {
  areola: [0.8, 0.62, 0.66],
  mamilo: [0.7, 0.5, 0.56],
  umbigo: [0.62, 0.52, 0.56],
  vulva: [0.8, 0.64, 0.68],
  mucosa: [0.88, 0.6, 0.66],
};

const FORMA = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.3, 1.04, 1.03, 1.05],
    [0.48, 1.06, 1.04, 1.04],
    [0.64, 1.13, 1.09, 1.02],
    [0.78, 1.16, 1.09, 1.0],
    [0.87, 1.16, 1.05, 0.98],
    [0.95, 1.07, 1.01, 0.97],
    [1.03, 0.95, 0.95, 0.97],
    [1.08, 0.94, 0.95, 0.97],
    [1.16, 1.0, 1.0, 1.0],
    [1.3, 1.0, 1.0, 1.0],
  ],
  seio: { x: 0.066, y: 1.205, z: 0.09 },
  busto: { dentro: 0.066, fora: 0.06, cima: 0.084, baixo: 0.07, rz: 0.074, inclinacao: 0.35 },
  torax: 0.9,
  nadegas: 0.006,
  bracos: 0,
};

function criarCorpoGlacia(base) {
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, {
    liso: true,
    pigmentosLiso: PIGMENTOS,
    porte: { moldar: (p, i, w) => moldarCorpoCheio(p, i, w, FORMA), seio: FORMA.seio, escalaMamilo: 1.15 },
    molde: "glacia",
  });
  corpo.userData.porte = "glacia";
  return corpo;
}

/** Glacia com o macacão da prisão e o traje que veste ao se libertar. */
export function criarGlacia() {
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.0, asaCilio: 0.8, batom: 1.3 },
    expressao: "seria",
  });
  const { modelo, materialPele } = base;
  tingirPele(base, PELE_GLACIA.presa);
  esconderPenteado(base);
  tingirCabelo(base, 0x1a2c66, { raiz: 0.2, tinta: 0.25, brilho: 0.1, corBrilho: [0.2, 0.32, 0.7] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const corpo = criarCorpoGlacia(base);
  const traje = criarTrajeGlacia(base, corpo);
  criarCabeloGlacia(base, criarSorteio(211));

  const vestidos = { [MACACAO_PRISAO]: true, [TRAJE_GLACIA]: false };
  const atualizar = () => {
    for (const [id, malhas] of Object.entries(traje.malhas)) for (const m of malhas) m.visible = vestidos[id];
    const livre = vestidos[TRAJE_GLACIA];
    const atual = livre ? TRAJE_GLACIA : vestidos[MACACAO_PRISAO] ? MACACAO_PRISAO : null;
    traje.cobrir(atual);
    definirFormaCorpo(corpo, "semTop", !atual);
    definirFormaCorpo(corpo, "semCalca", !atual);
    tingirPele(base, livre ? PELE_GLACIA.livre : PELE_GLACIA.presa);
    materialPele.roughness = livre ? 0.5 : 0.38;
    materialPele.emissive.setHex(livre ? 0x1c2c40 : 0x000000);
  };
  const pecas = Object.fromEntries(Object.keys(vestidos).map((id) => [id, (vestida) => {
    vestidos[id] = vestida;
    atualizar();
  }]));
  atualizar();

  base.grupo.updateMatrixWorld(true);
  base.grupo.name = "glacia";
  return { ...base, pecas, seios: { lados: [], malhas: [] }, gluteos: { lados: [] } };
}
