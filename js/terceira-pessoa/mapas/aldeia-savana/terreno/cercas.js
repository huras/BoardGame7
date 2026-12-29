import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { alturaTerreno } from "../layout/layout-aldeia.js";

export const ALTURAS_TRILHOS = [0.42, 0.85];

/** Base de cada poste ao longo do segmento [x0, z0, x1, z1]. */
export function postesDaCerca([x0, z0, x1, z1]) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const n = Math.max(2, Math.round(Math.hypot(dx, dz) / 1.6));
  const postes = [];
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + (dx * i) / n;
    const z = z0 + (dz * i) / n;
    postes.push(new THREE.Vector3(x, alturaTerreno(x, z), z));
  }
  return postes;
}

/** Trilhos de poste a poste, acompanhando o relevo, numa geometria só. */
export function geometriaTrilhos(postes) {
  const eixo = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const meio = new THREE.Vector3();
  const um = new THREE.Vector3(1, 1, 1);
  const matriz = new THREE.Matrix4();
  const pecas = [];
  for (let i = 1; i < postes.length; i += 1) {
    dir.subVectors(postes[i], postes[i - 1]);
    const comp = dir.length();
    giro.setFromUnitVectors(eixo, dir.normalize());
    for (const h of ALTURAS_TRILHOS) {
      meio.lerpVectors(postes[i - 1], postes[i], 0.5).y += h;
      pecas.push(new THREE.BoxGeometry(0.06, 0.07, comp).applyMatrix4(matriz.compose(meio, giro, um)));
    }
  }
  const geo = mergeGeometries(pecas);
  for (const p of pecas) p.dispose();
  return geo;
}
