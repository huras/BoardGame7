/**
 * Machadinha da Naya: cabo de madeira curvo, cabeça de ferro forjado e amarração de couro.
 * A origem fica no ponto de pega, o cabo sobe para +Y e o fio aponta para +Z.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarSorteio } from "./geometria.js";

/** Medidas da machadinha a partir do ponto de pega. */
export const MEDIDAS_MACHADINHA = {
  cabo: -0.07,
  topo: 0.27,
  fio: 0.085,
  raio: 0.012,
};

const PEGA_NA_MAO = new THREE.Vector3(0.024, -0.07, 0);

function juntar(geos) {
  const lista = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    n.deleteAttribute("uv");
    return n;
  });
  const geo = mergeGeometries(lista);
  for (const g of lista) g.dispose();
  return geo;
}

/** Cabo levemente curvado, mais grosso na ponta de baixo. */
function geometriaCabo(sorteio) {
  const { cabo, topo, raio } = MEDIDAS_MACHADINHA;
  const geo = new THREE.CylinderGeometry(raio, raio, topo - cabo, 10, 20).translate(0, (topo + cabo) / 2, 0);
  const pos = geo.attributes.position;
  const cores = new Float32Array(pos.count * 3);
  const clara = new THREE.Color(0x8a5c36);
  const escura = new THREE.Color(0x4e3020);
  const c = new THREE.Color();
  const fase = sorteio() * 6;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const t = (y - cabo) / (topo - cabo);
    const engrossa = 1 + 0.35 * THREE.MathUtils.smoothstep(0.12 - t, 0, 0.12) - 0.12 * Math.sin(t * Math.PI);
    const x = pos.getX(i) * engrossa * 0.85;
    const z = pos.getZ(i) * engrossa * 1.15 + Math.sin(t * Math.PI) * 0.008;
    pos.setXYZ(i, x, y, z);
    const a = Math.atan2(x, z);
    const veio = 0.5 + 0.5 * Math.sin(a * 5 + y * 9 + fase) * Math.sin(y * 23 + a);
    c.copy(clara).lerp(escura, veio * 0.7).toArray(cores, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Cabeça de ferro com o fio curvo e mais largo que o olho. */
function geometriaCabeca() {
  const { topo, fio } = MEDIDAS_MACHADINHA;
  const y0 = topo - 0.035;
  const passos = 10;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const z = THREE.MathUtils.lerp(-0.03, fio, t);
    const abre = THREE.MathUtils.smoothstep(t, 0.3, 1);
    const cima = y0 + 0.018 + 0.012 * abre;
    const baixo = y0 - 0.018 - 0.04 * abre;
    const meia = THREE.MathUtils.lerp(0.014, 0.0012, THREE.MathUtils.smoothstep(t, 0.35, 1));
    const curva = 0.01 * abre;
    pos.push(meia, cima, z - curva, -meia, cima, z - curva, -meia, baixo, z - curva * 1.6, meia, baixo, z - curva * 1.6);
  }
  for (let i = 0; i < passos; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const a = i * 4 + k;
      const b = i * 4 + ((k + 1) % 4);
      idx.push(a, b, a + 4, b, b + 4, a + 4);
    }
  }
  idx.push(0, 2, 1, 0, 3, 2);
  const f = passos * 4;
  idx.push(f, f + 1, f + 2, f, f + 2, f + 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const facetada = geo.toNonIndexed();
  geo.dispose();
  facetada.computeVertexNormals();
  const olho = new THREE.CylinderGeometry(0.017, 0.016, 0.045, 10).scale(0.95, 1, 1.2).translate(0, y0, 0);
  return juntar([facetada, olho]);
}

/** Tiras de couro na pega e sob a cabeça. */
function geometriaCouro() {
  const voltas = [];
  for (let i = 0; i < 9; i += 1) {
    voltas.push(new THREE.TorusGeometry(0.0135, 0.0032, 4, 10).rotateX(Math.PI / 2 + 0.15).rotateY(i).scale(0.9, 1, 1.15).translate(0, -0.045 + i * 0.011, 0.004));
  }
  for (let i = 0; i < 4; i += 1) {
    voltas.push(new THREE.TorusGeometry(0.0135, 0.0028, 4, 10).rotateX(Math.PI / 2 - 0.2).rotateY(i * 1.3).scale(0.9, 1, 1.15).translate(0, MEDIDAS_MACHADINHA.topo - 0.085 + i * 0.007, 0.005));
  }
  return juntar(voltas);
}

/**
 * @returns {{ grupo: THREE.Group, ponta: THREE.Object3D, disposaveis: { dispose: () => void }[] }}
 */
export function criarMachadinha() {
  const sorteio = criarSorteio(31);
  const grupo = new THREE.Group();
  grupo.name = "machadinha";
  const madeira = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const ferro = new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide });
  const couro = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.85 });
  const disposaveis = [madeira, ferro, couro];
  for (const [nome, geo, mat] of [
    ["machadinha-cabo", geometriaCabo(sorteio), madeira],
    ["machadinha-cabeca", geometriaCabeca(), ferro],
    ["machadinha-couro", geometriaCouro(), couro],
  ]) {
    const m = new THREE.Mesh(geo, mat);
    m.name = nome;
    m.castShadow = true;
    m.receiveShadow = true;
    grupo.add(m);
    disposaveis.push(geo);
  }
  const ponta = new THREE.Object3D();
  ponta.name = "machadinha-fio";
  ponta.position.set(0, MEDIDAS_MACHADINHA.topo - 0.05, MEDIDAS_MACHADINHA.fio);
  grupo.add(ponta);
  return { grupo, ponta, disposaveis };
}

/**
 * Prende a machadinha ao corpo: guardada no quadril ou sacada na mão direita.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.Vector3} quadril ponto do cinto no lado direito, em coordenadas do modelo
 */
export function prenderMachadinha(base, quadril) {
  const arma = criarMachadinha();
  base.disposaveis.push(...arma.disposaveis);
  const { grupo } = arma;
  const mao = base.articulacoes.RightHand;
  let naMao = false;

  function guardar() {
    naMao = false;
    base.modelo.Hips.add(grupo);
    /* Pendurada de cabeça para cima, presa pelo cinto logo abaixo do ferro. */
    grupo.position.copy(quadril).add(new THREE.Vector3(-0.03, -0.2, -0.004));
    /* A lâmina fica deitada rente ao quadril e o cabo se afasta da coxa. */
    grupo.rotation.set(0.08, Math.PI - 0.2, -0.1, "YXZ");
  }

  function sacar() {
    naMao = true;
    mao.add(grupo);
    grupo.position.copy(PEGA_NA_MAO);
    /* O cabo atravessa o punho para +Z da mão e o fio segue os dedos. */
    grupo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, -1, 0),
    ));
  }

  guardar();
  return {
    ...arma,
    sacar,
    guardar,
    get naMao() {
      return naMao;
    },
  };
}
