import * as THREE from "three";
import { POSICAO_CAMERA } from "../layout/enquadramento.js";
import { DIRECAO_SOL } from "../layout/layout-vale.js";
import { PALETA } from "../materiais/paleta.js";

/** Sol baixo de contraluz, preenchimento do céu e uma luz de recorte para o primeiro plano. */
export function criarIluminacao({ cena, qualidade, reflexo }) {
  cena.environment = reflexo;
  cena.environmentIntensity = 0.35;

  const dir = new THREE.Vector3(...DIRECAO_SOL);
  // A luz direta fica um pouco mais alta que o disco para modelar o relevo.
  const dirLuz = new THREE.Vector3(dir.x - 0.25, dir.y + 0.28, dir.z).normalize();
  const sol = new THREE.DirectionalLight(PALETA.luzSol, 3.2);
  const foco = new THREE.Vector3(POSICAO_CAMERA[0], POSICAO_CAMERA[1] - 10, -30);
  sol.target.position.copy(foco);
  sol.position.copy(foco).addScaledVector(dirLuz, 150);
  if (qualidade.sombra > 0) {
    sol.castShadow = true;
    sol.shadow.mapSize.set(qualidade.sombra, qualidade.sombra);
    const cam = sol.shadow.camera;
    cam.left = cam.bottom = -45;
    cam.right = cam.top = 45;
    cam.near = 10;
    cam.far = 320;
    sol.shadow.bias = -0.0005;
    sol.shadow.normalBias = 0.05;
    sol.shadow.radius = 3;
  }

  const ceu = new THREE.HemisphereLight(PALETA.luzCeu, PALETA.luzChao, 1.1);
  const preenchimento = new THREE.DirectionalLight(0xff9070, 0.8);
  preenchimento.position.set(0.7, 0.6, 0.6);

  cena.add(sol, sol.target, ceu, preenchimento);
  return {
    sol,
    dirLuz,
    liberar() {
      for (const l of [sol, sol.target, ceu, preenchimento]) {
        l.removeFromParent();
        l.dispose?.();
      }
      cena.environment = null;
    },
  };
}
