import * as THREE from "three";

/**
 * @param {THREE.Scene} cena
 */
export function montarLuzes(cena) {
  const hemi = new THREE.HemisphereLight(0xd0e8c4, 0x4a3a22, 1.08);
  cena.add(hemi);

  const sol = new THREE.DirectionalLight(0xfff0d8, 1.35);
  sol.position.set(8, 14, 6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.near = 1;
  sol.shadow.camera.far = 40;
  sol.shadow.camera.left = -14;
  sol.shadow.camera.right = 14;
  sol.shadow.camera.top = 14;
  sol.shadow.camera.bottom = -14;
  sol.shadow.bias = -0.0008;
  // Sombra um pouco mais clara (folhagem / moitas não viram buraco preto).
  if ("intensity" in sol.shadow) sol.shadow.intensity = 0.72;
  cena.add(sol);
  cena.add(sol.target);

  const fill = new THREE.DirectionalLight(0x9bb8d4, 0.38);
  fill.position.set(-6, 6, -4);
  cena.add(fill);

  return { hemi, sol, fill };
}

/**
 * Centraliza sombra no mapa.
 * @param {THREE.DirectionalLight} sol
 * @param {number} colunas
 * @param {number} linhas
 */
export function enquadrarSombra(sol, colunas, linhas) {
  const cx = colunas * 0.5;
  const cz = linhas * 0.5;
  sol.target.position.set(cx, 0, cz);
  sol.target.updateMatrixWorld();
  const span = Math.max(colunas, linhas) * 0.65 + 2;
  sol.shadow.camera.left = -span;
  sol.shadow.camera.right = span;
  sol.shadow.camera.top = span;
  sol.shadow.camera.bottom = -span;
  sol.shadow.camera.updateProjectionMatrix();
}
