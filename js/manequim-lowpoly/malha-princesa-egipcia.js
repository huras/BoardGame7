/**
 * Princesa egípcia: corpo e nuca pintados de azul, com o rosto e os seios na cor natural da pele,
 * peruca de tranças com anéis de ouro, véu longo e traje de ouro e lápis-lazúli.
 */
import * as THREE from "three";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { criarCabeloPrincesaEgipcia } from "./cabelo-princesa-egipcia.js";
import { moldarCorpoCheio } from "./corpo-chefe.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { criarTrajePrincesaEgipcia } from "./traje-princesa-egipcia.js";

const { lerp, smoothstep } = THREE.MathUtils;

const CORES = { pele: 0xd49c78, pintura: 0x1f62b8, cabelo: 0x0a1228 };

const CORES_ROSTO = {
  esclera: "#ece8e2",
  irisEscura: "#1e100a",
  irisMedia: "#5a341c",
  irisClara: "#94603a",
  contornoIris: "#140a06",
  cilios: "#06080f",
  sobrancelha: "#0a1024",
  labio: "#a85a4a",
  contornoBoca: "#6e3026",
};

const PIGMENTOS = {
  areola: [0.78, 0.6, 0.56],
  mamilo: [0.68, 0.48, 0.45],
  umbigo: [0.45, 0.45, 0.58],
  vulva: [0.64, 0.6, 0.74],
  mucosa: [0.6, 0.5, 0.72],
};

/** Busto médio, cintura fina e quadril arredondado. */
const FORMA = {
  porte: [
    [0.1, 1.0, 1.0, 1.0],
    [0.3, 1.01, 1.01, 1.02],
    [0.48, 1.01, 1.01, 1.01],
    [0.64, 1.06, 1.04, 1.02],
    [0.78, 1.08, 1.05, 1.03],
    [0.87, 1.09, 1.03, 1.06],
    [0.95, 1.04, 1.0, 1.03],
    [1.03, 0.93, 0.94, 0.96],
    [1.08, 0.93, 0.94, 0.96],
    [1.16, 0.99, 0.99, 1.0],
    [1.3, 1.0, 1.0, 1.0],
  ],
  seio: { x: 0.062, y: 1.214, z: 0.08 },
  busto: { dentro: 0.05, fora: 0.047, cima: 0.066, baixo: 0.052, rz: 0.05, inclinacao: 0.32 },
  torax: 0.9,
  nadegas: 0.005,
  bracos: 0,
};

const PORTE = { moldar: (p, i, w) => moldarCorpoCheio(p, i, w, FORMA), seio: FORMA.seio, escalaMamilo: 0.75 };

/** Região de cada seio que fica sem a pintura azul. */
const SEIO_NU = { x: 0.067, y: 1.216, z: 0.11, dentro: 0.054, fora: 0.06, cima: 0.076, baixo: 0.061, fundo: 0.062 };

/**
 * Distância aproximada (em metros) até a borda da pintura azul: positiva onde a pele fica natural.
 * O volume abraça o seio, deixa uma faixa azul no meio do peito, sobe até o colar e fecha numa
 * curva contínua na lateral, antes de chegar ao braço.
 */
function distanciaDaPintura(x, y, z) {
  const { dentro, fora, cima, baixo, fundo } = SEIO_NU;
  const dx = Math.abs(x) - SEIO_NU.x;
  const dy = y - SEIO_NU.y;
  const rx = lerp(dentro, fora, smoothstep(dx, -0.02, 0.02));
  const ry = lerp(baixo, cima, smoothstep(dy, -0.02, 0.02));
  /* Só a parte de trás do volume tem limite; em cima ele recua junto com o peito. */
  const dz = Math.max(0, SEIO_NU.z - 0.03 * smoothstep(dy, 0, 0.08) - z);
  return (1 - Math.hypot(dx / rx, dy / ry, dz / fundo)) * 0.07;
}

/**
 * Na cabeça a pintura cobre tudo atrás das orelhas. A borda é uma reta que acompanha a parte de
 * trás da orelha, desce até o canto do maxilar e sobe pelo alto da cabeça.
 */
function distanciaNaCabeca(x, y, z) {
  return z - (-0.022 - 0.35 * (y - 1.48));
}

function marcarPeleNua(geo, distancia) {
  const { position } = geo.attributes;
  const distancias = new Float32Array(position.count);
  for (let i = 0; i < position.count; i += 1) {
    distancias[i] = distancia(position.getX(i), position.getY(i), position.getZ(i));
  }
  geo.setAttribute("peleNua", new THREE.BufferAttribute(distancias, 1));
}

/** Pinta de azul o corpo e a parte de trás da cabeça, deixando rosto, orelhas e seios naturais. */
function pintarCorpo(base, corpo) {
  marcarPeleNua(corpo.geometry, distanciaDaPintura);
  const cabeca = base.modelo.Head.children.find((o) => o.isMesh && o.material === base.materialPele);
  marcarPeleNua(cabeca.geometry, distanciaNaCabeca);

  const pele = new THREE.Color(CORES.pele);
  const azul = new THREE.Color(CORES.pintura);
  const tinta = new THREE.Color(azul.r / pele.r, azul.g / pele.g, azul.b / pele.b);
  const material = base.materialPele.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTinta = { value: tinta };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float peleNua;\nvarying float vPeleNua;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPeleNua = peleNua;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uTinta;\nvarying float vPeleNua;")
      .replace("#include <color_fragment>", `#include <color_fragment>
float bordaPintura = max( fwidth( vPeleNua ) * 0.75, 0.0008 );
diffuseColor.rgb *= mix( uTinta, vec3( 1.0 ), smoothstep( -bordaPintura, bordaPintura, vPeleNua ) );`);
  };
  material.customProgramCacheKey = () => "pintura-egipcia";
  corpo.material = material;
  cabeca.material = material;
  base.disposaveis.push(material);
}

/** Princesa egípcia com o traje completo, as tranças com física e o véu que balança. */
export function criarPrincesaEgipcia() {
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.2, asaCilio: 1.4, batom: 1.1 },
    expressao: "serena",
  });
  const { modelo, materialPele } = base;
  const sorteio = criarSorteio(233);
  tingirPele(base, CORES.pele);
  materialPele.roughness = 0.6;
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.2, tinta: 0.3, brilho: 0.08, corBrilho: [0.14, 0.24, 0.6] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: PIGMENTOS, porte: PORTE, molde: "princesa-egipcia" });
  corpo.userData.porte = "princesa-egipcia";
  pintarCorpo(base, corpo);
  /* O traje não tem top: o torso fica sempre à mostra. */
  definirFormaCorpo(corpo, "semTop", true);

  const traje = criarTrajePrincesaEgipcia(base, corpo);
  const cabelo = criarCabeloPrincesaEgipcia(base, sorteio, traje.apoio);

  const pecas = Object.fromEntries(Object.entries(traje.malhas).map(([id, malhas]) => [id, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    if (id === "saia-egipcia") definirFormaCorpo(corpo, "semCalca", !vestida);
  }]));

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "princesa-egipcia";
  return {
    ...base,
    cabelo,
    fisicas: [cabelo, traje.veu, traje.saia],
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
