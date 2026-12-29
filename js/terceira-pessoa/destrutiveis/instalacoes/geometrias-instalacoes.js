import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Geometrias das peças instanciadas das instalações. As peças de medida variável (tubo, lente,
 * tela, LED, cabo) usam a caixa unitária escalada na matriz da instância.
 */

/** Caixa de aresta 1 centrada na origem. */
export function criarCaixaUnitaria() {
  return new THREE.BoxGeometry(1, 1, 1);
}

/**
 * Corpo da luminária pendente (cúpula aberta e caneca do soquete) com a origem na altura da
 * lâmpada, como `luminaria()` do kit modular.
 */
export function criarCorpoPendente() {
  const cupula = new THREE.CylinderGeometry(0.12, 0.42, 0.32, 16, 1, true).translate(0, 0.16, 0);
  const caneca = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12).translate(0, 0.36, 0);
  const geo = mergeGeometries([cupula, caneca]);
  cupula.dispose();
  caneca.dispose();
  return geo;
}

/** Disco da lâmpada pendente (vidro difusor), origem na altura da lâmpada. */
export function criarDiscoPendente() {
  return new THREE.CylinderGeometry(0.38, 0.38, 0.03, 16).translate(0, 0.02, 0);
}
