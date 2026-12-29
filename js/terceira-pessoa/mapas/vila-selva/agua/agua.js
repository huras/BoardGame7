import * as THREE from "three";
import { criarCachoeira } from "./cachoeira.js";
import { criarRiacho } from "./riacho.js";

/** Cachoeira ao fundo e o riacho que desce dela. */
export function criarAgua({ grupo, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:agua";
  grupo.add(raiz);
  const cachoeira = criarCachoeira({ grupo: raiz, recursos });
  const riacho = criarRiacho({ grupo: raiz, recursos });
  return {
    grupo: raiz,
    liberar() {
      cachoeira.liberar();
      riacho.liberar();
      raiz.removeFromParent();
    },
  };
}
