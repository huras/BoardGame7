import * as THREE from "three";
import { FAIXAS, alturaTerreno, meiaLargura } from "../layout/layout-bando.js";

/** Cunha de terreno que acompanha o campo de visão, mais densa perto da câmera. */
export function criarTerreno({ cena, materiais }) {
  const linhas = 90, colunas = 60;
  const pos = [], idx = [];
  for (let j = 0; j <= linhas; j += 1) {
    const d = 0.8 + (FAIXAS.longe - 0.8) * Math.pow(j / linhas, 2.2);
    const w = meiaLargura(d) + 2;
    for (let i = 0; i <= colunas; i += 1) {
      const x = (i / colunas * 2 - 1) * w - 0.3;
      pos.push(x, alturaTerreno(x, -d), -d);
      if (i < colunas && j < linhas) {
        const a = j * (colunas + 1) + i, b = a + colunas + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const malha = new THREE.Mesh(geo, materiais.solo);
  malha.name = "bando-leoes:terreno";
  malha.receiveShadow = true;
  cena.add(malha);
  return {
    liberar() {
      malha.removeFromParent();
      geo.dispose();
    },
  };
}
