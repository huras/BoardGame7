import { criarApendicesDemonia } from "./apendices-demonia.js";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarCabeloDemonia } from "./cabelo-demonia.js";
import { PORTE_DEMONIA } from "./corpo-demonia.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { criarTrajeDemonia } from "./traje-demonia.js";

const CABELO = 0x141216;

const rosto = (iris, labio, contorno) => ({
  esclera: "#ece4dc",
  irisEscura: iris[0],
  irisMedia: iris[1],
  irisClara: iris[2],
  contornoIris: "#0c0808",
  cilios: "#080608",
  sobrancelha: "#121014",
  labio,
  contornoBoca: contorno,
});

const VARIANTES = {
  amarela: {
    pele: 0xd9a640,
    cabelo: "espetado",
    traje: "runas",
    expressao: "confiante",
    semente: 101,
    rosto: rosto(["#2a1406", "#7a4410", "#c08a30"], "#3a1c18", "#1e0e0c"),
    pigmentos: { areola: [0.72, 0.55, 0.45], mamilo: [0.58, 0.42, 0.34], umbigo: [0.55, 0.45, 0.35], vulva: [0.75, 0.58, 0.5], mucosa: [0.8, 0.5, 0.48] },
    apendices: { chifre: 0x1e1a1c, chifreClaro: 0x4a4246, ossoAsa: 0x2a1c1a, membrana: 0x8a3e2c, cauda: 0x2a2020, caudaClara: 0x6a4a40 },
  },
  verde: {
    pele: 0x9cc45a,
    cabelo: "longo",
    traje: "runas",
    expressao: "seria",
    semente: 113,
    rosto: rosto(["#1a2008", "#5a6a18", "#b0b040"], "#2a2a1c", "#14140c"),
    pigmentos: { areola: [0.5, 0.62, 0.4], mamilo: [0.38, 0.48, 0.3], umbigo: [0.45, 0.55, 0.35], vulva: [0.55, 0.65, 0.45], mucosa: [0.45, 0.5, 0.36] },
    apendices: { chifre: 0x1c1c1c, chifreClaro: 0x464846, ossoAsa: 0x22241a, membrana: 0x6e7a3a, cauda: 0x24261e, caudaClara: 0x5a6040 },
  },
  roxa: {
    pele: 0xb07ac0,
    cabelo: "chanel",
    traje: "prata",
    expressao: "determinada",
    semente: 127,
    rosto: rosto(["#240a2a", "#7a2a8a", "#d070e0"], "#2e1430", "#160818"),
    pigmentos: { areola: [0.68, 0.5, 0.7], mamilo: [0.52, 0.36, 0.55], umbigo: [0.5, 0.4, 0.55], vulva: [0.72, 0.55, 0.74], mucosa: [0.8, 0.5, 0.75] },
    apendices: { chifre: 0x2a1834, chifreClaro: 0x6a3a80, ossoAsa: 0x241a28, membrana: 0x9a3a7a, cauda: 0x261c2a, caudaClara: 0x6a4a70 },
  },
};

function criarDemonia(id) {
  const v = VARIANTES[id];
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: v.rosto,
    tracoRosto: { espessuraSobrancelha: 1.2, asaCilio: 1.5 },
    expressao: v.expressao,
  });
  const { modelo, materialPele } = base;
  const sorteio = criarSorteio(v.semente);
  tingirPele(base, v.pele);
  materialPele.roughness = 0.5;
  esconderPenteado(base);
  tingirCabelo(base, CABELO, { raiz: 0.2, tinta: 0.25, brilho: 0.1, corBrilho: [0.28, 0.28, 0.36] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: v.pigmentos, porte: PORTE_DEMONIA });
  const traje = criarTrajeDemonia(base, corpo, v.traje);
  const cabelo = criarCabeloDemonia(base, v.cabelo, sorteio);
  const { asas, cauda } = criarApendicesDemonia(base, corpo, v.apendices);

  const pecas = Object.fromEntries(Object.entries(traje).map(([item, malhas]) => [item, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    if (item.startsWith("top-")) definirFormaCorpo(corpo, "semTop", !vestida);
    if (item === "biquini-demonia") definirFormaCorpo(corpo, "semCalca", !vestida);
  }]));

  base.grupo.updateMatrixWorld(true);
  cabelo?.ligar();
  base.grupo.name = `demonia-${id}`;
  return {
    ...base,
    cabelo,
    asas,
    rabo: cauda,
    fisicas: [asas, cauda, ...(cabelo ? [cabelo] : [])],
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}

/** Demônia amarela, de cabelo curto espetado e runas laranja. */
export const criarDemoniaAmarela = () => criarDemonia("amarela");
/** Demônia verde, de cabelo longo ondulado com física. */
export const criarDemoniaVerde = () => criarDemonia("verde");
/** Demônia roxa, de chanel e ombreiras. */
export const criarDemoniaRoxa = () => criarDemonia("roxa");
