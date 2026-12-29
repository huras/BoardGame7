import * as THREE from "three";
import { DIRECAO_SOL } from "../layout/layout-abrigo.js";
import { FORCA_SOL } from "../materiais/atmosfera.js";
import { PALETA } from "../materiais/paleta.js";

/** Sol duro de meio-dia com frustum de sombra justo em volta do abrigo. */
export function criarIluminacao({ cena, qualidade, reflexo }) {
  cena.environment = reflexo;
  cena.environmentIntensity = 0.7;

  const sol = new THREE.DirectionalLight(PALETA.luzSol, FORCA_SOL);
  sol.name = "abrigo-prata:sol";
  const foco = new THREE.Vector3(-0.5, 0.8, -4.5);
  sol.target.position.copy(foco);
  sol.position.copy(foco).addScaledVector(new THREE.Vector3(...DIRECAO_SOL), 14);
  if (qualidade.sombra > 0) {
    sol.castShadow = true;
    sol.shadow.mapSize.set(qualidade.sombra, qualidade.sombra);
    const cam = sol.shadow.camera;
    cam.left = cam.bottom = -5.5;
    cam.right = cam.top = 5.5;
    cam.near = 2;
    cam.far = 28;
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.015;
    sol.shadow.radius = 2;
  }
  const ceu = new THREE.HemisphereLight(PALETA.luzCeu, PALETA.luzChao, 0.35);
  cena.add(sol, sol.target, ceu);
  return {
    sol,
    liberar() {
      for (const l of [sol, sol.target, ceu]) {
        l.removeFromParent();
        l.dispose?.();
      }
      cena.environment = null;
    },
  };
}
