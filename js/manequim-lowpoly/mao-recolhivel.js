import * as THREE from "three";
import { trecho } from "./morfo-braco.js";

/** A mão encolhe para dentro da luva antes de qualquer forma de arma sair. */
const MAO = { janela: [0, 0.38], escalaMinima: 0.02, entrada: 0.035 };

/** @param {THREE.Object3D} mao */
export function criarMaoRecolhivel(mao) {
  const escalaOriginal = mao.scale.clone();
  const yOriginal = mao.position.y;

  /** @param {number} progresso 0 = mão inteira, ≥ 0.38 = escondida na luva */
  function definir(progresso) {
    const recolhe = THREE.MathUtils.smoothstep(trecho(progresso, MAO.janela), 0, 1);
    mao.scale.copy(escalaOriginal).multiplyScalar(THREE.MathUtils.lerp(1, MAO.escalaMinima, recolhe));
    mao.position.y = yOriginal + MAO.entrada * recolhe;
    mao.visible = recolhe < 0.98;
  }

  return { definir };
}
