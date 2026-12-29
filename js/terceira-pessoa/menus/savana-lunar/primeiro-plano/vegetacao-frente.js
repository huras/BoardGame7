import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarSorteio } from "../../comum/ruido.js";
import { escalaTela, pontoTela } from "../layout/enquadramento.js";
import { chaoNaTela } from "../layout/layout-savana.js";
import { cartao, geometriaArbusto } from "../../comum/geometria-savana.js";
import { DISTANCIA_PAREDE, bordaEsquerda } from "./rochas.js";

/** Trepadeiras na parede esquerda e moitas que fecham os cantos do quadro. */
export function criarVegetacaoFrente({ grupo, moldura, materiais, qualidade }) {
  const s = criarSorteio(919);
  const disposaveis = [];
  const malhas = [];
  const add = (geo, mat, pai, nome) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = `savana-lunar:${nome}`;
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = materiais.profFolhas;
    pai.add(m);
    malhas.push(m);
    return m;
  };

  const folhas = criarConstrutor({ extra: 2 });
  const dist = DISTANCIA_PAREDE - 0.7;
  const metro = escalaTela(dist);
  // Tufos de trepadeira presos às saliências da parede.
  const tufos = [[0.02, 0.02, 0.07], [0.04, 0.4, 0.05], [0.1, 0.56, 0.06], [0.06, 0.75, 0.06], [0.13, 0.9, 0.07]];
  for (const [u0, v0, r] of tufos) {
    const u = Math.min(u0, bordaEsquerda(v0) - 0.02);
    const centro = pontoTela(u, v0, dist);
    const total = Math.round(45 * Math.max(0.5, qualidade.densidade));
    for (let i = 0; i < total; i += 1) {
      const queda = s() ** 1.5;
      const c = pontoTela(u + (s() - 0.5) * r * (1 - queda * 0.5), v0 + queda * r * 2.2, dist + (s() - 0.5) * 0.2);
      cartao(folhas, c, metro * (0.025 + s() * 0.03), s, [centro[0] - 0.4, centro[1], centro[2] - 0.4], 0.6, 1, { achatado: 0.1, tom: 1.3 });
    }
  }
  const gF = folhas.geometria("aVento");
  // Trepadeiras balançam pouco.
  const vento = gF.attributes.aVento;
  for (let i = 0; i < vento.count; i += 1) vento.setX(i, 0.12);
  disposaveis.push(gF);
  add(gF, materiais.arbusto, moldura, "trepadeiras");

  const moita = geometriaArbusto({ semente: 21, cartoes: 160 });
  disposaveis.push(moita);
  const moitas = [
    [0.9, 1.0, 0.12, moldura],
    [0.2, 1.03, 0.1, moldura],
    [0.52, 0.72, 0.03, grupo],
    [0.73, 0.62, 0.025, grupo],
    [0.86, 0.61, 0.03, grupo],
  ];
  for (const [u, v, r, pai] of moitas) {
    const [x, y, z] = chaoNaTela(u, v);
    const m = add(moita, materiais.arbusto, pai, "moita");
    m.position.set(x, y - 0.05, z);
    m.scale.setScalar(escalaTela(Math.hypot(x, z)) * r);
    m.rotation.y = s() * Math.PI * 2;
  }

  return {
    liberar() {
      for (const m of malhas) m.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
