/** Peças comuns dos penteados de dreads. */
import * as THREE from "three";
import { COR_CABELO } from "./cabelo.js";
import { raioPorTrechos, tuboDeCabelo } from "./cabelo-mechas.js";
import { malhaDeAneis } from "./geometria.js";

const { lerp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

export const FISICA_DREAD = {
  gravidade: V(0, -6, 0),
  amortecimento: 0.88,
  rigidezRaiz: 0.45,
  rigidezPonta: 0.14,
  rigidezHorizontal: 0.8,
};
const raioDread = raioPorTrechos([[0, 0.004], [0.08, 0.0105], [0.85, 0.0095], [1, 0.003]]);
export const CENTRO_CRANIO = V(0, 1.53, -0.015);

/** Ponto sobre o crânio na direção (az, elevação), afastado de `folga`. */
export function noCranio(az, elev, folga) {
  const d = V(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev));
  const rz = d.z > 0 ? 0.1 : 0.098;
  return V(
    CENTRO_CRANIO.x + d.x * (0.092 + folga),
    CENTRO_CRANIO.y + d.y * (0.116 + folga),
    CENTRO_CRANIO.z + d.z * (rz + folga),
  );
}

/** Couro cabeludo escuro sob os dreads. */
export function calotaDreads(sorteio) {
  const lados = 36;
  const faixas = 10;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const az = (k / lados) * VOLTA;
      const atras = Math.abs(az > Math.PI ? az - VOLTA : az) / Math.PI;
      const limite = lerp(0.62, -0.75, smoothstep(atras, 0.1, 0.7));
      anel.push(noCranio(az, lerp(Math.PI / 2 - 0.05, limite, t), 0.006));
    }
    aneis.push(anel);
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: lados / 2 } });
}

/** Dread com gomos ao longo do comprimento. */
export function geoDread(pontos, sorteio, escala = 1) {
  const fase = sorteio() * VOLTA;
  return tuboDeCabelo(pontos, (t) => raioDread(t) * escala * (1 + 0.12 * Math.sin(t * 46 + fase)), {
    sorteio, lados: 7, achatar: 1, listras: 3,
  });
}

export function caminhoDread(cabeca, controles, sorteio) {
  const pontos = new THREE.CatmullRomCurve3([...cabeca, ...controles.map((c) => V(...c))]).getPoints(26);
  const fase = sorteio() * VOLTA;
  return pontos.map((p, i) => {
    const t = i / 26;
    return p.add(V(Math.sin(t * 8 + fase) * 0.004 * t, 0, Math.cos(t * 6 + fase) * 0.003 * t));
  });
}

/** Mantém os dreads caindo ao longo do tronco quando a cabeça inclina. */
export function alinharAoTronco(base, cabelo) {
  const raiz = base.modelo.Head.getObjectByName("RaizCabelo");
  const pivos = [...raiz.children].map((filho) => {
    const pivo = new THREE.Bone();
    pivo.position.copy(filho.position);
    raiz.add(pivo);
    pivo.add(filho);
    filho.position.set(0, 0, 0);
    return pivo;
  });
  const tronco = base.modelo.Spine2;
  const qCabeca = new THREE.Quaternion();
  const qTronco = new THREE.Quaternion();
  const q = new THREE.Quaternion();
  const atualizar = cabelo.atualizar;
  cabelo.atualizar = (dt) => {
    raiz.getWorldQuaternion(qCabeca).invert();
    tronco.getWorldQuaternion(qTronco);
    q.identity().slerp(qCabeca.multiply(qTronco), 0.75);
    for (const p of pivos) p.quaternion.copy(q);
    atualizar(dt);
  };
  return cabelo;
}
