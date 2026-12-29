import * as THREE from "three";

/**
 * Ajusta a câmera de sombra de uma luz direcional para envolver justinho uma caixa do mundo.
 * @param {THREE.DirectionalLight} luz
 * @param {THREE.Vector3} paraSol direção unitária apontando para o sol
 * @param {{ min:number[], max:number[] }} caixa
 */
export function ajustarSombraSol(luz, paraSol, caixa, margem = 1) {
  const centro = new THREE.Vector3(...caixa.min).lerp(new THREE.Vector3(...caixa.max), 0.5);
  const raio = new THREE.Vector3(...caixa.max).sub(new THREE.Vector3(...caixa.min)).length() / 2;
  luz.target.position.copy(centro);
  luz.position.copy(centro).addScaledVector(paraSol, raio + 10);
  luz.updateMatrixWorld();
  luz.target.updateMatrixWorld();
  const vista = new THREE.Matrix4().lookAt(luz.position, centro, new THREE.Vector3(0, 1, 0)).setPosition(luz.position).invert();
  const b = new THREE.Box3();
  for (let i = 0; i < 8; i += 1) b.expandByPoint(new THREE.Vector3(i & 1 ? caixa.max[0] : caixa.min[0], i & 2 ? caixa.max[1] : caixa.min[1], i & 4 ? caixa.max[2] : caixa.min[2]).applyMatrix4(vista));
  const cam = luz.shadow.camera;
  cam.left = b.min.x - margem;
  cam.right = b.max.x + margem;
  cam.bottom = b.min.y - margem;
  cam.top = b.max.y + margem;
  cam.near = Math.max(0.5, -b.max.z - margem);
  cam.far = -b.min.z + margem;
  cam.updateProjectionMatrix();
}
