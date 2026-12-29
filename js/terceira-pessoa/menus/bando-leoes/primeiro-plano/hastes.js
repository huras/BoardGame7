import * as THREE from "three";
import { espalharCapim, espalharHastes } from "../layout/layout-bando.js";
import { geometriaHaste, geometriaTouceira, instanciar } from "../vegetacao/geometria-capim.js";

/** Hastes com sementes que emolduram o bando e cruzam a frente das pernas. */
export function criarHastes({ cena, materiais, qualidade, perfil }) {
  const grupo = new THREE.Group();
  grupo.name = "bando-leoes:primeiro-plano";
  cena.add(grupo);
  const itens = espalharHastes({ densidade: qualidade.densidade });
  for (let v = 0; v < 2; v += 1) {
    const m = instanciar(`hastes-${v}`, geometriaHaste(300 + v), materiais.hastes, itens.filter((_, i) => i % 2 === v), (it) => [1, it.altura, 1]);
    m.receiveShadow = true;
    grupo.add(m);
  }
  const rente = instanciar("capim-rente", geometriaTouceira(90, perfil.laminas), materiais.laminas, espalharCapim({ faixa: "frente", densidade: qualidade.densidade }), (it) => [it.largura, it.altura, it.largura]);
  rente.visible = false;
  grupo.add(rente);
  return {
    redimensionar(aspecto) {
      rente.visible = aspecto < 1.3;
    },
    liberar() {
      grupo.removeFromParent();
      for (const m of grupo.children) {
        m.geometry.dispose();
        m.dispose();
      }
    },
  };
}
