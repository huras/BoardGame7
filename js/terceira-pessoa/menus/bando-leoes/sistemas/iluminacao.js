import * as THREE from "three";
import { DISTANCIA_FOCO } from "../layout/enquadramento.js";
import { DIRECAO_SOL } from "../layout/layout-bando.js";
import { FORCA_SOL } from "../materiais/atmosfera.js";
import { PALETA } from "../materiais/paleta.js";

/** Sol baixo em contraluz, preenchimento suave nos rostos e luz ambiente do céu. */
export function criarIluminacao({ cena, qualidade, reflexo }) {
  cena.environment = reflexo;
  cena.environmentIntensity = 0.6;

  const sol = new THREE.DirectionalLight(PALETA.luzSol, FORCA_SOL);
  sol.name = "bando-leoes:sol";
  const foco = new THREE.Vector3(0.2, 0.7, -DISTANCIA_FOCO - 0.6);
  sol.target.position.copy(foco);
  sol.position.copy(foco).addScaledVector(new THREE.Vector3(...DIRECAO_SOL), 8);
  if (qualidade.sombra > 0) {
    sol.castShadow = true;
    sol.shadow.mapSize.set(qualidade.sombra, qualidade.sombra);
    const cam = sol.shadow.camera;
    cam.left = cam.bottom = -2.4;
    cam.right = cam.top = 2.4;
    cam.near = 3;
    cam.far = 14;
    sol.shadow.bias = -0.0006;
    sol.shadow.normalBias = 0.012;
    sol.shadow.radius = 3;
  }

  const dirPreench = new THREE.Vector3(-0.35, 0.45, 1).normalize();
  const preench = new THREE.DirectionalLight(PALETA.luzPreenchimento, 1.3);
  preench.position.copy(dirPreench);
  const ceu = new THREE.HemisphereLight(PALETA.luzCeu, PALETA.luzChao, 0.9);
  cena.add(sol, sol.target, preench, ceu);

  return {
    sol,
    /** Uniformes equivalentes para os materiais de iluminação própria. */
    uniformes: {
      uDirPreench: { value: dirPreench },
      uCorPreench: { value: new THREE.Color(PALETA.luzPreenchimento).multiplyScalar(0.62) },
    },
    liberar() {
      for (const l of [sol, sol.target, preench, ceu]) {
        l.removeFromParent();
        l.dispose?.();
      }
      cena.environment = null;
    },
  };
}
