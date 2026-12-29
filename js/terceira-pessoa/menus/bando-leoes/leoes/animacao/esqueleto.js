import * as THREE from "three";
import { O, OSSOS } from "../escultura/anatomia.js";

/** Hierarquia de ossos sem rotação de repouso: girar um osso é girar nos eixos do modelo. */
export function criarEsqueleto(juntas) {
  const ossos = OSSOS.map(([nome], i) => {
    const b = new THREE.Bone();
    b.name = nome;
    b.userData.repouso = new THREE.Vector3(...juntas[i]);
    return b;
  });
  const porNome = {};
  OSSOS.forEach(([nome, pai], i) => {
    const b = ossos[i];
    porNome[nome] = b;
    if (pai) {
      b.position.copy(b.userData.repouso).sub(ossos[O[pai]].userData.repouso);
      ossos[O[pai]].add(b);
    } else b.position.copy(b.userData.repouso);
    b.userData.base = b.position.clone();
  });
  ossos[0].updateMatrixWorld(true);
  return { ossos, porNome, raiz: ossos[0], esqueleto: new THREE.Skeleton(ossos) };
}

/** Prende um objeto posicionado no espaço do modelo a um osso. */
export function prender(osso, objeto) {
  objeto.position.sub(osso.userData.repouso);
  osso.add(objeto);
  return objeto;
}
