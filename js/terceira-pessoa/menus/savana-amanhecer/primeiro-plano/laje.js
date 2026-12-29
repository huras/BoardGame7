import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarRuido, criarSorteio, misturar, suave } from "../../comum/ruido.js";
import { escalaTela, pontoTela } from "../layout/enquadramento.js";

export const DISTANCIA_LAJE = 5;
export const TOPO_LAJE = 0.6;
export const BORDA_LAJE = 0.24;

const ruido = criarRuido(2203);
const metro = escalaTela(DISTANCIA_LAJE);
const canto = pontoTela(BORDA_LAJE, TOPO_LAJE, DISTANCIA_LAJE);

const LARGURA = metro * 1.2;
const FUNDO = metro * 0.9;
const ALTURA = metro * 1.2;
const centro = new THREE.Vector3(canto[0] - LARGURA / 2, canto[1] - ALTURA / 2, canto[2] - FUNDO / 2);

const GIRO_C = Math.cos(-0.35);
const GIRO_S = Math.sin(-0.35);

/** Deformação compartilhada pela laje e pelo que se apoia nela. */
function deformar(p) {
  const queda = Math.max(0, canto[1] - p.y);
  // A base se alarga e o topo sobe para a esquerda e para trás.
  const alarga = queda * 0.25;
  const dx = p.x - centro.x;
  const dz = p.z - centro.z;
  const l = Math.hypot(dx, dz) || 1;
  // Gira a laje em torno do canto para mostrar a lateral.
  const rx = p.x - canto[0];
  const rz = p.z - canto[2];
  const x = canto[0] + rx * GIRO_C - rz * GIRO_S + (dx / l) * alarga;
  const z = canto[2] + rx * GIRO_S + rz * GIRO_C + (dz / l) * alarga;
  const sobe = (canto[2] - z) * 0.06 + Math.min(canto[0] - x, 2.5) * 0.08;
  return new THREE.Vector3(x, p.y + sobe * (1 - suave(0, ALTURA, queda)), z);
}

/** Ponto do topo da laje, a partir de coordenadas locais antes do giro. */
export function topoLaje(x, z) {
  const p = deformar(new THREE.Vector3(x, canto[1], z));
  p.y += ruido.fbm(p.x * 0.6, p.z * 0.6, 3) * 0.15;
  return p;
}

/** Laje rochosa no canto esquerdo, um bloco arredondado esculpido em estratos. */
function geometriaLaje(qualidade) {
  const seg = qualidade.densidade < 0.5 ? 48 : 90;
  const caixa = new THREE.BoxGeometry(LARGURA, ALTURA, FUNDO, seg, seg, Math.round(seg * 0.75));
  caixa.deleteAttribute("normal");
  caixa.deleteAttribute("uv");
  const geo = mergeVertices(caixa);
  caixa.dispose();
  const P = geo.attributes.position;
  const cores = new Float32Array(P.count * 3);
  const meio = new THREE.Vector3(LARGURA / 2, ALTURA / 2, FUNDO / 2);
  const raio = metro * 0.07;
  const interno = meio.clone().subScalar(raio);
  const v = new THREE.Vector3();
  const q = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 1) {
    v.fromBufferAttribute(P, i);
    q.set(
      THREE.MathUtils.clamp(v.x, -interno.x, interno.x),
      THREE.MathUtils.clamp(v.y, -interno.y, interno.y),
      THREE.MathUtils.clamp(v.z, -interno.z, interno.z),
    );
    n.subVectors(v, q).normalize();
    const base = deformar(q.clone().addScaledVector(n, raio).add(centro));
    const px = base.x * 1.1 + base.z * 0.9;
    const py = base.y * 1.1 + base.z * 0.5;
    const camada = base.y * 2.4 + px * 0.3 + ruido.fbm(px * 0.4, py * 0.3, 2) * 1.4;
    const dg = Math.floor(camada);
    const f = camada - dg;
    const cel = Math.floor(px * 0.9 + ruido(dg * 0.3, 1) * 2);
    const bloco = ruido.fbm(px * 1.2 + 5, py * 1.2, 4);
    const fenda = ruido.cristas(px * 1.3, py * 0.5, 3);
    const local = bloco * 0.6 - fenda * 0.45 - suave(0.8, 1, f) * 0.2 + ruido(cel * 2.1, dg * 1.7) * 0.35;
    const massa = ruido.fbm(px * 0.3 + 7, py * 0.3, 2) * 0.5;
    const topo = suave(0.5, 0.9, n.y);
    const relevo = misturar(local * 0.35 + massa, ruido.fbm(base.x * 0.6, base.z * 0.6, 3) * 0.15, topo);
    base.addScaledVector(n, relevo);
    P.setXYZ(i, base.x, base.y, base.z);
    const ao = 0.4 + 0.6 * suave(-0.7, 0.3, local);
    const tom = (0.85 + ruido(dg * 0.7, 2.2) * 0.25) * misturar(1, 0.55, suave(0.5, ALTURA, canto[1] - base.y));
    cores.fill(ao * tom, i * 3, i * 3 + 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Raízes finas pendendo da borda da laje. */
function geometriaRaizes() {
  const s = criarSorteio(2211);
  const c = criarConstrutor({ uv: false, extra: 2 });
  for (let i = 0; i < 5; i += 1) {
    const x0 = canto[0] - 0.3 - s() * metro * 0.4;
    const comp = metro * (0.12 + s() * 0.28);
    const inicio = topoLaje(x0, canto[2] - 0.5);
    const pts = [[inicio.x, inicio.y + 0.02, inicio.z]];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      const p = deformar(new THREE.Vector3(x0 + Math.sin(t * 6 + i * 2) * 0.05, canto[1] - t * comp, canto[2]));
      pts.push([p.x - GIRO_S * 0.2, p.y, p.z + GIRO_C * 0.2]);
    }
    const r0 = 0.012 + s() * 0.012;
    c.tubo(pts, pts.map((_, k) => r0 * (1 - (k / pts.length) * 0.75)), 4, { k: [0.8, 0.75, 0.7], e: [0, 0] });
  }
  return c.geometria("aVento");
}

export function criarLaje({ grupo, materiais, qualidade }) {
  const geo = geometriaLaje(qualidade);
  const laje = new THREE.Mesh(geo, materiais.rocha);
  laje.name = "savana-amanhecer:laje";
  laje.castShadow = laje.receiveShadow = true;
  const gR = geometriaRaizes();
  const raizes = new THREE.Mesh(gR, materiais.casca);
  raizes.name = "savana-amanhecer:raizes";
  raizes.castShadow = raizes.receiveShadow = true;
  grupo.add(laje, raizes);
  return {
    canto,
    metro,
    liberar() {
      laje.removeFromParent();
      raizes.removeFromParent();
      geo.dispose();
      gR.dispose();
    },
  };
}
