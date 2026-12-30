import { criarCaverna } from "./mapas/caverna/criar-caverna.js";
import { PONTO_INICIAL as PONTO_INICIAL_CAVERNA } from "./mapas/caverna/layout-caverna.js";
import { PONTO_INICIAL as PONTO_INICIAL_ESPACO, VITRINE as VITRINE_ESPACO, criarEspaco } from "./mapas/espaco/criar-espaco.js";
import { PONTO_INICIAL as PONTO_INICIAL_ALDEIA, VITRINE as VITRINE_ALDEIA, criarAldeiaGoblin } from "./mapas/aldeia-goblin/criar-aldeia-goblin.js";
import { criarFabrica } from "./mapas/fabrica/criar-fabrica.js";
import { PONTO_INICIAL } from "./mapas/fabrica/layout-fabrica.js";
import { criarFugaPalacio } from "./mapas/fuga-palacio/criar-fuga-palacio.js";
import { PONTO_INICIAL as PONTO_INICIAL_FUGA } from "./mapas/fuga-palacio/layout/layout-fuga.js";
import { criarPonteSelva } from "./mapas/ponte-selva/criar-ponte-selva.js";
import { PONTO_INICIAL as PONTO_INICIAL_PONTE } from "./mapas/ponte-selva/layout/layout-ponte.js";
import { criarVilaSelva } from "./mapas/vila-selva/criar-vila-selva.js";
import { PONTO_INICIAL as PONTO_INICIAL_VILA } from "./mapas/vila-selva/layout/layout-vila.js";
import { criarAldeiaSavana } from "./mapas/aldeia-savana/criar-aldeia-savana.js";
import { PONTO_INICIAL as PONTO_INICIAL_ALDEIA_SAVANA } from "./mapas/aldeia-savana/layout/layout-aldeia.js";
import { criarPrisao } from "./mapas/prisao/criar-prisao.js";
import { PONTO_INICIAL as PONTO_INICIAL_PRISAO } from "./mapas/prisao/layout-prisao.js";
import { criarSavanaCacada } from "./mapas/savana-cacada/criar-savana-cacada.js";
import { PONTO_INICIAL as PONTO_INICIAL_SAVANA } from "./mapas/savana-cacada/layout-cacada.js";
import { criarGinasio } from "./mapas/universidade/ginasio/criar-ginasio.js";
import { PONTO_INICIAL as PONTO_INICIAL_GINASIO } from "./mapas/universidade/ginasio/layout/layout-ginasio.js";
import { criarPalacioEgipcio } from "./mapas/palacio-egipcio/criar-palacio-egipcio.js";
import { PONTO_INICIAL as PONTO_INICIAL_PALACIO } from "./mapas/palacio-egipcio/layout/layout-palacio.js";

/**
 * Mapas da terceira pessoa. Os de teste são listas de caixas: a mesma definição gera a malha e
 * o colisor (ver cenario.js). Mapas autorais trazem `criar(fisica, contexto)` próprio.
 * Caixa: { tipo, centro: [x, y, z], medidas: [largura, altura, profundidade], giroX? }.
 * `alvos` (opcional): definições do campo de alvos (ver alvos/tipos-alvos.js).
 * `vitrine` (opcional): fila com um exemplar de cada corpo (ver vitrine-corpos.js).
 * `corpo` (opcional): corpo escolhido ao entrar no mapa.
 */

/**
 * Rampa que começa no chão em `zBase` e sobe na direção −Z com o ângulo pedido.
 * Devolve a caixa girada e a altura alcançada no topo.
 */
function rampa(x, zBase, largura, comprimento, graus, espessura = 0.2) {
  const a = (graus * Math.PI) / 180;
  const h = espessura / 2;
  return {
    caixa: {
      tipo: "rampa",
      centro: [x, (comprimento / 2) * Math.sin(a) - h * Math.cos(a), zBase - (comprimento / 2) * Math.cos(a) - h * Math.sin(a)],
      medidas: [largura, espessura, comprimento],
      giroX: a,
    },
    altura: comprimento * Math.sin(a),
    zTopo: zBase - comprimento * Math.cos(a),
  };
}

/** Bloco apoiado no chão (ou em `base`), dado pelo centro da planta e pelas medidas. */
function bloco(tipo, x, z, largura, altura, profundidade, base = 0) {
  return { tipo, centro: [x, base + altura / 2, z], medidas: [largura, altura, profundidade] };
}

const PISO = { tipo: "piso", centro: [0, -0.5, 0], medidas: [80, 1, 80] };

/** Rampas de 15°, 30° e 55° (essa não sobe), escada, caixas, muretas e corredor coberto. */
function montarPatio() {
  const caixas = [PISO];

  const rampas = [
    { x: -12, graus: 15, comprimento: 10 },
    { x: -8, graus: 30, comprimento: 6 },
    { x: -4, graus: 55, comprimento: 3.6, tipo: "aviso" },
  ];
  for (const r of rampas) {
    const { caixa, altura, zTopo } = rampa(r.x, -6, 3, r.comprimento, r.graus);
    if (r.tipo) caixa.tipo = r.tipo;
    caixas.push(caixa, bloco("rampa", r.x, zTopo - 2, 3, altura, 4));
  }

  const degraus = 14;
  const alturaDegrau = 0.18;
  const piso = 0.3;
  for (let i = 0; i < degraus; i += 1) {
    caixas.push(bloco("escada", 2, -6 - piso * (i + 0.5), 2.4, alturaDegrau * (i + 1), piso));
  }
  const topoEscada = degraus * alturaDegrau;
  caixas.push(bloco("escada", 2, -6 - piso * degraus - 2, 2.4, topoEscada, 4));

  caixas.push(
    bloco("caixa", 6, 2, 1, 0.3, 1),
    bloco("caixa", 7.5, 2, 1, 0.5, 1),
    bloco("caixa", 9, 2, 1, 1, 1),
    bloco("caixa", 9, 3.2, 1.4, 1.4, 1.4),
    bloco("caixa", 6.5, -2, 2, 0.8, 2),
    bloco("mureta", 0, 7, 6, 0.6, 0.3),
    bloco("mureta", -6, 7, 4, 1.1, 0.3),
  );

  const corredor = { x: 12, z: -4, comprimento: 10, vao: 1.4, altura: 3 };
  for (const lado of [-1, 1]) {
    caixas.push(
      bloco("parede", corredor.x + lado * (corredor.vao / 2 + 0.15), corredor.z, 0.3, corredor.altura, corredor.comprimento),
    );
  }
  caixas.push(
    bloco("parede", corredor.x, corredor.z - corredor.comprimento / 4, corredor.vao + 0.6, 0.3, corredor.comprimento / 2, corredor.altura),
  );

  for (const [x, z] of [
    [-10, 4],
    [-14, 10],
    [4, 12],
  ]) {
    caixas.push(bloco("parede", x, z, 0.6, 3.5, 0.6));
  }

  // Torre da escada de marinheiro (a escada vem de `escadasPatio`).
  const { x, z, lado, altura } = TORRE_PATIO;
  caixas.push(bloco("parede", x, z, lado, altura, lado));
  for (const [dx, dz, sx, sz] of [
    [0, -lado / 2 + 0.05, lado, 0.1],
    [-lado / 2 + 0.05, 0, 0.1, lado],
    [lado / 2 - 0.05, 0, 0.1, lado],
  ]) {
    caixas.push(bloco("mureta", x + dx, z + dz, sx, 1, sz, altura));
  }
  return caixas;
}

/** Torre de teste no pátio: escada de marinheiro na face +Z até o topo. */
const TORRE_PATIO = { x: -16, z: -16, lado: 3, altura: 4.2 };

function escadasPatio() {
  const { x, z, lado, altura } = TORRE_PATIO;
  return [{ id: "torre", x, z: z + lado / 2 + 0.3, topo: altura, direcao: "+z", ponte: 0.3 }];
}

/** Chão liso cercado por uma parede quadrada; as paredes se sobrepõem nos cantos para não abrir fresta. */
function montarArena() {
  const ladoInterno = 30;
  const altura = 3;
  const espessura = 0.5;
  const meio = ladoInterno / 2 + espessura / 2;
  const comprimento = ladoInterno + espessura * 2;
  return [
    PISO,
    bloco("parede", 0, -meio, comprimento, altura, espessura),
    bloco("parede", 0, meio, comprimento, altura, espessura),
    bloco("parede", -meio, 0, espessura, altura, comprimento),
    bloco("parede", meio, 0, espessura, altura, comprimento),
  ];
}

/**
 * Parque de tiro: balcão na linha de tiro (z = 3), faixas a cada 10 m e muro de contenção no fundo.
 * Esquerda: alvos que surgem, pêndulo e alvo grande ao longe; centro: alvos fixos, trilhos,
 * drones e o blindado; direita: placas que tombam, carrossel e alvo fixo distante.
 */
function montarParque() {
  const caixas = [
    PISO,
    bloco("balcao", -4.5, 3, 7, 1, 0.6),
    bloco("balcao", 4.5, 3, 7, 1, 0.6),
    bloco("parede", 0, -47, 46, 7, 1),
    bloco("parede", -23, -21, 1, 3, 52),
    bloco("parede", 23, -21, 1, 3, 52),
    bloco("caixa", 8, -10, 4.6, 0.9, 0.8),
  ];
  for (let z = -10; z >= -40; z -= 10) caixas.push(bloco("faixa", 0, z, 44, 0.02, 0.25));
  return caixas;
}

function alvosParque() {
  return [
    // Fixos em distâncias crescentes
    { tipo: "circular", posicao: [-2, 0, -8], raio: 0.45, altura: 1.35 },
    { tipo: "circular", posicao: [2.5, 0, -15], raio: 0.5, altura: 1.5 },
    { tipo: "circular", posicao: [8, 0, -18], raio: 0.6, altura: 1.6, giro: -0.3 },
    { tipo: "circular", posicao: [10, 0, -38], raio: 0.9, altura: 2.1, giro: -0.2 },
    { tipo: "circular", posicao: [-11, 0, -40], raio: 1.2, altura: 2.4, giro: 0.25 },
    // Placas que tombam, em cima do balcão do fundo
    ...[0, 1, 2, 3, 4].map((i) => ({ tipo: "placa", posicao: [6.2 + i * 0.9, 0.9, -10], tom: 0.85 + i * 0.09 })),
    // Que surgem do chão
    ...[-14, -12, -10, -8].map((x, i) => ({ tipo: "surpresa", posicao: [x, 0, -11 - (i % 2) * 2] })),
    // Em movimento
    { tipo: "trilho", posicao: [0, 0, -21], comprimento: 9, periodo: 5.5 },
    { tipo: "trilho", posicao: [0, 0, -33], comprimento: 14, periodo: 3.2, altura: 1.9, lado: 0.5, fase: 1.2 },
    { tipo: "pendulo", posicao: [-11, 0, -25], amplitude: 0.75 },
    { tipo: "carrossel", posicao: [11, 0, -27], raio: 1.9, quantidade: 5, velocidade: 0.85 },
    { tipo: "drone", centro: [0, 4.5, -27], amplitude: [6, 0.8, 3], frequencia: [0.45, 1.3, 0.62] },
    { tipo: "drone", centro: [-3, 6.5, -37], amplitude: [9, 1.2, 2], frequencia: [0.32, 0.9, 0.5], fase: 2 },
    // Só o tiro carregado quebra
    { tipo: "blindado", posicao: [0, 0, -40] },
  ];
}

export const MAPAS = {
  patio: {
    rotulo: "Pátio de testes",
    montar: montarPatio,
    escadas: escadasPatio,
    pontoInicial: [0, 0, 3],
    vitrine: { centro: [0, 0, -4], espaco: 1.25, rumo: 0 },
  },
  espaco: { rotulo: "Espaço", criar: criarEspaco, pontoInicial: PONTO_INICIAL_ESPACO, vitrine: VITRINE_ESPACO },
  "aldeia-goblin": { rotulo: "Aldeia goblin", criar: criarAldeiaGoblin, pontoInicial: PONTO_INICIAL_ALDEIA, vitrine: VITRINE_ALDEIA },
  arena: { rotulo: "Arena murada", montar: montarArena, pontoInicial: [0, 0, 0] },
  parque: { rotulo: "Parque de tiro", montar: montarParque, alvos: alvosParque, pontoInicial: [0, 0, 6] },
  fabrica: { rotulo: "Fábrica de Androides Pratas", criar: criarFabrica, pontoInicial: PONTO_INICIAL },
  caverna: { rotulo: "Caverna de Magma", criar: criarCaverna, pontoInicial: PONTO_INICIAL_CAVERNA },
  "fuga-palacio": { rotulo: "Fuga para o Palácio", criar: criarFugaPalacio, pontoInicial: PONTO_INICIAL_FUGA, corpo: "princesa" },
  "ponte-selva": { rotulo: "Ponte da Selva", criar: criarPonteSelva, pontoInicial: PONTO_INICIAL_PONTE },
  "vila-selva": { rotulo: "Vila da Selva", criar: criarVilaSelva, pontoInicial: PONTO_INICIAL_VILA },
  "aldeia-savana": { rotulo: "Aldeia da Savana", criar: criarAldeiaSavana, pontoInicial: PONTO_INICIAL_ALDEIA_SAVANA, corpo: "ayla" },
  prisao: { rotulo: "Prisão de Segurança Máxima", criar: criarPrisao, pontoInicial: PONTO_INICIAL_PRISAO, corpo: "glacia" },
  "savana-cacada": { rotulo: "Caçada de Zebras", criar: criarSavanaCacada, pontoInicial: PONTO_INICIAL_SAVANA, corpo: "guerreira-savana" },
  ginasio: { rotulo: "Ginásio da Universidade", criar: criarGinasio, pontoInicial: PONTO_INICIAL_GINASIO },
  "palacio-egipcio": { rotulo: "Palácio Egípcio", criar: criarPalacioEgipcio, pontoInicial: PONTO_INICIAL_PALACIO, corpo: "princesa-egipcia" },
};
export const MAPA_PADRAO = "patio";
