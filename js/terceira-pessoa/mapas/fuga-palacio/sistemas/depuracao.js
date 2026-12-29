import * as THREE from "three";
import { CHECKPOINTS, CHEGADA, PERSEGUICAO, SECOES, TRILHA } from "../layout/layout-fuga.js";

const COR_SALTO = { pulo: 0xffd040, borda: 0xff60c0, elevador: 0x40c0ff };

/** Sobreposição do F1: rota, saltos, checkpoints e âncoras da perseguição. */
export function criarDepuracaoFuga({ grupo }) {
  const raiz = new THREE.Group();
  raiz.name = "fuga:depuracao";
  raiz.visible = false;
  grupo.add(raiz);
  const disposaveis = [];
  const material = (cor) => {
    const m = new THREE.MeshBasicMaterial({ color: cor, depthTest: false, transparent: true, opacity: 0.9, fog: false });
    disposaveis.push(m);
    return m;
  };
  const linha = (pontos, cor) => {
    const g = new THREE.BufferGeometry().setFromPoints(pontos);
    const m = new THREE.LineBasicMaterial({ color: cor, depthTest: false, transparent: true, fog: false });
    const l = new THREE.Line(g, m);
    l.renderOrder = 1000;
    raiz.add(l);
    disposaveis.push(g, m);
  };
  const esfera = new THREE.SphereGeometry(0.2, 8, 6);
  const cone = new THREE.ConeGeometry(0.35, 1, 8);
  const anel = new THREE.RingGeometry(0.8, 1, 24).rotateX(-Math.PI / 2);
  disposaveis.push(esfera, cone, anel);
  const mats = new Map();
  const marca = (geo, cor, [x, y, z], escala = 1) => {
    if (!mats.has(cor)) mats.set(cor, material(cor));
    const o = new THREE.Mesh(geo, mats.get(cor));
    o.position.set(x, y, z);
    o.scale.setScalar(escala);
    o.renderOrder = 1000;
    raiz.add(o);
    return o;
  };

  const v = (p, dy = 0.15) => new THREE.Vector3(p[0], p[1] + dy, p[2]);
  linha(TRILHA.map((t) => v(t.posicao)), 0x40ff80);
  for (let i = 0; i < TRILHA.length - 1; i += 1) {
    const a = TRILHA[i];
    if (a.tipo !== "decolagem") continue;
    const b = TRILHA[i + 1];
    const cor = COR_SALTO[a.mecanica] ?? 0xffffff;
    const arco = [];
    for (let k = 0; k <= 12; k += 1) {
      const t = k / 12;
      const p = v(a.posicao).lerp(v(b.posicao), t);
      p.y += Math.sin(t * Math.PI) * 1.2;
      arco.push(p);
    }
    linha(arco, cor);
    marca(esfera, cor, [a.posicao[0], a.posicao[1] + 0.2, a.posicao[2]]);
    marca(esfera, cor, [b.posicao[0], b.posicao[1] + 0.2, b.posicao[2]], 0.7);
  }
  for (const c of CHECKPOINTS) marca(anel, 0x3080ff, [c.posicao[0], c.posicao[1] + 0.1, c.posicao[2]], 1.2);
  for (const s of PERSEGUICAO.surgimentos) marca(cone, 0xff3030, [s.posicao[0], s.posicao[1] + 0.5, s.posicao[2]]);
  for (const s of PERSEGUICAO.interceptacoes) marca(cone, 0xff9020, [s.posicao[0], s.posicao[1] + 0.5, s.posicao[2]]).rotation.x = Math.PI;
  marca(anel, 0xffffff, [CHEGADA.posicao[0], CHEGADA.posicao[1] + 0.1, CHEGADA.posicao[2]], CHEGADA.raio);
  for (const s of SECOES) {
    const y = TRILHA.find((t) => t.secao === s.id)?.posicao[1] ?? 0;
    linha([new THREE.Vector3(s.x[0], y, s.z[1]), new THREE.Vector3(s.x[1], y, s.z[1])], 0xffffff);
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
