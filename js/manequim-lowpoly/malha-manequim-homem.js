import * as THREE from "three";
import { criarManequimLowPoly } from "./malha-manequim.js";

const COR_PELE = new THREE.Color(0xd4b094);
const COR_JUNTA = new THREE.Color(0xc49a82);

/**
 * Mesmas alturas de articulação do manequim feminino, para o retarget, o IK e a cápsula
 * continuarem valendo. A silhueta muda nas seções: ombro largo, cintura reta, quadril estreito.
 */
const TORAX = [
  { y: 1.372, rx: 0.05, zf: 0.04, zb: 0.046, cz: -0.012 },
  { y: 1.358, rx: 0.1, zf: 0.054, zb: 0.058, cz: -0.01 },
  { y: 1.325, rx: 0.134, zf: 0.074, zb: 0.074, cz: -0.006 },
  { y: 1.286, rx: 0.142, zf: 0.086, zb: 0.08 },
  { y: 1.246, rx: 0.14, zf: 0.09, zb: 0.078 },
  { y: 1.214, rx: 0.136, zf: 0.084, zb: 0.076 },
  { y: 1.186, rx: 0.128, zf: 0.076, zb: 0.074 },
  { y: 1.15, rx: 0.112, zf: 0.068, zb: 0.066 },
];

const ABDOMEN_ALTO = [
  { y: 1.19, rx: 0.118, zf: 0.072, zb: 0.068 },
  { y: 1.17, rx: 0.12, zf: 0.074, zb: 0.07 },
  { y: 1.145, rx: 0.112, zf: 0.07, zb: 0.066 },
  { y: 1.085, rx: 0.1, zf: 0.064, zb: 0.056 },
  { y: 1.065, rx: 0.098, zf: 0.062, zb: 0.054 },
];

const ABDOMEN_BAIXO = [
  { y: 1.105, rx: 0.098, zf: 0.06, zb: 0.052 },
  { y: 1.085, rx: 0.1, zf: 0.064, zb: 0.056 },
  { y: 1.03, rx: 0.104, zf: 0.066, zb: 0.058 },
  { y: 0.985, rx: 0.112, zf: 0.07, zb: 0.066, curva: 0.004 },
  { y: 0.94, rx: 0.12, zf: 0.074, zb: 0.072, curva: 0.01, curvaTras: 0.012 },
];

const PESCOCO = [
  { y: 1.435, rx: 0.042, zf: 0.044, cz: -0.008 },
  { y: 1.395, rx: 0.044, zf: 0.044, cz: -0.012 },
  { y: 1.36, rx: 0.052, zf: 0.048, cz: -0.014 },
];

const QUADRIL = [
  { y: 0.955, rx: 0.118, zf: 0.062, zb: 0.07 },
  { y: 0.93, rx: 0.128, zf: 0.07, zb: 0.086 },
  { y: 0.905, rx: 0.122, zf: 0.072, zb: 0.084, sulcoTras: { profundidade: 0.01, largura: 0.028 } },
  { y: 0.87, rx: 0.086, zf: 0.07, zb: 0.078, sulcoTras: { profundidade: 0.016, largura: 0.028 } },
  { y: 0.84, rx: 0.046, zf: 0.06, zb: 0.066, sulcoTras: { profundidade: 0.016, largura: 0.022 } },
  { y: 0.818, rx: 0.018, zf: 0.04, zb: 0.044 },
];

const COXA = [
  { y: 0.892, cx: 0.09, rx: 0.06, zf: 0.058, zb: 0.072, inclX: 0.75 },
  { y: 0.872, cx: 0.089, rx: 0.076, zf: 0.074, zb: 0.08, inclX: 0.62 },
  { y: 0.83, cx: 0.09, rx: 0.08, zf: 0.08, zb: 0.086, inclX: 0.36 },
  { y: 0.775, cx: 0.09, rx: 0.082, zf: 0.082, zb: 0.09, inclX: 0.1 },
  { y: 0.7, cx: 0.086, rx: 0.078, zf: 0.078, zb: 0.076, cz: -0.003 },
  { y: 0.6, cx: 0.076, rx: 0.066, zf: 0.066, zb: 0.062, cz: -0.01 },
  { y: 0.505, cx: 0.064, rx: 0.056, zf: 0.058, zb: 0.054, cz: -0.018 },
];

const CANELA = [
  { y: 0.449, cx: 0.063, rx: 0.048, zf: 0.048, zb: 0.048, cz: -0.022 },
  { y: 0.43, cx: 0.063, rx: 0.052, zf: 0.05, zb: 0.054, cz: -0.024 },
  { y: 0.36, cx: 0.063, rx: 0.05, zf: 0.046, zb: 0.062, cz: -0.028 },
  { y: 0.27, cx: 0.061, rx: 0.042, zf: 0.04, zb: 0.052, cz: -0.034 },
  { y: 0.18, cx: 0.059, rx: 0.033, zf: 0.034, zb: 0.036, cz: -0.04 },
  { y: 0.108, cx: 0.058, rx: 0.03, zf: 0.032, zb: 0.032, cz: -0.044 },
];

const BRACO = [
  { y: 0.026, rx: 0.028, zf: 0.034, inclX: -0.25 },
  { y: 0.008, rx: 0.042, zf: 0.05, inclX: -0.2 },
  { y: -0.05, rx: 0.046, zf: 0.052 },
  { y: -0.12, rx: 0.042, zf: 0.047 },
  { y: -0.196, rx: 0.033, zf: 0.036, inclX: 0.12 },
];

const ANTEBRACO = [
  { y: -0.012, rx: 0.032, zf: 0.034, inclX: 0.12 },
  { y: -0.055, rx: 0.036, zf: 0.038 },
  { y: -0.12, rx: 0.03, zf: 0.033 },
  { y: -0.196, rx: 0.02, zf: 0.024 },
];

const PALMA = [
  { y: -0.004, rx: 0.012, zf: 0.017 },
  { y: -0.026, rx: 0.015, zf: 0.027 },
  { y: -0.058, rx: 0.014, zf: 0.032 },
  { y: -0.078, rx: 0.011, zf: 0.031 },
];

const DEDOS = [
  { nome: "Index", z: 0.0235, y: -0.074, comprimento: 0.066, raio: 0.0082 },
  { nome: "Middle", z: 0.008, y: -0.077, comprimento: 0.074, raio: 0.0085 },
  { nome: "Ring", z: -0.008, y: -0.076, comprimento: 0.068, raio: 0.0081 },
  { nome: "Pinky", z: -0.0228, y: -0.072, comprimento: 0.053, raio: 0.0071 },
];

const PE = [
  { z: -0.052, w: 0.016, h: 0.036 },
  { z: -0.038, w: 0.025, h: 0.062 },
  { z: -0.008, w: 0.028, h: 0.074 },
  { z: 0.03, w: 0.029, h: 0.064 },
  { z: 0.072, w: 0.034, h: 0.044 },
  { z: 0.11, w: 0.037, h: 0.027 },
];

const DEDOS_PE = [
  { x: -0.0255, w: 0.0106, comprimento: 0.043, h: 0.023 },
  { x: -0.0065, w: 0.0078, comprimento: 0.04, h: 0.019 },
  { x: 0.008, w: 0.0071, comprimento: 0.034, h: 0.018 },
  { x: 0.021, w: 0.0067, comprimento: 0.028, h: 0.017 },
  { x: 0.032, w: 0.006, comprimento: 0.02, h: 0.016 },
];

/** Mandíbula mais larga; a faixa dos olhos e da boca fica nas mesmas alturas do rosto expressivo. */
const PERFIL_CABECA = [
  { y: 1.63, rx: 0.044, zf: 0.022, zb: -0.068 },
  { y: 1.598, rx: 0.074, zf: 0.058, zb: -0.094 },
  { y: 1.555, rx: 0.092, zf: 0.086, zb: -0.112 },
  { y: 1.52, rx: 0.094, zf: 0.094, zb: -0.11 },
  { y: 1.488, rx: 0.092, zf: 0.088, zb: -0.102 },
  { y: 1.462, rx: 0.088, zf: 0.087, zb: -0.086 },
  { y: 1.44, rx: 0.086, zf: 0.088, zb: -0.064 },
  { y: 1.42, rx: 0.076, zf: 0.086, zb: -0.034 },
  { y: 1.404, rx: 0.054, zf: 0.082, zb: 0.002 },
  { y: 1.394, rx: 0.028, zf: 0.074, zb: 0.036 },
];

const ANEIS_NARIZ = [
  [[-0.0026, 1.478, 0.084], [0, 1.479, 0.09], [0.0026, 1.478, 0.084]],
  [[-0.008, 1.452, 0.083], [0, 1.456, 0.106], [0.008, 1.452, 0.083]],
  [[-0.0052, 1.446, 0.083], [0, 1.4475, 0.094], [0.0052, 1.446, 0.083]],
];

/** Glúteo mais firme e menos projetado que o do corpo feminino. */
const PERFIL_GLUTEO = [
  { y: 0.956, rx: 0.038, zf: 0.022, zb: 0.012, incl: 0 },
  { y: 0.94, rx: 0.058, zf: 0.034, zb: 0.026, incl: 0 },
  { y: 0.918, rx: 0.072, zf: 0.044, zb: 0.046, incl: 0 },
  { y: 0.89, rx: 0.076, zf: 0.048, zb: 0.054, incl: 0.04 },
  { y: 0.86, rx: 0.076, zf: 0.05, zb: 0.056, incl: 0.1 },
  { y: 0.834, rx: 0.07, zf: 0.048, zb: 0.052, incl: 0.16 },
  { y: 0.816, rx: 0.056, zf: 0.042, zb: 0.042, incl: 0.22 },
  { y: 0.804, rx: 0.034, zf: 0.028, zb: 0.024, incl: 0.26 },
];

export const FORMA_MASCULINA = {
  nome: "manequim-homem",
  corPele: COR_PELE,
  corJunta: COR_JUNTA,
  secoes: { TORAX, ABDOMEN_ALTO, ABDOMEN_BAIXO, PESCOCO, QUADRIL, COXA, CANELA, BRACO, ANTEBRACO, PALMA, PE, DEDOS, DEDOS_PE },
  juntas: { ombro: 0.032, cotovelo: 0.03, punho: 0.017, joelho: 0.044, tornozelo: 0.028 },
  peito: "peitoral",
  perfilGluteo: PERFIL_GLUTEO,
  cabelo: "curto",
  perfilCabeca: PERFIL_CABECA,
  aneisNariz: ANEIS_NARIZ,
  orelha: { x: 0.09, escala: 1.08 },
  coresRosto: {
    sobrancelha: "#3a2418",
    labio: "#7a4034",
    contornoBoca: "#5c2822",
  },
  tracoRosto: { espessuraSobrancelha: 1.7, asaCilio: 0.22, arcoSobrancelha: 0.002 },
};

/**
 * Manequim masculino low-poly: o mesmo esqueleto do manequim feminino, com proporção,
 * peitoral, rosto e corte curto próprios.
 * @param {{ detalhesPele?: boolean, coresRosto?: Record<string, string>, escalaGluteo?: number }} [opcoes]
 */
export function criarManequimMasculino({ detalhesPele = true, coresRosto = {}, escalaGluteo = 1 } = {}) {
  return criarManequimLowPoly({
    detalhesPele,
    coresRosto,
    expressao: "confiante",
    escalaGluteo,
    forma: FORMA_MASCULINA,
  });
}
