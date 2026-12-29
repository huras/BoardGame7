import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarCabeloPrincesaLilas } from "./cabelo-princesa-lilas.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { PORTE_PRINCESA_LILAS } from "./corpo-princesa-lilas.js";
import { criarSorteio } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { criarTrajePrincesaLilas } from "./traje-princesa-lilas.js";

const CORES = { pele: 0xf0c4a8, cabelo: 0xd8a868 };

const CORES_ROSTO = {
  irisEscura: "#3a1e10",
  irisMedia: "#8a5428",
  irisClara: "#c89050",
  contornoIris: "#2a160c",
  sobrancelha: "#8a6038",
  labio: "#b86a60",
  contornoBoca: "#8a4a42",
};

const PIGMENTOS = {
  areola: [0.82, 0.62, 0.58],
  mamilo: [0.72, 0.5, 0.48],
  umbigo: [0.62, 0.5, 0.46],
  vulva: [0.85, 0.66, 0.62],
  mucosa: [0.9, 0.58, 0.58],
};

const FORMAS = { "top-lilas": "semTop", "calcinha-lilas": "semCalca" };

/** Princesa lilás: cabelo loiro longo com franja e armadura branca, lilás e dourada. */
export function criarPrincesaLilas() {
  const base = criarManequimLowPoly({ detalhesPele: false, coresRosto: CORES_ROSTO, expressao: "neutra" });
  const { modelo, materialPele } = base;
  const sorteio = criarSorteio(211);
  tingirPele(base, CORES.pele);
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.18, tinta: 0.15, brilho: 0.12, corBrilho: [0.5, 0.4, 0.28] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 50;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: PIGMENTOS, porte: PORTE_PRINCESA_LILAS });
  const traje = criarTrajePrincesaLilas(base, corpo);
  const cabelo = criarCabeloPrincesaLilas(base, sorteio);

  const pecas = Object.fromEntries(Object.entries(traje).map(([item, malhas]) => [item, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    if (FORMAS[item]) definirFormaCorpo(corpo, FORMAS[item], !vestida);
  }]));

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "princesa-lilas";
  return {
    ...base,
    cabelo,
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
