import * as THREE from "three";
import { CABANAS } from "../layout/layout-aldeia.js";
import { criarCabana } from "./cabana.js";

/** Todas as cabanas da aldeia. */
export function criarCabanas({ grupo, fisica, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "aldeia-savana:cabanas";
  grupo.add(raiz);
  const lista = CABANAS.map((c) => {
    const cabana = criarCabana({ c, fisica, materiais: recursos.materiais });
    raiz.add(cabana.grupo);
    return cabana;
  });
  return {
    lista,
    marcas: lista.flatMap((k) => k.marcas),
    atualizar(olho) {
      for (const k of lista) k.atualizar(olho);
    },
    liberar() {
      for (const k of lista) k.liberar();
      raiz.removeFromParent();
    },
  };
}
