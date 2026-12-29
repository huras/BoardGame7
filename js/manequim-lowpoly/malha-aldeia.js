/** Mulheres da Aldeia da Savana: corpo atlético, pele bronzeada e traje de pelo. */
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarCabeloAldeia } from "./cabelo-aldeia.js";
import { moldarCorpoCheio } from "./corpo-chefe.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { criarTrajeAldeia } from "./traje-aldeia.js";

const CORES = { pele: 0xc4926a, cabelo: 0xc4a46a };

const CORES_ROSTO = {
  esclera: "#f2ebe2",
  irisEscura: "#3a2818",
  irisMedia: "#6a4a28",
  irisClara: "#a07848",
  contornoIris: "#24180e",
  cilios: "#1a120c",
  sobrancelha: "#6a4a30",
  labio: "#b86860",
  contornoBoca: "#8a4840",
};

const PIGMENTOS = {
  areola: [0.78, 0.58, 0.52],
  mamilo: [0.68, 0.46, 0.42],
  umbigo: [0.62, 0.48, 0.42],
  vulva: [0.82, 0.62, 0.56],
  mucosa: [0.88, 0.55, 0.52],
};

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

const PECAS = {
  Ayla: "ondas",
  Sera: "cheio",
  Lira: "cachos",
};

function criarMulherAldeia(nome) {
  const estilo = PECAS[nome];
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.05, asaCilio: 0.55 },
    expressao: "neutra",
  });
  const { modelo, materialPele } = base;
  const sorteio = criarSorteio(nome === "Ayla" ? 19 : nome === "Sera" ? 23 : 29);
  tingirPele(base, CORES.pele);
  materialPele.roughness = 0.46;
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.34, tinta: 0.22, brilho: 0.04, corBrilho: [0.42, 0.32, 0.18] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 46;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const osso of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[osso].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: PIGMENTOS, porte: PORTE, molde: "aldeia" });
  corpo.userData.porte = "aldeia";
  const traje = criarTrajeAldeia(base, corpo);
  const cabelo = criarCabeloAldeia(base, sorteio, estilo);

  const pecas = Object.fromEntries(Object.entries(traje.malhas).map(([id, malhas]) => [id, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    if (id === "top-aldeia") definirFormaCorpo(corpo, "semTop", !vestida);
    if (id === "tanga-aldeia") definirFormaCorpo(corpo, "semCalca", !vestida);
    traje.cobertura[id]?.(vestida);
  }]));

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = nome.toLowerCase();
  return {
    ...base,
    cabelo,
    fisicas: [cabelo],
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}

/** Ayla, de ondas longas e soltas. */
export function criarAyla() {
  return criarMulherAldeia("Ayla");
}

/** Sera, de cabelo cheio e volumoso. */
export function criarSera() {
  return criarMulherAldeia("Sera");
}

/** Lira, de cachos longos e suaves. */
export function criarLira() {
  return criarMulherAldeia("Lira");
}
