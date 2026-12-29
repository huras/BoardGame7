import * as THREE from "three";
import { CABANAS } from "../layout/layout-vila.js";
import { criarCabana } from "./cabana.js";

/** Todas as cabanas da vila. */
export function criarCabanas({ grupo, fisica, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:cabanas";
  grupo.add(raiz);
  const { materiais, profundidades } = recursos;
  const lista = CABANAS.map((c) => {
    const k = criarCabana(c, { fisica, materiais, profundidades });
    raiz.add(k.grupo);
    return k;
  });
  return {
    grupo: raiz,
    lista,
    marcas: lista.flatMap((k) => k.marcas),
    atualizar(olho) {
      for (const k of lista) k.atualizar(Math.hypot(olho.x - k.cabana.x, olho.z - k.cabana.z));
    },
    liberar() {
      for (const k of lista) k.liberar();
      raiz.removeFromParent();
    },
  };
}
