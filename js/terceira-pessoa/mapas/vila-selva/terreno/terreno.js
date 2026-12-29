import * as THREE from "three";
import { criarRuido, criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";
import { geometriaPedra } from "../../ponte-selva/canion/canion.js";
import {
  AFLORAMENTO, AREA, CACHOEIRA, PEDRAS, RIACHO, TRILHAS, alturaTerreno, distanciaDasCabanas, distanciaRiacho,
  distanciaDasTrilhas, foraDaArea, pesoTrilha, soloEm, umidadeEm,
} from "../layout/layout-vila.js";
import { eixoVariavel, malhaDeGrade } from "./grade.js";
import { geometriaAfloramento, geometriaPenhasco } from "./penhascos.js";

const ruido = criarRuido(5011);

/** Chão do vale com as camadas do solo por vértice. */
function geometriaChao() {
  const xs = eixoVariavel(AREA.x[0] - 6, AREA.x[1] + 6, 0.6, [-320, 320]);
  const zs = eixoVariavel(AREA.z[0] - 6, AREA.z[1] + 6, 0.6, [-300, 260]);
  const geo = malhaDeGrade(xs.length, zs.length, (i, j, p) => {
    p[0] = xs[i];
    p[2] = zs[j];
    p[1] = alturaTerreno(p[0], p[2]);
  });
  const pos = geo.attributes.position;
  const solo = new Float32Array(pos.count * 4);
  const s = [0, 0, 0];
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    if (foraDaArea(x, z) < 30) {
      soloEm(x, z, s);
      solo.set([s[0], s[1], s[2], umidadeEm(x, z)], i * 4);
    } else {
      const d = distanciaRiacho(x, z);
      solo.set([0.05, 0.35, 0.6, 1 - suave(RIACHO.largura, RIACHO.largura + 2, d)], i * 4);
    }
  }
  geo.setAttribute("aSolo", new THREE.BufferAttribute(solo, 4));
  return geo;
}

function colisaoChao() {
  const passo = 0.7;
  const x0 = AREA.x[0] - 4;
  const z0 = AREA.z[0] - 4;
  const nx = Math.ceil((AREA.x[1] + 4 - x0) / passo) + 1;
  const nz = Math.ceil((AREA.z[1] + 4 - z0) / passo) + 1;
  const geo = malhaDeGrade(nx, nz, (i, j, p) => {
    p[0] = x0 + i * passo;
    p[2] = z0 + j * passo;
    p[1] = alturaTerreno(p[0], p[2]);
  });
  return { vertices: geo.attributes.position.array, indices: geo.index.array };
}

/** Paredões que fecham o vale. */
function criarPenhascos(malha, mat) {
  const C = CACHOEIRA;
  const fundo = geometriaPenhasco({
    pontos: [[-240, C.z + 30], [-90, C.z + 2], [-10, C.z - 4], [60, C.z - 4], [130, C.z + 4], [260, C.z + 40]],
    base: -8,
    topo: (t, x) => {
      const perto = 1 - suave(10, 30, Math.abs(x - C.x));
      const natural = 40 + ruido(x * 0.02, 1.3) * 14 + ruido.cristas(x * 0.05, 4, 3) * 10;
      return misturar(natural, C.topo + 0.5, perto);
    },
    semente: 2,
    celula: 2.2,
    abertura: (d, x) => misturar(d, -4 + d * 0.2, 1 - suave(11, 22, Math.abs(x - C.x))),
  });
  malha(fundo, mat, "penhasco-cachoeira");

  /* Paredão alto à esquerda. */
  const esquerda = geometriaPenhasco({
    pontos: [[-52, 90], [-48, 30], [-46, -10], [-44, -50], [-52, -100], [-62, -140], [-80, -172]],
    base: -8,
    topo: (t, x, z) => 26 + suave(20, -50, z) * 34 - suave(-60, -140, z) * 12 + ruido(z * 0.04, 8) * 10 + ruido.cristas(z * 0.08, 2, 3) * 8,
    semente: 7,
  });
  malha(esquerda, mat, "penhasco-oeste");

  const direita = geometriaPenhasco({
    pontos: [[130, -168], [100, -130], [74, -80], [62, -40], [66, 0], [70, 50]],
    base: -8,
    topo: (t, x, z) => 20 + suave(30, -80, z) * 18 + ruido(z * 0.05, 3) * 8,
    semente: 11,
    celula: 2,
  });
  malha(direita, mat, "penhasco-leste");

  const frente = geometriaPenhasco({
    pontos: [[80, 60], [20, 54], [-20, 56], [-60, 70]],
    base: -8,
    topo: (t, x) => 22 + ruido(x * 0.05, 13) * 8,
    semente: 13,
    celula: 2.4,
  });
  malha(frente, mat, "penhasco-sul");

  /* Serra distante. */
  const serra = malhaDeGrade(161, 6, (i, j, p) => {
    const a = (i / 160) * Math.PI * 2;
    const t = j / 5;
    const r = 360 + ruido(Math.cos(a) * 2, Math.sin(a) * 2) * 50;
    const pico = 30 + ruido.cristas(Math.cos(a) * 3 + 5, Math.sin(a) * 3, 4) * 70;
    p[0] = Math.cos(a) * (r + (1 - t) * 40);
    p[1] = misturar(pico, -20, t);
    p[2] = Math.sin(a) * (r + (1 - t) * 40);
  }, true);
  serra.setAttribute("color", new THREE.BufferAttribute(new Float32Array(serra.attributes.position.count * 3).fill(0.75), 3));
  malha(serra, mat, "serra").frustumCulled = false;
}

/**
 * Terreno da vila: chão, penhascos, afloramento, pedras e os limites da área.
 */
export function criarTerreno({ grupo, fisica, m }) {
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:terreno";
  grupo.add(raiz);
  const disposaveis = [];
  const colisores = [];
  const marcas = [];
  const malha = (geo, mat, nome, sombra = false) => {
    const o = new THREE.Mesh(geo, mat);
    o.name = nome;
    o.receiveShadow = true;
    o.castShadow = sombra;
    o.matrixAutoUpdate = false;
    raiz.add(o);
    disposaveis.push(geo);
    return o;
  };
  const caixa = (c, h, rot) => {
    colisores.push(fisica.adicionarCaixa(c, h, rot));
    marcas.push({ c, h, giro: rot ? 2 * Math.atan2(rot.y, rot.w) : 0 });
  };

  malha(geometriaChao(), m.chao, "chao");
  const c = colisaoChao();
  colisores.push(fisica.adicionarTrimesh(c.vertices, c.indices));

  const [xa, xb] = AREA.x;
  const [za, zb] = AREA.z;
  const zm = (za + zb) / 2;
  const hz = (zb - za) / 2 + 2;
  caixa({ x: xa - 1, y: 10, z: zm }, { x: 1, y: 25, z: hz });
  caixa({ x: xb + 1, y: 10, z: zm }, { x: 1, y: 25, z: hz });
  caixa({ x: 0, y: 10, z: za - 1 }, { x: xb + 2, y: 25, z: 1 });
  caixa({ x: 0, y: 10, z: zb + 1 }, { x: xb + 2, y: 25, z: 1 });

  criarPenhascos(malha, m.penhasco);

  const A = AFLORAMENTO;
  const afloramento = malha(geometriaAfloramento({ raio: A.raio, altura: A.altura }), m.pedra, "afloramento", true);
  afloramento.position.set(A.x, alturaTerreno(A.x, A.z) - 0.5, A.z);
  afloramento.updateMatrix();
  const anel = [];
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    for (const [y, r] of [[-2, A.raio * 1.15], [A.altura * 0.5, A.raio * 0.9], [A.altura, A.raio * 0.6]]) anel.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  const conv = fisica.adicionarConvexo(new Float32Array(anel), { x: A.x, y: afloramento.position.y, z: A.z });
  if (conv) colisores.push(conv);
  marcas.push({ c: { x: A.x, y: afloramento.position.y + 5, z: A.z }, h: { x: A.raio, y: 5, z: A.raio }, giro: 0 });

  /* Um segundo paredão baixo atrás do primeiro, à esquerda das cabanas. */
  const espigao = malha(geometriaAfloramento({ raio: 6, altura: 30, semente: 21 }), m.penhasco, "espigao", true);
  espigao.position.set(-36, alturaTerreno(-36, -40) - 1, -40);
  espigao.updateMatrix();
  colisores.push(fisica.adicionarConvexo(new Float32Array(anel.map((v, i) => (i % 3 === 1 ? v * 1.5 : v * 1.2))), { x: -36, y: espigao.position.y, z: -40 }));

  /* Pedras grandes da entrada. */
  for (const r of PEDRAS) {
    const geo = geometriaPedra(r.semente, 3);
    const o = malha(geo, m.pedra, "pedra-grande", true);
    const y = alturaTerreno(r.x, r.z);
    o.position.set(r.x, y + r.raio * 0.15, r.z);
    o.rotation.y = r.giro;
    o.scale.set(r.raio * r.escala[0], r.raio * r.escala[1] * 1.3, r.raio * r.escala[2]);
    o.updateMatrix();
    const baixa = geometriaPedra(r.semente, 1);
    baixa.applyMatrix4(new THREE.Matrix4().makeScale(o.scale.x * 0.92, o.scale.y * 0.92, o.scale.z * 0.92));
    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.giro);
    colisores.push(fisica.adicionarConvexo(new Float32Array(baixa.attributes.position.array), { x: r.x, y: o.position.y, z: r.z }, rot));
    marcas.push({ c: { x: r.x, y: o.position.y, z: r.z }, h: { x: o.scale.x * 0.8, y: o.scale.y * 0.6, z: o.scale.z * 0.8 }, giro: r.giro });
    baixa.dispose();
  }

  /* Cascalho e pedrinhas instanciados. */
  const s = criarSorteio(441);
  const formas = [geometriaPedra(2, 1), geometriaPedra(5, 1), geometriaPedra(9, 2)];
  const listas = formas.map(() => []);
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const esc = new THREE.Vector3();
  const por = (k, x, z, t, achata = 0.6) => {
    p.set(x, alturaTerreno(x, z) - t * 0.12, z);
    q.setFromEuler(e.set(s() * 0.5, s() * 6.28, s() * 0.5));
    esc.set(t * (0.8 + s() * 0.6), t * achata, t * (0.8 + s() * 0.6));
    listas[k].push(mat.compose(p, q, esc).clone());
  };
  for (let i = 0; i < 900; i += 1) {
    const t = TRILHAS[s() < 0.7 ? Math.floor(s() * 3) : Math.floor(s() * TRILHAS.length)];
    const seg = Math.floor(s() * (t.length - 1));
    const f = s();
    const x = misturar(t[seg][0], t[seg + 1][0], f) + (s() - 0.5) * 3.2;
    const z = misturar(t[seg][1], t[seg + 1][1], f) + (s() - 0.5) * 3.2;
    if (foraDaArea(x, z) > 0 || distanciaDasCabanas(x, z) < 0.2) continue;
    por(i % 2, x, z, 0.03 + s() ** 3 * 0.09, 0.45);
  }
  for (let i = 0; i < 160; i += 1) {
    const x = misturar(xa, xb, s());
    const z = misturar(za, zb, s());
    if (distanciaDasTrilhas(x, z) < 2.5 || distanciaDasCabanas(x, z) < 1.5 || Math.hypot(x, z - 23) < 6) continue;
    const t = 0.15 + s() ** 2 * 0.45;
    por(2, x, z, t, 0.7);
  }
  for (let i = 0; i < 220; i += 1) {
    const P = RIACHO.pontos;
    const seg = 5 + Math.floor(s() * 6);
    const f = s();
    const x = misturar(P[seg][0], P[seg + 1][0], f) + (s() - 0.5) * 7;
    const z = misturar(P[seg][1], P[seg + 1][1], f) + (s() - 0.5) * 7;
    if (foraDaArea(x, z) > 4 || pesoTrilha(x, z) > 0.6) continue;
    por(i % 3, x, z, 0.08 + s() ** 2 * 0.35, 0.55);
  }
  listas.forEach((lista, i) => {
    const inst = new THREE.InstancedMesh(formas[i], i === 2 ? m.pedra : m.seixo, lista.length);
    lista.forEach((mm, k) => inst.setMatrixAt(k, mm));
    inst.name = "cascalho";
    inst.receiveShadow = true;
    inst.castShadow = i === 2;
    inst.computeBoundingSphere();
    raiz.add(inst);
    disposaveis.push(formas[i], inst);
  });

  return {
    grupo: raiz,
    colisores,
    marcas,
    liberar() {
      for (const col of colisores) if (col) fisica.removerColisor(col);
      for (const d of disposaveis) d.dispose();
      raiz.removeFromParent();
    },
  };
}
