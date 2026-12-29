import * as THREE from "three";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { AREA, alturaTerreno } from "../layout/layout-aldeia.js";

/** Poeira leve e folhas secas levadas pelo vento. */
export function criarEfeitosAldeia({ grupo }) {
  const raiz = new THREE.Group();
  raiz.name = "aldeia-savana:efeitos";
  grupo.add(raiz);
  const s = criarSorteio(77);
  const n = 80;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const x = (s() - 0.5) * 50;
    const z = (s() - 0.5) * 50 - 8;
    pos[i * 3] = x;
    pos[i * 3 + 1] = alturaTerreno(x, z) + 0.4 + s() * 2.2;
    pos[i * 3 + 2] = z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xe8d2a0, size: 0.06, transparent: true, opacity: 0.55, depthWrite: false });
  const pontos = new THREE.Points(geo, mat);
  raiz.add(pontos);
  let tempo = 0;
  return {
    grupo: raiz,
    atualizar(olho) {
      tempo += 0.016;
      const p = geo.attributes.position;
      for (let i = 0; i < n; i += 1) {
        p.setX(i, p.getX(i) + 0.012);
        p.setY(i, p.getY(i) + Math.sin(tempo + i) * 0.002);
        if (p.getX(i) > AREA.x[1]) p.setX(i, AREA.x[0]);
      }
      p.needsUpdate = true;
      if (olho) raiz.position.set(0, 0, 0);
    },
    liberar() {
      geo.dispose();
      mat.dispose();
      raiz.removeFromParent();
    },
  };
}
