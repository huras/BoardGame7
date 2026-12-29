import * as THREE from "three";
import { geometriaAcacia, geometriaArbusto, geometriaCruzada, geometriaTufo } from "../../comum/geometria-savana.js";
import { ACACIAS, BAOBA, espalharAcaciasDistantes, espalharArbustos, espalharCapim, espalharTouceiras } from "../layout/layout-baoba.js";
import { criarMaterialFolhagem, criarMaterialImpostor } from "../materiais/materiais.js";
import { PALETA } from "../materiais/paleta.js";
import { geometriaBaoba } from "./baoba.js";

function instanciar(geo, material, lista, montar, { sombra = false, profundidade = null, nome = "" } = {}) {
  const malha = new THREE.InstancedMesh(geo, material, lista.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const e = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);
  const cor = new THREE.Color();
  lista.forEach((a, i) => {
    const { escala, altura = escala, afundar = 0 } = montar(a);
    q.setFromAxisAngle(cima, a.giro);
    malha.setMatrixAt(i, m.compose(p.set(a.x, a.y - afundar, a.z), q, e.set(escala, altura, escala)));
    const t = a.tom;
    malha.setColorAt(i, cor.setRGB(0.65 + t * 0.55, 0.7 + t * 0.45, 0.85 + t * 0.3));
  });
  malha.computeBoundingSphere();
  malha.castShadow = sombra;
  malha.receiveShadow = sombra;
  if (profundidade) malha.customDepthMaterial = profundidade;
  malha.name = `baoba-noturno:${nome}`;
  return malha;
}

/** Baobá central, acácias, arbustos e capim alto. */
export function criarVegetacao({ cena, atmosfera, materiais, qualidade }) {
  const grupo = new THREE.Group();
  grupo.name = "baoba-noturno:vegetacao";
  const disposaveis = [];
  const guardar = (o) => (disposaveis.push(o), o);
  const add = (o) => (grupo.add(o), guardar(o));
  const { folhas, tronco, profFolhas, texturas } = materiais;

  const arvore = (g, a, materialTronco, giro, nome) => {
    const t = new THREE.Mesh(guardar(g.tronco), materialTronco);
    const f = new THREE.Mesh(guardar(g.folhas), folhas);
    f.customDepthMaterial = profFolhas;
    for (const m of [t, f]) {
      m.position.set(a.x, a.y, a.z);
      m.scale.setScalar(a.altura / 10);
      m.rotation.y = giro;
      m.castShadow = m.receiveShadow = true;
      m.name = `baoba-noturno:${nome}`;
      grupo.add(m);
    }
  };

  arvore(geometriaBaoba({ semente: 11, densidade: qualidade.densidade }), BAOBA, materiais.casca, 0.4, "baoba");
  ACACIAS.forEach((a, i) => {
    const g = geometriaAcacia({ semente: 300 + i * 17, largura: 6.5, cartoes: Math.round(700 * Math.max(0.5, qualidade.densidade)), galhos: 6 });
    arvore(g, a, tronco, i * 1.3, `acacia-${i}`);
  });

  const distantes = espalharAcaciasDistantes({ densidade: qualidade.densidade });
  const matImp = guardar(criarMaterialImpostor(atmosfera, texturas.impostor));
  add(instanciar(guardar(geometriaCruzada({ largura: 1.5, altura: 1.15, peso: 0.3 })), matImp, distantes, (a) => ({ escala: a.altura }), { nome: "acacias-distantes" }));

  const arbustos = espalharArbustos({ densidade: qualidade.densidade });
  add(instanciar(guardar(geometriaArbusto({ semente: 9 })), folhas, arbustos, (a) => ({ escala: a.raio, afundar: a.raio * 0.1 }), { sombra: true, profundidade: profFolhas, nome: "arbustos" }));

  const capim = espalharCapim({ densidade: qualidade.densidade });
  const perto = capim.filter((c) => Math.hypot(c.x, c.z) < 26);
  const longe = capim.filter((c) => Math.hypot(c.x, c.z) >= 26);
  const matTufo = guardar(criarMaterialFolhagem(atmosfera, { chave: "tufo", cor: PALETA.capim, borda: 1.2 }));
  const matCartao = guardar(criarMaterialFolhagem(atmosfera, { chave: "capim", mapa: texturas.capim, cor: PALETA.capim, recorte: 0.3, borda: 1.1, ponta: true }));
  const mTufo = add(instanciar(guardar(geometriaTufo({ semente: 5, laminas: 9 })), matTufo, perto, (a) => ({ escala: a.altura * 1.3, altura: a.altura, afundar: 0.03 }), { nome: "capim" }));
  mTufo.receiveShadow = true;
  const mCartao = add(instanciar(guardar(geometriaCruzada({ largura: 1.8, altura: 1 })), matCartao, longe, (a) => ({ escala: a.altura * 1.2, altura: a.altura, afundar: 0.05 }), { nome: "capim-longe" }));
  mCartao.receiveShadow = true;
  const touceiras = espalharTouceiras({ densidade: qualidade.densidade });
  add(instanciar(guardar(geometriaTufo({ semente: 8, laminas: 12 })), matTufo, touceiras, (a) => ({ escala: a.altura * 0.9, altura: a.altura, afundar: 0.05 }), { nome: "touceiras" }));

  cena.add(grupo);
  return {
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
