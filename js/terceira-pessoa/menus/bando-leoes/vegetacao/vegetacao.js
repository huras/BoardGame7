import * as THREE from "three";
import { geometriaArbusto } from "../../comum/geometria-savana.js";
import { espalharArbustos, espalharCapim } from "../layout/layout-bando.js";
import { geometriaCartaoCapim, geometriaTouceira, instanciar } from "./geometria-capim.js";

/** Capim em lâminas perto, cartões no meio e arbustos ao fundo. */
export function criarVegetacao({ cena, materiais, qualidade, perfil }) {
  const grupo = new THREE.Group();
  grupo.name = "bando-leoes:vegetacao";
  cena.add(grupo);

  const perto = espalharCapim({ faixa: "perto", densidade: qualidade.densidade });
  const escPerto = (it) => [it.largura, it.altura, it.largura];
  for (let v = 0; v < 3; v += 1) {
    const m = instanciar(`capim-${v}`, geometriaTouceira(70 + v, perfil.laminas), materiais.laminas, perto.filter((_, i) => i % 3 === v), escPerto);
    m.receiveShadow = true;
    m.castShadow = qualidade.nivel === "alta" && v === 0;
    m.customDepthMaterial = materiais.profLaminas;
    grupo.add(m);
  }

  const meio = espalharCapim({ faixa: "meio", densidade: qualidade.densidade }).map((it) => ({ ...it, giro: (it.giro / 6.28 - 0.5) * 1.2 }));
  grupo.add(instanciar("capim-meio", geometriaCartaoCapim(), materiais.cartoes, meio, (it) => [it.altura * it.largura * 1.8, it.altura, it.altura]));

  const arbustos = espalharArbustos({ densidade: qualidade.densidade });
  grupo.add(instanciar("arbustos", geometriaArbusto({ semente: 9, cartoes: 40 }), materiais.arbusto, arbustos, (it) => [it.tamanho * 1.4, it.tamanho, it.tamanho]));

  return {
    liberar() {
      grupo.removeFromParent();
      for (const m of grupo.children) {
        m.geometry.dispose();
        m.dispose();
      }
    },
  };
}
