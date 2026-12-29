import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarRuido, criarSorteio, suave } from "../../comum/ruido.js";
import { PEDRAS, alturaTerreno } from "../layout/layout-baoba.js";

/** Bloco de rocha facetado, de raio unitário. */
function geometriaPedra(semente, detalhe) {
  const ruido = criarRuido(semente);
  const s = criarSorteio(semente);
  const g = new THREE.IcosahedronGeometry(1, detalhe);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const m = mergeVertices(g);
  g.dispose();
  const P = m.attributes.position;
  const cortes = Array.from({ length: 10 }, (_, i) => {
    const a = i * 2.4 + s();
    return { n: new THREE.Vector3(Math.cos(a), -0.3 + (i / 9) * 1.3, Math.sin(a)).normalize(), d: 0.55 + s() * 0.2 };
  });
  const v = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 1) {
    v.fromBufferAttribute(P, i);
    const n = ruido.fbm(v.x * 2.2 + v.y * 0.9, v.z * 2.2 - v.y, 4);
    v.multiplyScalar(1.25 + n * 0.5);
    for (const c of cortes) {
      const d = v.dot(c.n) - c.d - n * 0.08;
      if (d > 0) v.addScaledVector(c.n, -d * 0.85);
    }
    v.multiplyScalar(1.2 + ruido.fbm(v.x * 5 + v.y * 2, v.z * 5, 3) * 0.14);
    v.y *= 0.65;
    P.setXYZ(i, v.x, v.y, v.z);
  }
  m.computeVertexNormals();
  const f = m.toNonIndexed();
  m.dispose();
  const suaveN = f.attributes.normal.clone();
  f.computeVertexNormals();
  const N = f.attributes.normal;
  const a = new THREE.Vector3();
  for (let i = 0; i < N.count; i += 1) {
    v.fromBufferAttribute(N, i).lerp(a.fromBufferAttribute(suaveN, i), 0.65).normalize();
    N.setXYZ(i, v.x, v.y, v.z);
  }
  return f;
}

/** Pedras do primeiro plano espalhadas no capim. */
export function criarRochas({ cena, materiais, qualidade }) {
  const s = criarSorteio(3801);
  const detalhe = qualidade.densidade < 0.5 ? 3 : 4;
  const modelos = [0, 1, 2, 3].map((i) => geometriaPedra(3810 + i, detalhe));
  const c = criarConstrutor({ uv: false });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const esc = new THREE.Vector3();
  const por = (geo, x, y, z, r) => {
    q.setFromEuler(e.set((s() - 0.5) * 0.3, s() * 6.28, (s() - 0.5) * 0.3));
    m.compose(pos.set(x, y + r * 0.25, z), q, esc.set(r * 1.3, r * 1.1, r));
    const tom = 0.85 + s() * 0.3;
    c.anexar(geo, m, {
      k: (w) => {
        const t = tom * (0.3 + 0.8 * suave(y - r * 0.2, y + r * 0.8, w[1]));
        return [t, t, t * 1.05];
      },
    });
  };
  PEDRAS.forEach((p, i) => {
    por(modelos[i % 4], p.x, p.y, p.z, p.raio);
    for (let k = 0; k < 3; k += 1) {
      const a = s() * Math.PI * 2;
      const x = p.x + Math.cos(a) * p.raio * 1.6;
      const z = p.z + Math.sin(a) * p.raio * 1.3;
      por(modelos[(i + k + 1) % 4], x, alturaTerreno(x, z), z, p.raio * (0.15 + s() * 0.2));
    }
  });
  for (const g of modelos) g.dispose();
  const malha = new THREE.Mesh(c.geometria(), materiais.rocha);
  malha.castShadow = malha.receiveShadow = true;
  malha.name = "baoba-noturno:pedras";
  cena.add(malha);
  return {
    liberar() {
      malha.removeFromParent();
      malha.geometry.dispose();
    },
  };
}
