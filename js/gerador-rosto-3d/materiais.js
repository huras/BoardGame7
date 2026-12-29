import * as THREE from "three";
import { TOMS_PELE, TEMAS_IRIS } from "./params.js";

/**
 * @typedef {Object} PacoteMateriais
 * @property {THREE.MeshToonMaterial} pele
 * @property {THREE.MeshBasicMaterial} contorno
 * @property {THREE.MeshToonMaterial} cabelo
 * @property {THREE.MeshToonMaterial} cabeloSecundario
 * @property {THREE.MeshToonMaterial} esclera
 * @property {THREE.MeshToonMaterial} iris
 * @property {THREE.MeshBasicMaterial} pupila
 * @property {THREE.MeshBasicMaterial} brilho
 * @property {THREE.MeshToonMaterial} labio
 * @property {THREE.MeshToonMaterial} palpebra
 */

/** @returns {PacoteMateriais} */
export function criarMateriais() {
  const grad = criarGradienteToon();

  const pele = new THREE.MeshToonMaterial({
    color: new THREE.Color(TOMS_PELE.clara),
    gradientMap: grad,
  });
  pele.morphTargets = true;

  const contorno = new THREE.MeshBasicMaterial({
    color: 0x1a1210,
    side: THREE.BackSide,
  });
  contorno.morphTargets = true;

  const cabelo = new THREE.MeshToonMaterial({
    color: 0x3d2418,
    gradientMap: grad,
    side: THREE.DoubleSide,
  });

  const cabeloSecundario = new THREE.MeshToonMaterial({
    color: 0x6b4430,
    gradientMap: grad,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });

  const esclera = new THREE.MeshBasicMaterial({
    color: 0xf5f2f0,
  });

  const iris = new THREE.MeshBasicMaterial({
    color: new THREE.Color(TEMAS_IRIS.safira),
  });

  const pupila = new THREE.MeshBasicMaterial({ color: 0x0a0a0c });
  const brilho = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  const labio = new THREE.MeshToonMaterial({
    color: 0xd4888a,
    gradientMap: grad,
  });

  const palpebra = new THREE.MeshToonMaterial({
    color: new THREE.Color(TOMS_PELE.clara),
    gradientMap: grad,
  });

  return {
    pele,
    contorno,
    cabelo,
    cabeloSecundario,
    esclera,
    iris,
    pupila,
    brilho,
    labio,
    palpebra,
  };
}

function criarGradienteToon() {
  const dados = new Uint8Array([90, 180, 255]);
  const tex = new THREE.DataTexture(dados, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * @param {PacoteMateriais} mats
 * @param {import("./params.js").ParamsRosto3d} params
 */
export function aplicarCoresMateriais(mats, params) {
  const pele =
    params.tomPele !== "custom" && params.tomPele in TOMS_PELE
      ? TOMS_PELE[params.tomPele]
      : params.corPele;
  mats.pele.color.set(pele);
  mats.palpebra.color.set(pele);
  mats.labio.color.set(params.corLabio);
  mats.cabelo.color.set(params.corCabelo);
  mats.cabeloSecundario.color.set(params.corCabeloSecundaria);
  mats.esclera.color.set(params.corEsclera);
  const iris =
    params.temaIris !== "custom" && params.temaIris in TEMAS_IRIS
      ? TEMAS_IRIS[params.temaIris]
      : params.corIris;
  mats.iris.color.set(iris);
  mats.brilho.opacity = 0.35 + params.intensidadeBrilho * 0.6;
  mats.contorno.visible = params.contorno;
}

/**
 * @param {PacoteMateriais} mats
 */
export function descartarMateriais(mats) {
  const visto = new Set();
  for (const m of Object.values(mats)) {
    if (m.gradientMap && !visto.has(m.gradientMap)) {
      visto.add(m.gradientMap);
      m.gradientMap.dispose();
    }
    if (m.map) m.map.dispose();
    m.dispose();
  }
}
