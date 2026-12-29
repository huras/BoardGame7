import * as THREE from "three";
import { DIRECAO_LUA } from "../layout/layout-savana.js";
import { PALETA } from "../materiais/paleta.js";

/** Luar em contraluz, céu violeta e um preenchimento frio para o primeiro plano. */
export function criarIluminacao({ cena, qualidade, reflexo }) {
  cena.environment = reflexo;
  cena.environmentIntensity = 0.8;

  const dir = new THREE.Vector3(...DIRECAO_LUA);
  // A luz direta fica mais alta que o disco para desenhar o relevo do capim.
  const dirLuz = new THREE.Vector3(dir.x + 0.15, dir.y + 0.35, dir.z).normalize();
  const lua = new THREE.DirectionalLight(PALETA.luzLua, 3.0);
  const foco = new THREE.Vector3(0, 0, -22);
  lua.target.position.copy(foco);
  lua.position.copy(foco).addScaledVector(dirLuz, 80);
  if (qualidade.sombra > 0) {
    lua.castShadow = true;
    lua.shadow.mapSize.set(qualidade.sombra, qualidade.sombra);
    const cam = lua.shadow.camera;
    cam.left = cam.bottom = -28;
    cam.right = cam.top = 28;
    cam.near = 5;
    cam.far = 170;
    lua.shadow.bias = -0.0004;
    lua.shadow.normalBias = 0.03;
    lua.shadow.radius = 3;
  }

  const ceu = new THREE.HemisphereLight(PALETA.luzCeu, PALETA.luzChao, 1.8);
  const preenchimento = new THREE.DirectionalLight(0x7a70e0, 1.0);
  preenchimento.position.set(0.6, 0.7, 0.8);

  cena.add(lua, lua.target, ceu, preenchimento);
  return {
    lua,
    dirLuz,
    liberar() {
      for (const l of [lua, lua.target, ceu, preenchimento]) {
        l.removeFromParent();
        l.dispose?.();
      }
      cena.environment = null;
    },
  };
}
