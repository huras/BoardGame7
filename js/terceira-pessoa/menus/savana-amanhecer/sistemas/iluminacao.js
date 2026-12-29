import * as THREE from "three";
import { POSICAO_CAMERA } from "../layout/enquadramento.js";
import { DIRECAO_SOL } from "../layout/layout-amanhecer.js";
import { PALETA } from "../materiais/paleta.js";

/** Sol nascente em contraluz, céu rosado e preenchimento suave. */
export function criarIluminacao({ cena, qualidade, reflexo }) {
  cena.environment = reflexo;
  cena.environmentIntensity = 0.4;

  const dir = new THREE.Vector3(...DIRECAO_SOL);
  const dirLuz = new THREE.Vector3(dir.x - 0.2, dir.y + 0.3, dir.z).normalize();
  const sol = new THREE.DirectionalLight(PALETA.luzSol, 2.8);
  const foco = new THREE.Vector3(POSICAO_CAMERA[0], POSICAO_CAMERA[1] - 8, -30);
  sol.target.position.copy(foco);
  sol.position.copy(foco).addScaledVector(dirLuz, 120);
  if (qualidade.sombra > 0) {
    sol.castShadow = true;
    sol.shadow.mapSize.set(qualidade.sombra, qualidade.sombra);
    const cam = sol.shadow.camera;
    cam.left = cam.bottom = -40;
    cam.right = cam.top = 40;
    cam.near = 10;
    cam.far = 260;
    sol.shadow.bias = -0.0005;
    sol.shadow.normalBias = 0.04;
    sol.shadow.radius = 3;
  }

  const ceu = new THREE.HemisphereLight(PALETA.luzCeu, PALETA.luzChao, 1.3);
  const preenchimento = new THREE.DirectionalLight(0xffc0a0, 0.8);
  preenchimento.position.set(0.6, 0.6, 0.7);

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
