import * as THREE from "three";
import { espalharFloresta } from "../layout/espalhamento.js";
import { PALETA } from "../materiais/paleta.js";
import { geometriaArbusto, geometriaArvoreVale, geometriaImpostor } from "./geometria-arvore.js";
import { VENTO, VENTO_CABECA, criarMaterialFolhagem, criarProfundidadeFolhagem } from "./material-folhagem.js";

function instanciar(geo, material, lista, { sombra = false, profundidade = null, afundar = 0.3 } = {}) {
  const malha = new THREE.InstancedMesh(geo, material, lista.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const e = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);
  const cor = new THREE.Color();
  lista.forEach((a, i) => {
    q.setFromAxisAngle(cima, a.giro);
    p.set(a.x, a.y - afundar * a.escala, a.z);
    e.set(a.escala, a.escala * (0.85 + a.tom * 0.3), a.escala);
    malha.setMatrixAt(i, m.compose(p, q, e));
    const t = a.tom;
    cor.setRGB(0.8 + t * 0.4, 0.85 + (1 - t) * 0.3, 0.75 + ((t * 7) % 1) * 0.3);
    malha.setColorAt(i, cor);
  });
  malha.instanceMatrix.needsUpdate = true;
  malha.computeBoundingSphere();
  malha.castShadow = sombra;
  malha.receiveShadow = sombra;
  if (profundidade) malha.customDepthMaterial = profundidade;
  return malha;
}

export function criarMaterialTronco(atmosfera) {
  return atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: PALETA.casca, roughness: 0.9, vertexColors: true }), {
    chave: "tronco-inst",
    verticeCabeca: VENTO_CABECA,
    vertice: VENTO,
  });
}

/** Floresta instanciada em três níveis de detalhe. */
export function criarFloresta({ cena, atmosfera, materiais, qualidade, dirLuz, evitar }) {
  const grupo = new THREE.Group();
  grupo.name = "por-do-sol:floresta";
  const disposaveis = [];
  const guardar = (o) => (disposaveis.push(o), o);

  const arvores = espalharFloresta({ densidade: qualidade.densidade, evitar });
  const folhas = guardar(criarMaterialFolhagem(atmosfera, { mapa: materiais.texturas.folhas, chave: "cartao", dirLuz }));
  const tronco = guardar(criarMaterialTronco(atmosfera));
  const prof = guardar(criarProfundidadeFolhagem(atmosfera, materiais.texturas.folhas));

  const adicionar = (geo, mat, lista, op) => {
    if (!lista.length) return;
    const malha = instanciar(geo, mat, lista, op);
    grupo.add(malha);
    disposaveis.push(malha);
  };

  // Perto: arbustos largos de cartões de folhas.
  for (let v = 0; v < 3; v += 1) {
    const lista = arvores.perto.filter((a) => a.variante === v);
    const g = geometriaArbusto({ semente: 10 + v * 7, altura: 10, largura: 5 + v * 0.5, cartoes: Math.round(360 * Math.max(0.6, qualidade.densidade)) });
    adicionar(guardar(g), folhas, lista, { sombra: true, profundidade: prof, afundar: 1 });
  }

  // Vale e meio: árvores de tronco aparente e copa alta com folhagem miúda.
  const fina = guardar(criarMaterialFolhagem(atmosfera, { mapa: materiais.texturas.folhagemFina, chave: "fina", dirLuz, translucidez: 1, recorte: 0.35 }));
  fina.color.setScalar(1.15);
  const formas = [
    { largura: 3.6, lobos: 5, alongar: 1 },
    { largura: 2.8, lobos: 4, alongar: 1.3 },
    { largura: 4.2, lobos: 5, alongar: 0.85 },
  ];
  for (const [id, cartoes, detalhe] of [["vale", 20, 1], ["meio", 8, 0]]) {
    formas.forEach((forma, v) => {
      const lista = arvores[id].filter((a) => a.variante === v);
      const g = geometriaArvoreVale({ semente: 70 + v * 3, altura: 10, ...forma, cartoes, detalhe });
      adicionar(guardar(g.tronco), tronco, lista);
      adicionar(guardar(g.folhas), fina, lista);
    });
  }
  // Longe: impostores voltados para a câmera.
  const longe = guardar(criarMaterialFolhagem(atmosfera, { mapa: materiais.texturas.impostor, chave: "impostor", dirLuz, translucidez: 0.6, recorte: 0.35 }));
  const voltadas = arvores.longe.map((a) => ({ ...a, giro: Math.atan2(-a.x, -a.z) + (a.tom - 0.5) * 0.5 }));
  adicionar(guardar(geometriaImpostor({ semente: 90, altura: 10, largura: 5.6 })), longe, voltadas, { afundar: 1.2 });

  cena.add(grupo);
  return {
    grupo,
    materiais: { folhas, tronco, prof },
    total: Object.values(arvores).reduce((soma, lista) => soma + lista.length, 0),
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
