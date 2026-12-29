import * as THREE from "three";
import { construirEstrutura } from "./estrutura.js";
import { construirObjetos } from "./objetos.js";
import { construirParedes } from "./paredes.js";
import { criarLotes } from "./pecas.js";
import { construirTelhado } from "./telhado.js";

/** Monta o abrigo inteiro numa malha por material. */
export function criarAbrigo({ cena, materiais, perfil }) {
  const L = criarLotes(perfil.detalhe);
  construirEstrutura(L);
  construirParedes(L);
  construirTelhado(L);
  construirObjetos(L);

  const grupo = new THREE.Group();
  grupo.name = "abrigo-prata:abrigo";
  for (const nome of ["madeira", "palha", "junco", "corda", "monte", "fiapo"]) {
    const malha = new THREE.Mesh(L[nome].geometria("aVento"), materiais[nome]);
    malha.name = `abrigo-prata:${nome}`;
    malha.castShadow = malha.receiveShadow = true;
    if (nome === "fiapo") malha.customDepthMaterial = materiais.profFiapo;
    grupo.add(malha);
  }
  cena.add(grupo);
  return {
    grupo,
    liberar() {
      grupo.removeFromParent();
      for (const m of grupo.children) m.geometry.dispose();
    },
  };
}
