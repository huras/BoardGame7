import * as THREE from "three";
import {
  ARTICULACAO,
  OSSO,
  COR,
  REGIAO,
  FERRAMENTA,
  peca,
  bloco,
  cilindro,
  ferramentas,
  juntarPecas,
} from "./rig-pessoa.js";

/**
 * Corpo-base neutro das pessoas. As proporções de cada um (altura, peso,
 * ombros, busto, cintura, quadril, comprimento da saia) são aplicadas no
 * vertex shader a partir da região de cada vértice, então homens e mulheres
 * dividem a mesma malha e a multidão continua num só draw call.
 */

/** Altura da cintura da saia e quantos segmentos ela tem em volta (a fenda fica na coluna 1). */
export const SAIA = { topo: 0.95, lados: 12, colunaFenda: 1 };
const ANEIS_SAIA = [0, 0.22, 0.48, 0.74, 1];
const ALTURA_NOMINAL_SAIA = 0.6;
const LIMITE_PELVE = 0.951;

/**
 * Superfície de revolução elíptica. `aneis` em y crescente: [y, raioX, raioZ].
 * Indexada, para os anéis serem compartilhados entre faixas vizinhas.
 */
function torno(aneis, lados, { tampaBase = false, tampaTopo = false, invertida = false } = {}) {
  const posicoes = [];
  const indices = [];
  const linha = lados + 1;
  for (const [y, rx, rz] of aneis) {
    for (let j = 0; j <= lados; j++) {
      const a = (j / lados) * Math.PI * 2;
      posicoes.push(Math.sin(a) * rx, y, Math.cos(a) * rz);
    }
  }
  const tri = (a, b, c) => (invertida ? indices.push(a, c, b) : indices.push(a, b, c));
  for (let i = 0; i < aneis.length - 1; i++) {
    for (let j = 0; j < lados; j++) {
      const a = i * linha + j;
      const b = a + 1;
      const c = a + linha;
      const d = c + 1;
      tri(a, b, d);
      tri(a, d, c);
    }
  }
  if (tampaBase) {
    const centro = posicoes.length / 3;
    posicoes.push(0, aneis[0][0] - 0.02, 0);
    for (let j = 0; j < lados; j++) tri(centro, j + 1, j);
  }
  if (tampaTopo) {
    const centro = posicoes.length / 3;
    const ultimo = aneis.length - 1;
    posicoes.push(0, aneis[ultimo][0] + 0.01, 0);
    for (let j = 0; j < lados; j++) tri(centro, ultimo * linha + j, ultimo * linha + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(posicoes, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Pelve presa ao quadril e o resto ao tronco: a faixa da cintura estica ao curvar. */
function ossoPorAltura(x, y, z, m) {
  m.osso = y <= LIMITE_PELVE ? OSSO.QUADRIL : OSSO.TRONCO;
}

/** Busto e glúteos guardam o lado em `aMolde.b` (o centro de cada um é reconstruído no shader). */
function marcarLado(lado) {
  return (x, y, z, m) => {
    m.b = lado;
  };
}

function esfera(raio, detalhe, x, y, z) {
  return new THREE.IcosahedronGeometry(raio, detalhe).translate(x, y, z);
}

/**
 * Saia em círculo unitário: o shader recalcula raio e altura com o
 * quadril e o comprimento da pessoa. `aMolde.a` = 0 na cintura e 1 na barra;
 * `aMolde.b` = 1 do lado esquerdo e 0 do direito (qual coxa a barra segue).
 */
function saia() {
  const aneis = ANEIS_SAIA.map((v) => [SAIA.topo - v * ALTURA_NOMINAL_SAIA, 1, 1]).reverse();
  const moldeSaia = (x, y, z, m) => {
    m.a = (SAIA.topo - y) / ALTURA_NOMINAL_SAIA;
    m.b = Math.min(1, Math.max(0, 0.5 + x * 0.6));
  };
  return [
    peca(torno(aneis, SAIA.lados), OSSO.QUADRIL, COR.SAIA, FERRAMENTA.NENHUMA, REGIAO.SAIA, moldeSaia),
    peca(torno(aneis, SAIA.lados, { invertida: true }), OSSO.QUADRIL, COR.SAIA, FERRAMENTA.NENHUMA, REGIAO.SAIA, moldeSaia),
  ];
}

function tronco() {
  const N = FERRAMENTA.NENHUMA;
  const L = 10;
  return [
    peca(
      torno([[0.76, 0.12, 0.09], [0.8, 0.185, 0.125], [0.87, 0.205, 0.14], [0.95, 0.198, 0.136]], L, { tampaBase: true }),
      OSSO.QUADRIL, COR.SAIA, N, REGIAO.PELVE,
    ),
    peca(torno([[0.935, 0.207, 0.144], [0.985, 0.197, 0.138]], L), OSSO.QUADRIL, COR.COURO, N, REGIAO.PELVE, ossoPorAltura),
    peca(torno([[0.95, 0.198, 0.136], [1.03, 0.172, 0.124], [1.12, 0.18, 0.13]], L), OSSO.TRONCO, COR.TUNICA, N, REGIAO.VENTRE, ossoPorAltura),
    peca(
      torno(
        [[1.12, 0.18, 0.13], [1.2, 0.198, 0.136], [1.28, 0.212, 0.132], [1.35, 0.222, 0.122], [1.42, 0.16, 0.095], [1.47, 0.075, 0.065]],
        L,
        { tampaTopo: true },
      ),
      OSSO.TRONCO, COR.TUNICA, N, REGIAO.PEITO,
    ),
    peca(cilindro(0.052, 0.062, 0.13, 7, 0, 1.47, 0.005), OSSO.TRONCO, COR.PELE, N, REGIAO.PESCOCO),
  ];
}

function cabeca() {
  const N = FERRAMENTA.NENHUMA;
  const cranio = new THREE.IcosahedronGeometry(0.122, 1);
  cranio.scale(0.95, 1.1, 1).translate(0, 1.585, 0.01);
  const partes = [
    peca(cranio, OSSO.CABECA, COR.PELE, N, REGIAO.CABECA),
    peca(bloco(0.04, 0.05, 0.045, 0, 1.565, 0.125), OSSO.CABECA, COR.PELE, N, REGIAO.CABECA),
  ];
  for (const lado of [1, -1]) {
    const argola = new THREE.TorusGeometry(0.02, 0.005, 4, 8);
    argola.rotateY(Math.PI / 2).translate(lado * 0.117, 1.5, 0.005);
    partes.push(peca(argola, OSSO.CABECA, COR.OURO, N, REGIAO.BRINCO));
  }
  return partes;
}

function membros() {
  const A = ARTICULACAO;
  const N = FERRAMENTA.NENHUMA;
  const partes = [];
  for (const lado of [1, -1]) {
    const e = lado > 0;
    const x = lado * A.ladoQuadril;
    const coxa = e ? OSSO.COXA_E : OSSO.COXA_D;
    const canela = e ? OSSO.CANELA_E : OSSO.CANELA_D;
    partes.push(
      peca(cilindro(0.088, 0.07, 0.46, 8, x, 0.64, 0), coxa, COR.SAIA, N, REGIAO.COXA),
      peca(cilindro(0.064, 0.044, 0.42, 7, x, 0.25, 0), canela, COR.PELE, N, REGIAO.CANELA),
      peca(bloco(0.11, 0.06, 0.24, x, 0.03, 0.05), canela, COR.COURO),
      peca(esfera(0.07, 1, lado * 0.08, 1.215, 0.06), OSSO.TRONCO, COR.TUNICA, N, REGIAO.BUSTO, marcarLado(lado)),
      peca(esfera(0.082, 0, lado * 0.078, 0.85, -0.06), OSSO.QUADRIL, COR.SAIA, N, REGIAO.GLUTEO, marcarLado(lado)),
    );
    const xo = lado * A.ladoOmbro;
    const braco = e ? OSSO.BRACO_E : OSSO.BRACO_D;
    const antebraco = e ? OSSO.ANTEBRACO_E : OSSO.ANTEBRACO_D;
    const mao = e ? OSSO.MAO_E : OSSO.MAO_D;
    partes.push(
      peca(esfera(0.066, 1, xo - lado * 0.008, 1.335, 0), braco, COR.TUNICA, N, REGIAO.BRACO),
      peca(cilindro(0.062, 0.05, 0.32, 7, xo, 1.2, 0), braco, COR.TUNICA, N, REGIAO.BRACO),
      peca(cilindro(0.047, 0.036, 0.3, 7, xo, 0.93, 0), antebraco, COR.PELE, N, REGIAO.ANTEBRACO),
      peca(cilindro(0.036, 0.034, 0.05, 6, xo, 0.79, 0), mao, COR.PELE),
      peca(bloco(0.065, 0.1, 0.095, xo, 0.735, 0.015), mao, COR.PELE),
    );
  }
  partes.push(...cargaDeTijolos());
  return partes;
}

/** Carga na cabeça: duas fiadas cruzadas de tijolos pequenos no lugar do antigo bloco. */
function cargaDeTijolos() {
  const N = FERRAMENTA.NENHUMA;
  const partes = [];
  for (let f = 0; f < 2; f++) {
    const y = 1.84 + f * 0.12;
    for (let i = 0; i < 2; i++) {
      const lado = i === 0 ? -1 : 1;
      const tijolo = f === 0
        ? bloco(0.23, 0.11, 0.32, lado * 0.125, y, 0.1)
        : bloco(0.48, 0.11, 0.155, 0, y, 0.1 + lado * 0.085);
      partes.push(peca(tijolo, OSSO.CARGA, COR.CARGA, N, REGIAO.CARGA));
    }
  }
  return partes;
}

export function criarGeometriaPessoa() {
  return juntarPecas([...tronco(), ...saia(), ...cabeca(), ...membros(), ...ferramentas()]);
}
