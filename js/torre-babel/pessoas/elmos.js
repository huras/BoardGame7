import * as THREE from "three";
import { OSSO, COR, REGIAO, FERRAMENTA, peca, bloco, juntarPecas } from "./rig-pessoa.js";

/**
 * Elmo da Guarda da Torre: calota cônica de bronze com aro na testa,
 * nasal, protetor de nuca e crista na cor do uniforme (a cor da instância).
 */

const CENTRO_CABECA = new THREE.Vector3(0, 1.585, 0.01);
const N = FERRAMENTA.NENHUMA;

function bronze(geo) {
  return peca(geo, OSSO.CABECA, COR.METAL, N, REGIAO.RIGIDA);
}

export function criarGeometriaElmo() {
  const calota = new THREE.SphereGeometry(0.142, 12, 7, 0, Math.PI * 2, 0, 1.5);
  calota.scale(0.97, 1.12, 1.02).rotateX(-0.12).translate(CENTRO_CABECA.x, CENTRO_CABECA.y + 0.005, CENTRO_CABECA.z - 0.005);

  const bico = new THREE.ConeGeometry(0.06, 0.11, 10);
  bico.translate(0, 1.76, -0.005);

  const aro = new THREE.CylinderGeometry(0.145, 0.148, 0.035, 12, 1, true);
  aro.scale(0.97, 1, 1.02).translate(0, 1.6, 0.005);

  const nuca = new THREE.CylinderGeometry(0.146, 0.17, 0.1, 10, 1, true, Math.PI * 0.55, Math.PI * 0.9);
  nuca.translate(0, 1.54, 0.0);

  const crista = bloco(0.028, 0.07, 0.24, 0, 1.79, -0.03);

  return juntarPecas([
    bronze(calota),
    bronze(bico),
    bronze(aro),
    bronze(nuca),
    bronze(bloco(0.022, 0.075, 0.016, 0, 1.56, 0.143)),
    peca(crista, OSSO.CABECA, COR.TUNICA, N, REGIAO.RIGIDA),
  ]);
}
