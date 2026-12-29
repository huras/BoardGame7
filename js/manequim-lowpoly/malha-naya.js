/** Naya, a Guardiã da Ponte: tranças nagô com contas, traje de juta e machadinha no quadril. */
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarCabeloNaya } from "./cabelo-naya.js";
import { moldarCorpoCheio } from "./corpo-chefe.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { prenderMachadinha } from "./machadinha.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { criarTrajeNaya } from "./traje-naya.js";

const CORES = { pele: 0x5a3320, cabelo: 0x100c0a };

const CORES_ROSTO = {
  esclera: "#efe6da",
  irisEscura: "#1a0e08",
  irisMedia: "#3a2212",
  irisClara: "#64402a",
  contornoIris: "#100806",
  cilios: "#100a06",
  sobrancelha: "#160c08",
  labio: "#5c2c24",
  contornoBoca: "#3a1a14",
};

const PIGMENTOS = {
  areola: [0.62, 0.5, 0.48],
  mamilo: [0.5, 0.38, 0.36],
  umbigo: [0.5, 0.42, 0.4],
  vulva: [0.7, 0.56, 0.54],
  mucosa: [0.85, 0.55, 0.55],
};

/** Porte esguio e atlético: cintura fina, quadril marcado e pernas firmes. */
const ATLETICO = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.3, 1.0, 0.99, 1.02],
    [0.48, 0.98, 0.98, 0.98],
    [0.64, 1.03, 1.01, 0.99],
    [0.78, 1.05, 1.01, 0.97],
    [0.87, 1.06, 1.0, 0.97],
    [0.95, 1.02, 0.98, 0.96],
    [1.03, 0.91, 0.92, 0.95],
    [1.08, 0.91, 0.92, 0.95],
    [1.16, 0.98, 0.98, 0.99],
    [1.3, 1.0, 1.0, 1.0],
  ],
  seio: { x: 0.062, y: 1.208, z: 0.084 },
  busto: { dentro: 0.06, fora: 0.054, cima: 0.078, baixo: 0.064, rz: 0.064, inclinacao: 0.35 },
  torax: 0.88,
  nadegas: 0.003,
  bracos: 0.0015,
};

const PORTE = { moldar: (p, i, w) => moldarCorpoCheio(p, i, w, ATLETICO), seio: ATLETICO.seio, escalaMamilo: 1.05 };

/** Naya com o traje de juta, as tranças com física e a machadinha guardada no quadril. */
export function criarNaya() {
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.15, asaCilio: 0.6 },
    expressao: "seria",
  });
  const { modelo, materialPele } = base;
  const sorteio = criarSorteio(77);
  tingirPele(base, CORES.pele);
  /* Brilho leve de pele úmida da selva. */
  materialPele.roughness = 0.48;
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.15, tinta: 0.2, brilho: 0.12, corBrilho: [0.2, 0.17, 0.16] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: PIGMENTOS, porte: PORTE, molde: "naya" });
  corpo.userData.porte = "naya";
  const traje = criarTrajeNaya(base, corpo);
  const cabelo = criarCabeloNaya(base, sorteio);
  const machadinha = prenderMachadinha(base, traje.quadril);

  const pecas = Object.fromEntries(Object.entries(traje.malhas).map(([id, malhas]) => [id, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    if (id === "top-naya") definirFormaCorpo(corpo, "semTop", !vestida);
    if (id === "cinto-naya") definirFormaCorpo(corpo, "semCalca", !vestida);
    traje.cobertura[id]?.(vestida);
  }]));
  pecas["machadinha-naya"] = (vestida) => {
    machadinha.grupo.visible = vestida;
  };

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "naya";
  return {
    ...base,
    cabelo,
    fisicas: traje.saia ? [cabelo, traje.saia] : [cabelo],
    pecas,
    machadinha,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
