import * as THREE from "three";

/** Posição de cada etapa no terreno e para onde a câmera olha ao selecioná-la. */
export const LAYOUT = {
  barreiro: { pos: new THREE.Vector3(-19, 0, 3), rot: 0.5 },
  moldagem: { pos: new THREE.Vector3(-11.5, 0, 8), rot: 0.25 },
  secagem: { pos: new THREE.Vector3(-3, 0, 10), rot: 0 },
  forno: { pos: new THREE.Vector3(5.5, 0, 8.5), rot: -0.3 },
  carroca: { pos: new THREE.Vector3(9, 0, 6.5), rot: -0.7 },
  torre: { pos: new THREE.Vector3(14, 0, -3), rot: 0 },
};

/** Onde ficam as pilhas de estoque entre uma etapa e outra. */
export const PILHAS = {
  barro: new THREE.Vector3(-15.5, 0, 6.6),
  cru: new THREE.Vector3(-7.5, 0, 10.2),
  seco: new THREE.Vector3(1.2, 0, 11.2),
  queimado: new THREE.Vector3(8.6, 0, 10.4),
  entregue: new THREE.Vector3(10.2, 0, -0.2),
};

/** Trilha das carroças: do pátio do forno até o pé da torre. */
export const TRILHA_CARROCA = [
  new THREE.Vector3(8.6, 0, 9.2),
  new THREE.Vector3(10.6, 0, 6),
  new THREE.Vector3(11.2, 0, 2.6),
  new THREE.Vector3(10.6, 0, 0.6),
];

export const COR = {
  TIJOLO: 0x9a4a28,
  TIJOLO_CRU: 0x8f7050,
  TIJOLO_SECO: 0xb39070,
  BARRO: 0x6e4f33,
  LAMA: 0x45301e,
  MADEIRA: 0x6b4a2c,
  MADEIRA_ESCURA: 0x4a3220,
  PALHA: 0xa88c54,
  PEDRA: 0x8a8279,
  FERRO: 0x3a3634,
  FOGO: 0xff8a2a,
  BOCA: 0x120a06,
  CORDA: 0x3a2c1c,
  PANO: 0xcfc2a2,
};

const cacheMateriais = new Map();

export function material(cor, extra = {}) {
  const chave = `${cor}|${JSON.stringify(extra)}`;
  let m = cacheMateriais.get(chave);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.9, flatShading: true, ...extra });
    cacheMateriais.set(chave, m);
  }
  return m;
}

export function descartarMateriais() {
  for (const m of cacheMateriais.values()) m.dispose();
  cacheMateriais.clear();
}

function malha(geo, cor, x, y, z, extra) {
  const m = new THREE.Mesh(geo, material(cor, extra));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Caixa com a base apoiada em `y`. */
export function caixa(l, a, p, cor, x = 0, y = 0, z = 0, extra) {
  return malha(new THREE.BoxGeometry(l, a, p), cor, x, y + a / 2, z, extra);
}

export function cilindro(rTopo, rBase, a, cor, x = 0, y = 0, z = 0, lados = 10, extra) {
  return malha(new THREE.CylinderGeometry(rTopo, rBase, a, lados), cor, x, y + a / 2, z, extra);
}

export function esfera(r, cor, x = 0, y = 0, z = 0, extra, detalhe = 1) {
  return malha(new THREE.IcosahedronGeometry(r, detalhe), cor, x, y, z, extra);
}

export function grupo(...filhos) {
  const g = new THREE.Group();
  for (const f of filhos) g.add(f);
  return g;
}

/** Número pseudoaleatório estável em [0, 1). */
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Geometria de tijolo unitária com a base em y = 0. */
export function geometriaTijoloUnitario() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  return geo;
}

export function descartarGrupo(raiz) {
  raiz.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}
