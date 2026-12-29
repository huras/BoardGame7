import { hash } from "./geometria-babel.js";

/**
 * Planta das casas dos terraços em coordenadas locais da casa (metros):
 * x tangente, y para cima a partir do piso do terraço, z radial (positivo
 * para fora da torre). A porta fica na parede da frente (z = -D/2), voltada
 * para a torre e para o caminho dos terraços. A mesma planta alimenta a
 * malha, a colisão e os moradores.
 */

export const ESPESSURA_PAREDE_CASA = 0.35;
export const ESPESSURA_TELHADO_CASA = 0.3;
export const ALTURA_MURETA_CASA = 0.45;
export const BEIRAL_CASA = 0.15;
export const PORTA_CASA = { meia: 0.78, altura: 2.55 };
export const JANELA_CASA = { meia: 0.45, peitoril: 1.3, topo: 2.35 };

export const MOVEL = {
  CAMA: 0,
  MESA: 1,
  BANCO: 2,
  LAREIRA: 3,
  JARRO: 4,
  ESTEIRA: 5,
  PRATELEIRA: 6,
  CESTO: 7,
};

/** O que cada morador está fazendo (o construtor traduz em pose e ferramenta). */
export const ATIVIDADE = { COMER: 0, ESCREVER: 1, CONVERSAR: 2, COZINHAR: 3, DORMIR: 4 };

/** Altura do colchão da cama das casas (topo do enchimento). */
export const COLCHAO_CASA = 0.46;

/** Móveis que bloqueiam a passagem (os demais são finos ou presos na parede). */
const MOVEL_SOLIDO = [true, true, false, true, true, false, false, true];

const cachePlantas = new Map();

function planejar(idx, casa) {
  const W = casa.largura;
  const D = casa.profundidade;
  const H = casa.altura;
  const T = ESPESSURA_PAREDE_CASA;
  const xi = W / 2 - T;
  const zi = D / 2 - T;
  const s = idx * 31 + casa.indice + 1;
  const h = (k) => hash(s, 5000 + k);

  const folgaPorta = W - 2 * T - 2 * PORTA_CASA.meia - 2.2;
  const portaX = (h(1) - 0.5) * Math.max(0, folgaPorta);
  const lado = portaX <= 0 ? 1 : -1;

  const janelas = [];
  for (const dx of [-2.5, 2.5]) {
    const x = portaX + dx;
    if (Math.abs(x) < xi - 0.9 && h(20 + dx) < 0.85) janelas.push({ parede: "frente", u: x });
  }
  const nFundo = W > 9 ? 2 : 1;
  for (let j = 0; j < nFundo; j++) {
    const u = nFundo === 1 ? -lado * 0.6 : (j === 0 ? -1 : 1) * W * 0.22;
    janelas.push({ parede: "fundo", u });
  }
  if (D > 5.4 && h(31) < 0.75) janelas.push({ parede: lado > 0 ? "direita" : "esquerda", u: -0.4 + (h(33) - 0.5) * 0.6 });

  const moveis = [];
  const movel = (tipo, x, z, sx, sy, sz, y = 0) => {
    const m = { tipo, x, z, sx, sy, sz, y, solido: MOVEL_SOLIDO[tipo] };
    moveis.push(m);
    return m;
  };

  const cama = movel(MOVEL.CAMA, lado * (xi - 1.06), zi - 0.53, 2.1, 0.5, 1.05);
  const lareira = movel(MOVEL.LAREIRA, -lado * (xi - 0.62), zi - 0.62, 1.1, 0.38, 1.1);
  const mesaX = (-portaX * 0.35 + lado * 0.2);
  const mesaZ = Math.min(0.1, zi - 2.4);
  const mesa = movel(MOVEL.MESA, mesaX, mesaZ, 1.6, 0.78, 0.82);
  movel(MOVEL.BANCO, mesaX, mesaZ - 0.78, 1.35, 0.45, 0.32);
  movel(MOVEL.BANCO, mesaX, mesaZ + 0.78, 1.35, 0.45, 0.32);
  movel(MOVEL.ESTEIRA, mesaX, mesaZ, 2.6, 0.02, 2.2);
  const ladoJarros = portaX > 0 ? -1 : 1;
  const nJarros = 2 + Math.floor(h(40) * 2);
  for (let j = 0; j < nJarros; j++) {
    movel(MOVEL.JARRO, ladoJarros * (xi - 0.32 - j * 0.58), -zi + 0.34, 0.5, 0.85 - j * 0.08, 0.5);
  }
  movel(MOVEL.PRATELEIRA, -lado * (xi - 0.17), -0.3, 0.34, 0.05, 1.7, 1.55);
  if (h(41) < 0.7) movel(MOVEL.CESTO, cama.x - lado * 1.45, cama.z, 0.5, 0.45, 0.5);

  const portaAberta = h(9) < 0.45;
  const moradores = [
    {
      atividade: h(50) < 0.45 ? ATIVIDADE.COMER : h(50) < 0.7 ? ATIVIDADE.ESCREVER : ATIVIDADE.CONVERSAR,
      x: mesa.x + (h(56) - 0.5) * 0.6, z: mesaZ - 0.78 - 0.05, giro: 0, semente: h(51),
    },
  ];
  if (h(57) < 0.5) {
    moradores.push({
      atividade: h(58) < 0.5 ? ATIVIDADE.COMER : ATIVIDADE.CONVERSAR,
      x: mesa.x + (h(59) - 0.5) * 0.6, z: mesaZ + 0.78 + 0.05, giro: Math.PI, semente: h(60),
    });
  }
  if (h(52) < 0.7) {
    moradores.push({ atividade: ATIVIDADE.COZINHAR, x: lareira.x + lado * 0.78, z: lareira.z + lado * 0.34, giro: -lado * Math.PI / 2, semente: h(53) });
  }
  if (h(61) < 0.35) {
    moradores.push({ atividade: ATIVIDADE.DORMIR, x: cama.x - lado * 1.0, z: cama.z, giro: -lado * Math.PI / 2, semente: h(62) });
  }
  const andarilho = portaAberta
    ? { x: portaX + (h(54) - 0.5) * 0.4, z0: -D / 2 - 3.2, z1: mesaZ - 1.4, semente: h(55) }
    : null;

  return {
    W, D, H, T, xi, zi, portaX, janelas, moveis, moradores, andarilho, portaAberta,
    lampada: { x: lareira.x, y: 0.65, z: lareira.z },
    semente: h(10),
  };
}

/** Planta (memorizada) da casa `casa` do terraço `idx`. */
export function plantaCasa(idx, casa) {
  const chave = idx * 100 + casa.indice;
  let planta = cachePlantas.get(chave);
  if (!planta) {
    if (cachePlantas.size > 400) cachePlantas.clear();
    planta = planejar(idx, casa);
    cachePlantas.set(chave, planta);
  }
  return planta;
}

/** Ponto local (x, z) da casa para o mundo; devolve em `saida`. */
export function localParaMundoCasa(casa, x, z, saida) {
  const c = Math.cos(casa.angulo);
  const s = Math.sin(casa.angulo);
  const cx = casa.raio * s;
  const cz = casa.raio * c;
  saida.x = cx + x * c + z * s;
  saida.z = cz - x * s + z * c;
  return saida;
}

