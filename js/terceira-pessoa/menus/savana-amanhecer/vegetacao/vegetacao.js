import * as THREE from "three";
import { geometriaAcacia, geometriaArbusto, geometriaCruzada, geometriaTufo } from "../../comum/geometria-savana.js";
import { ACACIAS, MOITAS, espalharAcacias, espalharArbustos, espalharCapim, espalharFlores } from "../layout/layout-amanhecer.js";
import { criarMaterialFolhagem } from "../materiais/materiais.js";
import { PALETA } from "../materiais/paleta.js";
import { geometriaArvoreta, geometriaFlor } from "./geometria.js";

export function instanciar(geo, material, lista, montar, { sombra = false, profundidade = null, nome = "" } = {}) {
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
    malha.setColorAt(i, cor.setRGB(0.5 + t * 0.8, 0.75 + t * 0.3, 0.9 - t * 0.25));
  });
  malha.computeBoundingSphere();
  malha.castShadow = sombra;
  malha.receiveShadow = true;
  if (profundidade) malha.customDepthMaterial = profundidade;
  malha.name = `savana-amanhecer:${nome}`;
  return malha;
}

/** Acácias, moitas, capim e flores do amanhecer. */
export function criarVegetacao({ cena, atmosfera, materiais, qualidade }) {
  const grupo = new THREE.Group();
  grupo.name = "savana-amanhecer:vegetacao";
  const disposaveis = [];
  const guardar = (o) => (disposaveis.push(o), o);
  const add = (o) => (grupo.add(o), guardar(o));
  const { folhas, tronco, casca, profFolhas, texturas } = materiais;
  const dens = Math.max(0.5, qualidade.densidade);

  const plantar = (g, a, escala, giro, matTronco, nome) => {
    const t = new THREE.Mesh(guardar(g.tronco), matTronco);
    const f = new THREE.Mesh(guardar(g.folhas), folhas);
    f.customDepthMaterial = profFolhas;
    for (const m of [t, f]) {
      m.position.set(a.x, a.y, a.z);
      m.scale.setScalar(escala);
      m.rotation.y = giro;
      m.castShadow = m.receiveShadow = true;
      m.name = `savana-amanhecer:${nome}`;
      grupo.add(m);
    }
  };

  ACACIAS.forEach((a, i) => {
    const heroi = i < 2;
    const g = geometriaAcacia({
      semente: 300 + i * 17,
      largura: heroi ? 7.5 : 6.5,
      cartoes: Math.round((heroi ? 1800 : 600) * dens),
      galhos: heroi ? 8 : 6,
      detalhe: heroi ? 2 : 1,
    });
    plantar(g, a, a.altura / 10, i * 1.3, heroi ? casca : tronco, `acacia-${i}`);
  });
  MOITAS.forEach((a, i) => {
    plantar(geometriaArvoreta({ semente: 40 + i, cartoes: Math.round(220 * dens) }), a, a.altura, i * 2.1, tronco, `moita-${i}`);
  });

  const { meio, longe } = espalharAcacias({ densidade: qualidade.densidade });
  const gMeio = geometriaAcacia({ semente: 77, largura: 6.5, cartoes: Math.round(160 * dens), galhos: 5, detalhe: 1 });
  const escalaAcacia = (a) => ({ escala: a.altura / 10 });
  add(instanciar(guardar(gMeio.tronco), tronco, meio, escalaAcacia, { nome: "acacias-meio-tronco" }));
  add(instanciar(guardar(gMeio.folhas), folhas, meio, escalaAcacia, { nome: "acacias-meio" }));
  const matImp = guardar(criarMaterialFolhagem(atmosfera, { chave: "impostor", mapa: texturas.impostor, recorte: 0.35, translucidez: 0.6 }));
  add(instanciar(guardar(geometriaCruzada({ largura: 1.5, altura: 1.15, peso: 0.3 })), matImp, longe, (a) => ({ escala: a.altura }), { nome: "acacias-longe" }));

  const arbustos = espalharArbustos({ densidade: qualidade.densidade });
  add(instanciar(guardar(geometriaArbusto({ semente: 9, cartoes: 50 })), folhas, arbustos, (a) => ({ escala: a.raio, afundar: a.raio * 0.1 }), { nome: "arbustos" }));

  const capim = espalharCapim({ densidade: qualidade.densidade });
  // Faixa de transição entre lâminas e cartões.
  const ehPerto = (c) => Math.hypot(c.x, c.z) < 20 + (c.giro / (Math.PI * 2)) * 15;
  const perto = capim.filter(ehPerto);
  const adiante = capim.filter((c) => !ehPerto(c));
  const matTufo = guardar(criarMaterialFolhagem(atmosfera, { chave: "tufo", cor: 0x6a6036, translucidez: 0.7 }));
  const matCartao = guardar(criarMaterialFolhagem(atmosfera, { chave: "capim", mapa: texturas.capim, cor: 0x9a8a50, recorte: 0.3, translucidez: 0.9 }));
  add(instanciar(guardar(geometriaTufo({ semente: 5, laminas: 9 })), matTufo, perto, (a) => ({ escala: a.altura * 1.3, altura: a.altura, afundar: 0.05 }), { nome: "capim" }));
  add(instanciar(guardar(geometriaCruzada({ largura: 1.6, altura: 1 })), matCartao, adiante, (a) => ({ escala: a.altura, afundar: 0.1 }), { nome: "capim-adiante" }));

  const matFlor = guardar(criarMaterialFolhagem(atmosfera, { chave: "flor", cor: PALETA.flor, translucidez: 0.8 }));
  add(instanciar(guardar(geometriaFlor({ semente: 3 })), matFlor, espalharFlores({ densidade: qualidade.densidade }), (a) => ({ escala: a.altura }), { nome: "flores" }));

  cena.add(grupo);
  return {
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
