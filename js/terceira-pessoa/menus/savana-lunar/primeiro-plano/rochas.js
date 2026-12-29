import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarRuido, criarSorteio, misturar, suave } from "../../comum/ruido.js";
import { escalaTela, pontoTela } from "../layout/enquadramento.js";
import { PEDRAS } from "../layout/layout-savana.js";

/** Bloco de rocha facetado, de raio unitário. */
function geometriaPedra(semente, detalhe, achatar = 0.7) {
  const ruido = criarRuido(semente);
  const s = criarSorteio(semente);
  const g = new THREE.IcosahedronGeometry(1, detalhe);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const m = mergeVertices(g);
  g.dispose();
  const P = m.attributes.position;
  const cortes = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 * 3 + s();
    const y = -0.5 + (i / 11) * 1.5 + (s() - 0.5) * 0.3;
    return { n: new THREE.Vector3(Math.cos(a), y, Math.sin(a)).normalize(), d: 0.5 + s() * 0.2 };
  });
  const v = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 1) {
    v.fromBufferAttribute(P, i);
    const n = ruido.fbm(v.x * 2.2 + v.y * 0.9, v.z * 2.2 - v.y, 4);
    v.multiplyScalar(1.3 + n * 0.5);
    for (const c of cortes) {
      const d = v.dot(c.n) - c.d - n * 0.08;
      if (d > 0) v.addScaledVector(c.n, -d * 0.85);
    }
    v.multiplyScalar(1 + ruido.fbm(v.x * 5 + v.y * 2, v.z * 5, 3) * 0.12);
    const fenda = suave(0.6, 0.9, ruido.cristas(v.x * 3 + v.y, v.z * 3, 2));
    v.multiplyScalar(1.25 - fenda * 0.08);
    v.y *= achatar;
    P.setXYZ(i, v.x, v.y, v.z);
  }
  m.computeVertexNormals();
  // Mistura normais de face para as quinas ficarem marcadas.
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

const PERFIL_ESQUERDO = [
  [-0.3, 0.05],
  [0.0, 0.06],
  [0.2, 0.08],
  [0.4, 0.11],
  [0.52, 0.14],
  [0.6, 0.18],
  [0.8, 0.19],
  [1.0, 0.21],
  [1.4, 0.23],
];

/** Borda direita da parede esquerda em coordenadas de tela. */
export function bordaEsquerda(v) {
  for (let i = 0; i < PERFIL_ESQUERDO.length - 1; i += 1) {
    const [v0, u0] = PERFIL_ESQUERDO[i];
    const [v1, u1] = PERFIL_ESQUERDO[i + 1];
    if (v <= v1) return misturar(u0, u1, suave(v0, v1, v));
  }
  return PERFIL_ESQUERDO[PERFIL_ESQUERDO.length - 1][1];
}

export const DISTANCIA_PAREDE = 6;

/** Pedras espalhadas e as rochas que emolduram a cena. */
export function criarRochas({ grupo, moldura, materiais, qualidade }) {
  const s = criarSorteio(606);
  const detalhe = qualidade.densidade < 0.5 ? 3 : 4;
  const modelos = [0, 1, 2, 3].map((i) => geometriaPedra(700 + i, detalhe));
  const blocos = [0, 1, 2].map((i) => geometriaPedra(760 + i, detalhe, 1));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const esc = new THREE.Vector3();

  const por = (c, geo, p, escala, giro, base, topo) => {
    q.setFromEuler(e.set(...giro));
    m.compose(pos.set(...p), q, esc.set(...escala));
    const tom = 0.85 + s() * 0.3;
    c.anexar(geo, m, {
      k: (w) => {
        const t = tom * (0.3 + 0.8 * suave(base, topo, w[1]));
        return [t, t, t * 1.05];
      },
    });
  };

  const pedras = criarConstrutor({ uv: false });
  PEDRAS.forEach((p, i) => {
    const r = p.raio;
    por(pedras, modelos[i % 4], [p.x, p.y + r * 0.3, p.z], [r * 1.25, r * 1.1, r], [(s() - 0.5) * 0.3, s() * 6.28, (s() - 0.5) * 0.3], p.y - r * 0.2, p.y + r * 0.9);
    for (let k = 0; k < 4; k += 1) {
      const a = s() * Math.PI * 2;
      const r2 = r * (0.12 + s() * 0.2);
      por(pedras, modelos[(i + k + 1) % 4], [p.x + Math.cos(a) * r * 1.5, p.y + r2 * 0.2, p.z + Math.sin(a) * r * 1.2], [r2, r2, r2], [0, s() * 6.28, 0], p.y, p.y + r2);
    }
  });

  // Parede esquerda feita de blocos empilhados.
  const molduraC = criarConstrutor({ uv: false });
  const D = DISTANCIA_PAREDE;
  const metro = escalaTela(D);
  let v = -0.35;
  let i = 0;
  while (v < 1.4) {
    const h = 0.16 + s() * 0.12;
    const borda = bordaEsquerda(v + h / 2);
    const r = metro * h * 0.7;
    for (let camada = 0; camada < 3; camada += 1) {
      const k = r * (1 + camada * 0.4);
      const u = borda - (k / metro / 1.78) * 0.85 - camada * 0.06 + (s() - 0.5) * 0.01;
      const p = pontoTela(u, v + h / 2, D + camada * 0.5 - s() * 0.2);
      por(molduraC, blocos[i++ % 3], p, [k, k * 1.5, k * 0.9], [(s() - 0.5) * 0.3, s() * 6.28, (s() - 0.5) * 0.3], p[1] - k * 1.4, p[1] + k * 1.4);
    }
    v += h * 0.75;
  }

  // Rocha alta no canto direito.
  const base = pontoTela(1.0, 0.86, 5);
  const rc = escalaTela(5) * 0.15;
  por(molduraC, blocos[1], base, [rc * 0.9, rc * 2.0, rc], [0.1, 0.6, -0.2], base[1] - rc * 1.5, base[1] + rc * 1.6);
  const base2 = pontoTela(0.95, 1.02, 4.6);
  por(molduraC, blocos[2], base2, [rc * 0.7, rc * 0.8, rc * 0.7], [0, 1.2, 0.1], base2[1] - rc * 0.6, base2[1] + rc * 0.7);

  for (const g of [...modelos, ...blocos]) g.dispose();

  const malhas = [
    [pedras.geometria(), grupo, "pedras"],
    [molduraC.geometria(), moldura, "moldura"],
  ].map(([geo, pai, nome]) => {
    const malha = new THREE.Mesh(geo, materiais.rocha);
    malha.castShadow = malha.receiveShadow = true;
    malha.name = `savana-lunar:${nome}`;
    pai.add(malha);
    return malha;
  });

  return {
    liberar() {
      for (const malha of malhas) {
        malha.removeFromParent();
        malha.geometry.dispose();
      }
    },
  };
}
