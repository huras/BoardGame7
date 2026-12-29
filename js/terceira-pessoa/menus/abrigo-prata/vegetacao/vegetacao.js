import * as THREE from "three";
import { espalharLavoura } from "../layout/layout-abrigo.js";
import { geometriaTouceira } from "./geometria-lavoura.js";

/** Lavoura instanciada em duas faixas de detalhe, fechada por um pano verde ao fundo. */
export function criarVegetacao({ cena, materiais, qualidade, perfil }) {
  const grupo = new THREE.Group();
  grupo.name = "abrigo-prata:lavoura";
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), cima = new THREE.Vector3(0, 1, 0), cor = new THREE.Color();

  const plantar = (geo, itens, sombra, k = 1) => {
    if (!itens.length) return geo.dispose();
    const malha = new THREE.InstancedMesh(geo, materiais.lavoura, itens.length);
    itens.forEach((it, i) => {
      q.setFromAxisAngle(cima, it.giro);
      malha.setMatrixAt(i, m.compose(new THREE.Vector3(it.x, it.y - 0.05, it.z), q, new THREE.Vector3(it.altura, it.altura, it.altura)));
      malha.setColorAt(i, cor.setRGB(0.8 + it.tom * 0.4, 0.85 + it.tom * 0.25, 0.8 + (1 - it.tom) * 0.3).multiplyScalar(k));
    });
    malha.castShadow = sombra;
    malha.receiveShadow = true;
    malha.customDepthMaterial = materiais.profLavoura;
    malha.computeBoundingSphere();
    grupo.add(malha);
  };

  const perto = espalharLavoura({ faixa: "perto", densidade: qualidade.densidade * perfil.lavoura });
  for (let v = 0; v < 3; v += 1) plantar(geometriaTouceira({ semente: 10 + v, folhas: perfil.folhas }), perto.filter((it) => it.variante === v), true);
  plantar(geometriaTouceira({ semente: 20, colmos: 3, folhas: 6, segmentos: 3 }), espalharLavoura({ faixa: "longe", densidade: qualidade.densidade }), false, 0.55);

  const fundo = new THREE.Mesh(new THREE.CylinderGeometry(32, 32, 4.5, 48, 1, true), materiais.fundoVerde);
  fundo.material.side = THREE.BackSide;
  fundo.position.y = 2.2;
  grupo.add(fundo);
  cena.add(grupo);

  return {
    liberar() {
      grupo.removeFromParent();
      for (const o of grupo.children) {
        o.geometry.dispose();
        if (o.isInstancedMesh) o.dispose();
      }
    },
  };
}
