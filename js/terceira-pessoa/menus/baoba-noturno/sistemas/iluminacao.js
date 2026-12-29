import * as THREE from "three";
import { BAOBA, DIRECAO_LUA } from "../layout/layout-baoba.js";
import { PALETA } from "../materiais/paleta.js";

/** Luar azul em contraluz, céu profundo e um preenchimento frio. */
export function criarIluminacao({ cena, qualidade, reflexo }) {
  cena.environment = reflexo;
  cena.environmentIntensity = 0.8;

  const dir = new THREE.Vector3(...DIRECAO_LUA);
  const dirLuz = new THREE.Vector3(dir.x - 0.2, dir.y + 0.4, dir.z).normalize();
  const lua = new THREE.DirectionalLight(PALETA.luzLua, 2.6);
  const foco = new THREE.Vector3(BAOBA.x, 0, BAOBA.z + 12);
  lua.target.position.copy(foco);
  lua.position.copy(foco).addScaledVector(dirLuz, 100);
  if (qualidade.sombra > 0) {
    lua.castShadow = true;
    lua.shadow.mapSize.set(qualidade.sombra, qualidade.sombra);
    const cam = lua.shadow.camera;
    cam.left = cam.bottom = -40;
    cam.right = cam.top = 40;
    cam.near = 5;
    cam.far = 220;
    lua.shadow.bias = -0.0004;
    lua.shadow.normalBias = 0.04;
    lua.shadow.radius = 3;
  }

  const ceu = new THREE.HemisphereLight(PALETA.luzCeu, PALETA.luzChao, 1.6);
  const preenchimento = new THREE.DirectionalLight(0x6070d0, 0.8);
  preenchimento.position.set(0.6, 0.7, 0.8);

  cena.add(lua, lua.target, ceu, preenchimento);
  return {
    liberar() {
      for (const l of [lua, lua.target, ceu, preenchimento]) {
        l.removeFromParent();
        l.dispose?.();
      }
      cena.environment = null;
    },
  };
}
