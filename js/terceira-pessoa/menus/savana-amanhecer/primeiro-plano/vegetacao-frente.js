import * as THREE from "three";
import { geometriaArbusto, geometriaTufo } from "../../comum/geometria-savana.js";
import { criarSorteio } from "../../comum/ruido.js";
import { escalaTela, pontoTela } from "../layout/enquadramento.js";
import { chaoNaTela } from "../layout/layout-amanhecer.js";
import { criarMaterialFolhagem } from "../materiais/materiais.js";
import { PALETA } from "../materiais/paleta.js";
import { geometriaTouceira } from "../vegetacao/geometria.js";
import { DISTANCIA_LAJE, topoLaje } from "./laje.js";

/** Touceiras do primeiro plano e vegetação sobre a laje. */
export function criarVegetacaoFrente({ grupo, moldura, atmosfera, materiais, laje, qualidade }) {
  const s = criarSorteio(2301);
  const disposaveis = [];
  const guardar = (o) => (disposaveis.push(o), o);
  const matVerde = guardar(criarMaterialFolhagem(atmosfera, { chave: "touceira", cor: PALETA.capimVerde, translucidez: 1.1 }));
  const touceira = guardar(geometriaTouceira({ semente: 11 }));
  const tufo = guardar(geometriaTufo({ semente: 13, laminas: 12 }));
  const arbusto = guardar(geometriaArbusto({ semente: 15, cartoes: 120 }));
  const malhas = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const e = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);
  const cor = new THREE.Color();

  const lote = (geo, mat, pai, itens, nome) => {
    const malha = guardar(new THREE.InstancedMesh(geo, mat, itens.length));
    itens.forEach(([x, y, z, k], i) => {
      q.setFromAxisAngle(cima, s() * Math.PI * 2);
      malha.setMatrixAt(i, m.compose(p.set(x, y, z), q, e.setScalar(k)));
      const t = 0.8 + s() * 0.4;
      malha.setColorAt(i, cor.setRGB(t, t, t * 0.95));
    });
    malha.computeBoundingSphere();
    malha.receiveShadow = true;
    if (mat === materiais.folhas) {
      malha.castShadow = true;
      malha.customDepthMaterial = materiais.profFolhas;
    }
    malha.name = `savana-amanhecer:${nome}`;
    pai.add(malha);
    malhas.push(malha);
  };

  const dens = Math.max(0.5, qualidade.densidade);
  const frente = [];
  for (let i = 0; i < Math.round(40 * dens); i += 1) {
    const u = s() < 0.5 ? s() * 0.45 : 0.3 + s() * 0.75;
    const v = 0.93 + s() * 0.15;
    const [x, y, z] = chaoNaTela(u, v);
    frente.push([x, y - 0.05, z, escalaTela(Math.hypot(x, z)) * (0.1 + s() * 0.1)]);
  }
  lote(touceira, matVerde, grupo, frente, "touceiras");
  // Moitas que escondem o pé da laje.
  const pe = [];
  for (let i = 0; i < Math.round(18 * dens); i += 1) {
    const d = DISTANCIA_LAJE - 1.2 + s() * 0.8;
    const [x, y, z] = pontoTela(s() * 0.3, 1.02 + s() * 0.1, d);
    pe.push([x, y, z, escalaTela(d) * (0.14 + s() * 0.12)]);
  }
  lote(touceira, matVerde, moldura, pe, "pe-laje");

  const { canto, metro } = laje;
  const sobre = [];
  const moitas = [];
  for (let i = 0; i < Math.round(90 * dens); i += 1) {
    const t = topoLaje(canto[0] - 0.3 - s() * metro * 0.8, canto[2] - 0.3 - s() * metro * 0.6);
    sobre.push([t.x, t.y - 0.04, t.z, metro * (0.04 + s() * 0.06)]);
  }
  for (let i = 0; i < 5; i += 1) {
    const t = topoLaje(canto[0] - metro * (0.3 + s() * 0.4), canto[2] - metro * (0.25 + s() * 0.35));
    moitas.push([t.x, t.y - 0.05, t.z, metro * (0.06 + s() * 0.04)]);
  }
  lote(tufo, matVerde, moldura, sobre, "capim-laje");
  lote(touceira, matVerde, moldura, sobre.filter((_, i) => i % 6 === 0).map(([x, y, z, k]) => [x, y, z, k * 1.4]), "touceiras-laje");
  lote(arbusto, materiais.folhas, moldura, moitas, "moitas-laje");

  return {
    liberar() {
      for (const malha of malhas) malha.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
