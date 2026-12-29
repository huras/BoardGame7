import * as THREE from "three";
import { COR, LAYOUT, TRILHA_CARROCA, cilindro, esfera, grupo, hash, material } from "./comum.js";

const RAIO_CHAO = 140;

function chao() {
  const geo = new THREE.CircleGeometry(RAIO_CHAO, 96, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cores = new Float32Array(pos.count * 3);
  const terra = new THREE.Color(0x8a6a44);
  const capim = new THREE.Color(0x8c8a4a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const d = Math.hypot(x - 0, z - 4);
    const mistura = THREE.MathUtils.smoothstep(d, 18, 45);
    c.copy(terra).lerp(capim, mistura);
    const ruido = (hash(i * 3.7) - 0.5) * 0.06;
    cores[i * 3] = c.r + ruido;
    cores[i * 3 + 1] = c.g + ruido;
    cores[i * 3 + 2] = c.b + ruido * 0.5;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.receiveShadow = true;
  return m;
}

/** Faixa achatada de terra batida ligando as etapas até a torre. */
function trilha() {
  const pontos = [
    LAYOUT.barreiro.pos,
    LAYOUT.moldagem.pos,
    LAYOUT.secagem.pos,
    LAYOUT.forno.pos,
    ...TRILHA_CARROCA,
    LAYOUT.torre.pos,
  ].map((p) => new THREE.Vector3(p.x, 0.02, p.z + 2.2 * (p === LAYOUT.torre.pos ? 0 : 1)));
  const curva = new THREE.CatmullRomCurve3(pontos);
  const amostras = curva.getSpacedPoints(120);
  const largura = 1.6;
  const pos = [];
  const lado = new THREE.Vector3();
  for (let i = 0; i < amostras.length; i++) {
    const p = amostras[i];
    const t = curva.getTangentAt(i / (amostras.length - 1));
    lado.set(-t.z, 0, t.x).normalize().multiplyScalar(largura / 2);
    pos.push(p.x + lado.x, 0.03, p.z + lado.z, p.x - lado.x, 0.03, p.z - lado.z);
  }
  const indices = [];
  for (let i = 0; i < amostras.length - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material(0x6f5236, { roughness: 1 }));
  m.receiveShadow = true;
  return m;
}

function acacia(x, z, escala) {
  const tronco = cilindro(0.18, 0.3, 3.2, COR.MADEIRA_ESCURA, 0, 0, 0, 6);
  tronco.rotation.z = 0.12;
  const copa = esfera(2.4, 0x5e6b32, 0.3, 3.6, 0);
  copa.scale.set(1.3, 0.32, 1.1);
  const g = grupo(tronco, copa);
  g.position.set(x, 0, z);
  g.scale.setScalar(escala);
  return g;
}

function capins() {
  const geo = new THREE.ConeGeometry(0.22, 0.7, 4);
  geo.translate(0, 0.35, 0);
  const quantidade = 420;
  const inst = new THREE.InstancedMesh(geo, material(0x9c9050), quantidade);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  let n = 0;
  for (let i = 0; n < quantidade && i < quantidade * 4; i++) {
    const ang = hash(i * 1.3) * Math.PI * 2;
    const raio = 20 + hash(i * 2.9) * 70;
    p.set(Math.cos(ang) * raio, 0, 4 + Math.sin(ang) * raio);
    if (Math.hypot(p.x - LAYOUT.torre.pos.x, p.z - LAYOUT.torre.pos.z) < 8) continue;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(i) * 6.28);
    const e = 0.6 + hash(i * 5.1) * 0.9;
    s.set(e, e * (0.8 + hash(i * 7.7) * 0.8), e);
    m.compose(p, q, s);
    inst.setMatrixAt(n++, m);
  }
  inst.count = n;
  inst.receiveShadow = true;
  return inst;
}

function pedras() {
  const geo = new THREE.DodecahedronGeometry(0.5, 0);
  const quantidade = 60;
  const inst = new THREE.InstancedMesh(geo, material(COR.PEDRA), quantidade);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < quantidade; i++) {
    const ang = hash(i * 4.1) * Math.PI * 2;
    const raio = 16 + hash(i * 8.3) * 50;
    const e = 0.4 + hash(i * 3.3) * 1.2;
    q.setFromEuler(new THREE.Euler(hash(i) * 3, hash(i * 2) * 3, 0));
    m.compose(
      new THREE.Vector3(Math.cos(ang) * raio, e * 0.15, 4 + Math.sin(ang) * raio),
      q,
      new THREE.Vector3(e, e * 0.6, e)
    );
    inst.setMatrixAt(i, m);
  }
  inst.castShadow = true;
  inst.receiveShadow = true;
  return inst;
}

export function criarTerreno() {
  const g = grupo(chao(), trilha(), capins(), pedras());
  const arvores = [
    [-34, -12, 1.2],
    [-28, 22, 1],
    [26, 18, 1.1],
    [34, -16, 1.3],
    [-8, -22, 0.9],
    [4, 30, 1.05],
    [-46, 6, 1.4],
    [44, 6, 1.2],
  ];
  for (const [x, z, e] of arvores) g.add(acacia(x, z, e));
  return { grupo: g };
}
