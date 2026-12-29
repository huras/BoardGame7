import * as THREE from "three";
import { OSSO, COR, REGIAO, FERRAMENTA, peca, bloco, juntarPecas } from "./rig-pessoa.js";
import { CABELO } from "./corpo-pessoa.js";

/**
 * Penteados procedurais. Cada estilo é uma geometria à parte, toda no osso
 * da cabeça, desenhada num InstancedMesh próprio: quem usa um estilo só paga
 * os vértices dele. `aMolde.a` é o peso do balanço (0 = preso ao couro
 * cabeludo, 1 = ponta solta), usado pelo shader para as tranças balançarem.
 */

const CENTRO_CABECA = new THREE.Vector3(0, 1.585, 0.01);
const NUCA_Y = 1.6;
const COMPRIMENTO_BALANCO = 0.45;
const N = FERRAMENTA.NENHUMA;
const EIXO_Y = new THREE.Vector3(0, 1, 0);

function balancoPorAltura(x, y, z, m) {
  m.a = Math.min(1, Math.max(0, (NUCA_Y - y) / COMPRIMENTO_BALANCO));
}

function fio(geo, cor = COR.TUNICA) {
  return peca(geo, OSSO.CABECA, cor, N, REGIAO.CABELO);
}

function solto(geo, cor = COR.TUNICA) {
  return peca(geo, OSSO.CABECA, cor, N, REGIAO.CABELO, balancoPorAltura);
}

/** Couro cabeludo: calota um pouco maior que o crânio, com a linha da testa mais alta que a nuca. */
function touca(abertura = 1.85, inclinacao = -0.4, folga = 1) {
  const g = new THREE.SphereGeometry(0.13 * folga, 12, 7, 0, Math.PI * 2, 0, abertura);
  g.rotateX(inclinacao);
  g.scale(0.97, 1.08, 1.02);
  g.translate(CENTRO_CABECA.x, CENTRO_CABECA.y, CENTRO_CABECA.z - 0.01);
  return g;
}

/** Ponto na superfície do couro cabeludo na direção (azimute a partir da testa, elevação). */
function noCouro(azimute, elevacao, afastar = 0) {
  const r = 0.13 + afastar;
  const c = Math.cos(elevacao);
  return new THREE.Vector3(
    CENTRO_CABECA.x + Math.sin(azimute) * c * r * 0.97,
    CENTRO_CABECA.y + Math.sin(elevacao) * r * 1.08,
    CENTRO_CABECA.z + Math.cos(azimute) * c * r * 1.02,
  );
}

/** Mecha cilíndrica de `de` até `ate`, afinando na ponta, com segmentos para curvar no balanço. */
function mecha(de, ate, raioRaiz, raioPonta, lados = 4, segmentos = 4) {
  const direcao = new THREE.Vector3().subVectors(ate, de);
  const comprimento = direcao.length();
  const g = new THREE.CylinderGeometry(raioRaiz, raioPonta, comprimento, lados, segmentos);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(EIXO_Y, direcao.normalize().negate()));
  const meio = new THREE.Vector3().addVectors(de, ate).multiplyScalar(0.5);
  g.translate(meio.x, meio.y, meio.z);
  return g;
}

/** Mechas caindo por trás dos ombros: as das laterais vão para trás para não entrar no tronco. */
function cortina(quantidade, yPonta, raio, { arco = [1.2, 5.08], cuffs = false } = {}) {
  const partes = [];
  for (let k = 0; k < quantidade; k++) {
    const t = quantidade === 1 ? 0.5 : k / (quantidade - 1);
    const az = arco[0] + (arco[1] - arco[0]) * t;
    const raiz = noCouro(az, -0.05 - 0.15 * Math.abs(Math.cos(az)), -0.004);
    const lateral = Math.sin(az);
    const ponta = new THREE.Vector3(
      lateral * 0.12,
      yPonta + (k % 3) * 0.035,
      -0.17 - 0.05 * Math.abs(lateral) + Math.cos(az) * 0.03,
    );
    partes.push(solto(mecha(raiz, ponta, raio, raio * 0.75)));
    if (cuffs && k % 3 === 1) {
      const p = new THREE.Vector3().lerpVectors(raiz, ponta, 0.72);
      const ao = new THREE.Vector3().subVectors(ponta, raiz).normalize();
      const anel = mecha(p.clone().addScaledVector(ao, -0.015), p.clone().addScaledVector(ao, 0.015), raio * 1.45, raio * 1.45, 6, 1);
      partes.push(solto(anel, COR.OURO));
    }
  }
  return partes;
}

function esfera(raio, detalhe, x, y, z) {
  return new THREE.IcosahedronGeometry(raio, detalhe).translate(x, y, z);
}

const ESTILOS = {
  [CABELO.CURTO]: () => [fio(touca(1.85, -0.42))],

  [CABELO.AFRO]: () => {
    const g = new THREE.IcosahedronGeometry(0.2, 1);
    g.scale(1.05, 0.92, 1).translate(0, 1.67, -0.06);
    return [fio(touca(1.9, -0.4)), fio(g)];
  },

  [CABELO.COQUE]: () => [
    fio(touca(1.75, -0.45)),
    fio(new THREE.CylinderGeometry(0.045, 0.06, 0.06, 8).translate(0, 1.735, -0.03)),
    fio(esfera(0.078, 1, 0, 1.8, -0.035)),
  ],

  [CABELO.BANTU]: () => {
    const partes = [fio(touca(1.7, -0.4))];
    const nos = [
      [0, 1.25], [0.9, 0.75], [-0.9, 0.75], [2.3, 0.65], [-2.3, 0.65], [Math.PI, 0.45], [1.6, 0.25], [-1.6, 0.25],
    ];
    for (const [az, el] of nos) {
      const p = noCouro(az, el, 0.025);
      partes.push(fio(esfera(0.04, 0, p.x, p.y, p.z)));
    }
    return partes;
  },

  [CABELO.TRANCAS]: () => [fio(touca(1.9, -0.38)), ...cortina(15, 1.12, 0.017, { cuffs: true })],

  [CABELO.RABO]: () => {
    const raiz = new THREE.Vector3(0, 1.67, -0.13);
    return [
      fio(touca(1.8, -0.4)),
      fio(esfera(0.042, 0, raiz.x, raiz.y, raiz.z)),
      solto(mecha(raiz, new THREE.Vector3(0, 1.2, -0.21), 0.036, 0.014, 6, 5)),
    ];
  },

  [CABELO.CACHOS]: () => {
    const volume = new THREE.IcosahedronGeometry(0.15, 1);
    volume.scale(1.05, 0.72, 1.05).translate(0, 1.69, -0.03);
    const partes = [fio(touca(1.9, -0.38)), fio(volume)];
    const camadas = [
      [1.6, 0.145, 1.2, 5.08, 9],
      [1.5, 0.15, 1.5, 4.78, 8],
      [1.4, 0.15, 1.9, 4.38, 6],
      [1.32, 0.14, 2.3, 3.98, 4],
    ];
    for (const [y, r, a0, a1, n] of camadas) {
      for (let k = 0; k < n; k++) {
        const az = a0 + ((a1 - a0) * k) / (n - 1);
        const x = Math.sin(az) * r;
        const z = Math.min(Math.cos(az) * r - 0.02, y < 1.45 ? -0.13 : 1);
        const cacho = esfera(0.052, 0, x, y, z);
        partes.push(y < 1.45 ? solto(cacho) : fio(cacho));
      }
    }
    return partes;
  },

  [CABELO.TURBANTE]: () => {
    const faixa = new THREE.CylinderGeometry(0.138, 0.128, 0.13, 10);
    faixa.rotateX(-0.38).translate(0, 1.665, -0.02);
    const volume = new THREE.IcosahedronGeometry(0.13, 1);
    volume.scale(1.08, 0.78, 1.35).rotateX(-0.45).translate(0, 1.75, -0.085);
    const dobra = new THREE.TorusGeometry(0.1, 0.028, 5, 10);
    dobra.rotateX(Math.PI / 2 - 0.4).translate(0, 1.71, -0.03);
    return [fio(faixa), fio(volume), fio(dobra), fio(esfera(0.036, 0, 0, 1.725, 0.12))];
  },

  [CABELO.TWISTS]: () => {
    const partes = [fio(touca(1.75, -0.42))];
    for (let anel = 0; anel < 3; anel++) {
      const el = 0.35 + anel * 0.38;
      const n = 8 - anel * 2;
      for (let k = 0; k < n; k++) {
        const az = (k / n) * Math.PI * 2 + anel * 0.4;
        if (anel === 0 && Math.cos(az) > 0.55) continue;
        const raiz = noCouro(az, el, -0.004);
        const ponta = noCouro(az, el + 0.05, 0.055);
        partes.push(fio(mecha(raiz, ponta, 0.02, 0.008, 4, 1)));
      }
    }
    return partes;
  },

  [CABELO.DREADS]: () => [fio(touca(1.85, -0.4)), ...cortina(11, 1.36, 0.022, { arco: [1.35, 4.93] })],
};

/** Geometria de cada penteado, indexada pelo valor de CABELO (null = raspado). */
export function criarGeometriasCabelo() {
  const geometrias = [];
  for (const id of Object.values(CABELO)) {
    const estilo = ESTILOS[id];
    geometrias[id] = estilo ? juntarPecas(estilo()) : null;
  }
  return geometrias;
}

/** Barba cheia no queixo e na mandíbula, com bigode. */
export function criarGeometriaBarba() {
  const queixo = new THREE.IcosahedronGeometry(0.07, 1);
  queixo.scale(1.35, 0.95, 0.85).translate(0, 1.495, 0.07);
  return juntarPecas([fio(queixo), fio(bloco(0.075, 0.016, 0.02, 0, 1.543, 0.128))]);
}
