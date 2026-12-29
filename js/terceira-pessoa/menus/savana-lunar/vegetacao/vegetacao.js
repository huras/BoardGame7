import * as THREE from "three";
import { ACACIAS, espalharAcaciasDistantes, espalharArbustos, espalharCapim } from "../layout/layout-savana.js";
import { criarMaterialFolhagem } from "../materiais/materiais.js";
import { PALETA } from "../materiais/paleta.js";
import { geometriaAcacia, geometriaArbusto, geometriaCruzada, geometriaTufo } from "../../comum/geometria-savana.js";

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
    malha.setColorAt(i, cor.setRGB(0.65 + t * 0.6, 0.7 + t * 0.4, 0.85 + t * 0.3));
  });
  malha.computeBoundingSphere();
  malha.castShadow = sombra;
  malha.receiveShadow = sombra;
  if (profundidade) malha.customDepthMaterial = profundidade;
  malha.name = `savana-lunar:${nome}`;
  return malha;
}

/** Acácias, arbustos e capim da savana. */
export function criarVegetacao({ cena, atmosfera, materiais, qualidade }) {
  const grupo = new THREE.Group();
  grupo.name = "savana-lunar:vegetacao";
  const disposaveis = [];
  const guardar = (o) => (disposaveis.push(o), o);
  const add = (o) => (grupo.add(o), guardar(o));
  const { folhas, tronco, profFolhas, texturas } = materiais;

  // Acácias da composição, cada uma com forma própria.
  ACACIAS.forEach((a, i) => {
    const heroi = i < 2;
    const g = geometriaAcacia({
      semente: 100 + i * 13,
      largura: heroi ? 7.5 : 6.5,
      cartoes: Math.round((heroi ? 1800 : 600) * Math.max(0.5, qualidade.densidade)),
      galhos: heroi ? 8 : 6,
      detalhe: heroi ? 2 : 1,
    });
    const t = new THREE.Mesh(guardar(g.tronco), heroi ? materiais.casca : tronco);
    const f = new THREE.Mesh(guardar(g.folhas), folhas);
    f.customDepthMaterial = profFolhas;
    for (const m of [t, f]) {
      m.position.set(a.x, a.y, a.z);
      m.scale.setScalar(a.altura / 10);
      m.rotation.y = i * 1.7;
      m.castShadow = m.receiveShadow = true;
      m.name = `savana-lunar:acacia-${i}`;
      grupo.add(m);
    }
  });

  const distantes = espalharAcaciasDistantes({ densidade: qualidade.densidade });
  const matImp = guardar(criarMaterialFolhagem(atmosfera, { chave: "impostor", mapa: texturas.impostor, recorte: 0.35, borda: 0.6 }));
  add(instanciar(guardar(geometriaCruzada({ largura: 1.5, altura: 1.15, peso: 0.3 })), matImp, distantes, (a) => ({ escala: a.altura }), { nome: "acacias-distantes" }));

  const arbustos = espalharArbustos({ densidade: qualidade.densidade });
  add(instanciar(guardar(geometriaArbusto({ semente: 7 })), materiais.arbusto, arbustos, (a) => ({ escala: a.raio, afundar: a.raio * 0.1 }), { sombra: true, profundidade: profFolhas, nome: "arbustos" }));

  // Capim: lâminas perto e cartões mais adiante.
  const capim = espalharCapim({ densidade: qualidade.densidade });
  const perto = capim.filter((c) => Math.hypot(c.x, c.z) < 22);
  const longe = capim.filter((c) => Math.hypot(c.x, c.z) >= 22);
  const matTufo = guardar(criarMaterialFolhagem(atmosfera, { chave: "tufo", cor: PALETA.capim, borda: 0.8 }));
  const matCartao = guardar(criarMaterialFolhagem(atmosfera, { chave: "capim", mapa: texturas.capim, cor: PALETA.capim, recorte: 0.3, borda: 0.8 }));
  const tufo = guardar(geometriaTufo({ semente: 3 }));
  const mTufo = add(instanciar(tufo, matTufo, perto, (a) => ({ escala: a.altura * 1.4, altura: a.altura, afundar: 0.03 }), { nome: "capim" }));
  mTufo.receiveShadow = true;
  const mCartao = add(instanciar(guardar(geometriaCruzada({ largura: 1.6, altura: 1 })), matCartao, longe, (a) => ({ escala: a.altura, afundar: 0.05 }), { nome: "capim-longe" }));
  mCartao.receiveShadow = true;

  cena.add(grupo);
  return {
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
