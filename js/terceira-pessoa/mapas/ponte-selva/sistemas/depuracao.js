import * as THREE from "three";
import { CHECKPOINTS, CHEGADA, GUARDA, MARGENS, MOEDAS, PONTE, ROTA, TRILHAS, alturaPonte, alturaTerreno, bordaEm } from "../layout/layout-ponte.js";

/** Sobreposição do F1: rota, trilhas, moedas, checkpoints e a área da guardiã. */
export function criarDepuracaoPonte({ grupo }) {
  const raiz = new THREE.Group();
  raiz.name = "ponte-selva:depuracao";
  raiz.visible = false;
  grupo.add(raiz);
  const disposaveis = [];
  const guardar = (x) => { disposaveis.push(x); return x; };
  const linha = (pontos, cor) => {
    const g = guardar(new THREE.BufferGeometry().setFromPoints(pontos));
    const m = guardar(new THREE.LineBasicMaterial({ color: cor, depthTest: false, transparent: true, fog: false }));
    const l = new THREE.Line(g, m);
    l.renderOrder = 1000;
    raiz.add(l);
  };
  const esfera = guardar(new THREE.SphereGeometry(0.25, 8, 6));
  const anel = guardar(new THREE.RingGeometry(0.95, 1, 40).rotateX(-Math.PI / 2));
  const mats = new Map();
  const marca = (geo, cor, [x, y, z], escala = 1) => {
    if (!mats.has(cor)) mats.set(cor, guardar(new THREE.MeshBasicMaterial({ color: cor, depthTest: false, transparent: true, opacity: 0.9, fog: false })));
    const o = new THREE.Mesh(geo, mats.get(cor));
    o.position.set(x, y, z);
    o.scale.setScalar(escala);
    o.renderOrder = 1000;
    raiz.add(o);
  };
  const v = (x, y, z) => new THREE.Vector3(x, y + 0.15, z);

  linha(ROTA.map((p) => v(...p)), 0x40ff80);
  for (const t of [TRILHAS.lateralOeste, TRILHAS.lateralLeste]) linha(t.map(([x, z]) => v(x, alturaTerreno(x, z), z)), 0xc0ff40);
  for (const m of MOEDAS) marca(esfera, 0xffffff, m.posicao);
  for (const c of CHECKPOINTS) marca(anel, 0x3080ff, [c.posicao[0], c.posicao[1] + 0.1, c.posicao[2]], c.raio);
  marca(anel, 0xffffff, [CHEGADA.posicao[0], CHEGADA.posicao[1] + 0.1, CHEGADA.posicao[2]], CHEGADA.raio);
  const yG = alturaPonte(GUARDA.z) + 0.2;
  marca(anel, 0xff9020, [GUARDA.x, yG, GUARDA.z], GUARDA.percepcao);
  marca(anel, 0xff3030, [GUARDA.x, yG, GUARDA.z], GUARDA.conversa);
  for (const z of [GUARDA.barreira, ...GUARDA.arena]) {
    const y = alturaPonte(z) + 1;
    linha([v(-PONTE.largura / 2, y, z), v(PONTE.largura / 2, y, z)], 0xff3030);
  }
  for (const m of Object.values(MARGENS)) {
    const borda = [];
    for (let x = m.x[0]; x <= m.x[1]; x += 1) {
      const z = bordaEm(x, m.lado);
      borda.push(v(x, alturaTerreno(x, z), z));
    }
    linha(borda, 0xffd040);
  }

  return {
    definir(ligada) {
      raiz.visible = !!ligada;
    },
    liberar() {
      raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
