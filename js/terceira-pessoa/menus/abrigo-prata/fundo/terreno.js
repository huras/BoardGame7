import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarSorteio } from "../../comum/ruido.js";
import { alturaTerreno, espalharChao } from "../layout/layout-abrigo.js";

/** Grade mais densa perto da câmera. */
function geometriaChao(n) {
  const geo = new THREE.PlaneGeometry(1, 1, n, n);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) * 2, v = 0.5 - p.getZ(i);
    const x = Math.sign(u) * (Math.abs(u) * 8 + u * u * 40);
    const z = 6 - (v * 10 + v * v * v * 50);
    p.setXYZ(i, x, alturaTerreno(x, z), z);
  }
  geo.computeVertexNormals();
  return geo;
}

function geometriaPalha(quantidade) {
  const c = criarConstrutor({ extra: 2 });
  const s = criarSorteio(44);
  for (const it of espalharChao({ quantidade, semente: 31 })) {
    const comp = 0.08 + s() * 0.18, dx = Math.cos(it.giro) * comp, dz = Math.sin(it.giro) * comp;
    const w = 0.004, k = 0.6 + it.tom * 0.6;
    const pts = [0, 0.5, 1].map((t) => [it.x + dx * t, it.y + 0.006 + Math.sin(t * Math.PI) * 0.01, it.z + dz * t]);
    const ox = (-dz / comp) * w, oz = (dx / comp) * w;
    const ids = pts.map((q) => [c.vertice([q[0] - ox, q[1], q[2] - oz], [0, 1, 0], [0, 0], [k, k, k]), c.vertice([q[0] + ox, q[1], q[2] + oz], [0, 1, 0], [1, 0], [k, k, k])]);
    for (let i = 0; i < 2; i += 1) c.quad(ids[i][0], ids[i][1], ids[i + 1][1], ids[i + 1][0]);
  }
  return c.geometria("aVento");
}

export function criarTerreno({ cena, materiais, perfil }) {
  const grupo = new THREE.Group();
  grupo.name = "abrigo-prata:terreno";
  const chao = new THREE.Mesh(geometriaChao(perfil.grade), materiais.solo);
  chao.receiveShadow = true;

  const itens = espalharChao({ quantidade: perfil.pedras });
  const pedras = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.012, 0), materiais.pedra, itens.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cor = new THREE.Color();
  itens.forEach((it, i) => {
    q.setFromEuler(e.set(it.tom * 3, it.giro, 0));
    pedras.setMatrixAt(i, m.compose(new THREE.Vector3(it.x, it.y + 0.002, it.z), q, new THREE.Vector3(it.escala, it.escala * 0.6, it.escala)));
    pedras.setColorAt(i, cor.setScalar(0.5 + it.tom * 0.7));
  });
  pedras.receiveShadow = true;

  const palha = new THREE.Mesh(geometriaPalha(perfil.pedras), materiais.fiapo);
  palha.receiveShadow = true;

  grupo.add(chao, pedras, palha);
  cena.add(grupo);
  return {
    liberar() {
      grupo.removeFromParent();
      for (const o of grupo.children) o.geometry.dispose();
      pedras.dispose();
    },
  };
}
