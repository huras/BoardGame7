import * as THREE from "three";
import { criarConstrutor } from "../../../menus/comum/construtor.js";
import { criarRuido, criarSorteio, misturar } from "../../../menus/comum/ruido.js";
import { COMPRIMENTO_PONTE, PONTE, alturaPonte, alturaTerreno, zDaPonte } from "../layout/layout-ponte.js";
import { BALANCO_CABECA, BALANCO_MUNDO, criarBalanco } from "./balanco.js";

const MEIA = PONTE.largura / 2;
const ESPESSURA = 0.06;
const ruido = criarRuido(303);

/** Tábua com bordas chanfradas e superfície irregular. U segue o comprimento. */
function geometriaTabua(semente) {
  const c = criarConstrutor();
  const comp = PONTE.largura + 0.16;
  const larg = PONTE.tabua * 0.86;
  const n = 10;
  const ch = 0.012;
  /* Seção transversal da tábua. */
  const secao = [
    [-larg / 2 + ch, 0, 0, 1], [larg / 2 - ch, 0, 0, 1],
    [larg / 2, -ch, 1, 0], [larg / 2, -ESPESSURA + ch, 1, 0],
    [larg / 2 - ch, -ESPESSURA, 0, -1], [-larg / 2 + ch, -ESPESSURA, 0, -1],
    [-larg / 2, -ESPESSURA + ch, -1, 0], [-larg / 2, -ch, -1, 0],
  ];
  const ponto = (i, k) => {
    const t = i / n;
    const x = (t - 0.5) * comp;
    const [z, y] = secao[k];
    const gasto = ruido(x * 1.7 + semente, k * 0.3) * 0.008;
    const ponta = i === 0 || i === n ? ruido(k + semente * 3, i) * 0.04 : 0;
    return [x + ponta, y + gasto * 0.5 - Math.sin(t * Math.PI) * 0.004, z + gasto];
  };
  for (let k = 0; k < secao.length; k += 1) {
    const k2 = (k + 1) % secao.length;
    const a = secao[k];
    const b = secao[k2];
    const nz = (a[2] + b[2]) / 2;
    const ny = (a[3] + b[3]) / 2;
    const l = Math.hypot(nz, ny) || 1;
    const nrm = [0, ny / l, nz / l];
    const tom = ny < -0.5 ? 0.6 : 1;
    let ant = null;
    for (let i = 0; i <= n; i += 1) {
      const p0 = ponto(i, k);
      const p1 = ponto(i, k2);
      const u = p0[0] * 0.6 + semente;
      const v0 = c.vertice(p0, nrm, [u, k * 0.08 + semente * 0.37], [tom, tom, tom]);
      const v1 = c.vertice(p1, nrm, [u, (k + 1) * 0.08 + semente * 0.37], [tom, tom, tom]);
      if (ant) c.quad(ant[0], ant[1], v1, v0);
      ant = [v0, v1];
    }
  }
  for (const [i, s] of [[0, -1], [n, 1]]) {
    const centro = c.vertice([(i / n - 0.5) * comp, -ESPESSURA / 2, 0], [s, 0, 0], [0.5, 0.5], [0.7, 0.7, 0.7]);
    const ids = secao.map((_, k) => c.vertice(ponto(i, k), [s, 0, 0], [k / 8, 0.2], [0.7, 0.7, 0.7]));
    for (let k = 0; k < ids.length; k += 1) {
      const a = ids[k];
      const b = ids[(k + 1) % ids.length];
      if (s > 0) c.tri(centro, a, b);
      else c.tri(centro, b, a);
    }
  }
  return c.geometria();
}

/** Corda ao longo de pontos, com a espiral da textura na escala certa. */
function corda(c, pontos, raio, lados = 6, tom = 1) {
  c.tubo(pontos, pontos.map(() => raio), lados, { k: [tom, tom, tom], escalaUv: 1 / (raio * 6) });
}

function amostrarPonte(fn, passos = 80) {
  return Array.from({ length: passos + 1 }, (_, i) => fn(i / passos));
}

/** Nó de corda em volta de um ponto. */
function no(c, p, raio, eixo = [0, 1, 0]) {
  const e = new THREE.Vector3(...eixo).normalize();
  const u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(e.x) > 0.9) u.set(0, 1, 0);
  u.cross(e).normalize();
  const w = new THREE.Vector3().crossVectors(e, u);
  const pts = [];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    const a = t * Math.PI * 4;
    pts.push([
      p[0] + (u.x * Math.cos(a) + w.x * Math.sin(a)) * raio + e.x * (t - 0.5) * raio * 1.2,
      p[1] + (u.y * Math.cos(a) + w.y * Math.sin(a)) * raio + e.y * (t - 0.5) * raio * 1.2,
      p[2] + (u.z * Math.cos(a) + w.z * Math.sin(a)) * raio + e.z * (t - 0.5) * raio * 1.2,
    ]);
  }
  corda(c, pts, raio * 0.32, 4, 0.9);
}

/** Poste de madeira irregular. */
function poste(c, x, y0, z, altura, raio, semente) {
  const pts = [];
  const raios = [];
  for (let i = 0; i <= 8; i += 1) {
    const t = i / 8;
    pts.push([x + Math.sin(t * 3 + semente) * 0.02, y0 - 0.6 + t * (altura + 0.6), z + Math.cos(t * 2 + semente) * 0.02]);
    raios.push(raio * (1.15 - t * 0.25) * (i === 8 ? 0.6 : 1));
  }
  c.tubo(pts, raios, 10, {
    k: (t) => { const v = 0.55 + t * 0.4; return [v, v, v]; },
    deformar: (a, t) => 1 + ruido(a * 1.5 + semente, t * 4) * 0.12,
    escalaUv: 0.8,
  });
}

/** Ponte de cordas com tábuas instanciadas, corrimãos, amarrações e postes. */
export function criarPonte({ grupo, fisica, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "ponte-selva:ponte";
  grupo.add(raiz);
  const disposaveis = [];
  const colisores = [];
  const s = criarSorteio(1201);
  const balanco = criarBalanco();
  const { atmosfera, texturas } = recursos;
  const extras = { uniformes: balanco.uniformes, verticeCabeca: BALANCO_CABECA, mundo: BALANCO_MUNDO };
  const matTabua = recursos.pbrUv("tabua-ponte", texturas.madeira, { musgo: 0.25, extras });
  const matCorda = recursos.pbrUv("corda-ponte", texturas.corda, { extras });
  const profTabua = atmosfera.profundidade("tabua-ponte", extras);
  const profCorda = atmosfera.profundidade("corda-ponte", extras);
  disposaveis.push(profTabua, profCorda);

  /* Tábuas. */
  const variantes = [1, 2, 3, 4].map(geometriaTabua);
  disposaveis.push(...variantes);
  const listas = variantes.map(() => []);
  const total = Math.floor(COMPRIMENTO_PONTE / PONTE.tabua);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const esc = new THREE.Vector3();
  for (let i = 0; i < total; i += 1) {
    const z = PONTE.z0 - (i + 0.5) * (COMPRIMENTO_PONTE / total);
    const y = alturaPonte(z);
    const inclinacao = Math.atan2(alturaPonte(z - 0.2) - alturaPonte(z + 0.2), 0.4);
    p.set(PONTE.x + (s() - 0.5) * 0.06, y + (s() - 0.5) * 0.012, z);
    q.setFromEuler(e.set(inclinacao + (s() - 0.5) * 0.03, (s() - 0.5) * 0.05, (s() - 0.5) * 0.02, "YXZ"));
    esc.set(0.97 + s() * 0.05, 0.85 + s() * 0.3, 0.9 + s() * 0.15);
    const tom = 0.7 + s() * 0.4;
    listas[Math.floor(s() * variantes.length)].push({ m: m4.compose(p, q, esc).clone(), cor: new THREE.Color(tom, tom * (0.95 + s() * 0.08), tom * 0.92) });
  }
  listas.forEach((lista, k) => {
    const inst = new THREE.InstancedMesh(variantes[k], matTabua, lista.length);
    lista.forEach(({ m, cor }, i) => {
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, cor);
    });
    inst.name = "tabuas";
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.customDepthMaterial = profTabua;
    inst.computeBoundingSphere();
    raiz.add(inst);
    disposaveis.push(inst);
  });

  /* Cordas. */
  const c = criarConstrutor();
  const xCorda = MEIA + 0.04;
  const xCorrimao = MEIA + 0.12;
  const yCorrimao = (t) => alturaPonte(zDaPonte(t)) + PONTE.corrimao + 0.25 * (1 - Math.sin(t * Math.PI)) ** 3;
  const amarras = Math.round(COMPRIMENTO_PONTE / 1.1);
  for (const lado of [-1, 1]) {
    /* Cabos principais sob as tábuas. */
    for (const dx of [0, -0.9]) {
      corda(c, amostrarPonte((t) => { const z = zDaPonte(t); return [lado * (xCorda + dx), alturaPonte(z) - ESPESSURA - 0.03, z]; }), dx ? 0.03 : 0.045, 7);
    }
    /* Corda por cima das pontas das tábuas. */
    corda(c, amostrarPonte((t) => { const z = zDaPonte(t); return [lado * (MEIA - 0.02), alturaPonte(z) + 0.02, z]; }), 0.022, 5, 0.9);
    /* Corrimão e corda do meio. */
    corda(c, amostrarPonte((t) => [lado * xCorrimao, yCorrimao(t), zDaPonte(t)]), 0.04, 7);
    corda(c, amostrarPonte((t) => {
      const z = zDaPonte(t);
      const vao = (t * amarras) % 1;
      return [lado * (MEIA + 0.08), alturaPonte(z) + 0.5 - Math.sin(vao * Math.PI) * 0.05, z];
    }, amarras * 4), 0.018, 5, 0.9);
    /* Tirantes verticais com nós. */
    for (let i = 1; i < amarras; i += 1) {
      const t = i / amarras;
      const z = zDaPonte(t);
      const y0 = alturaPonte(z) - ESPESSURA - 0.03;
      const y1 = yCorrimao(t);
      const baixo = [lado * xCorda, y0, z];
      const cima = [lado * xCorrimao, y1, z + (s() - 0.5) * 0.04];
      const meio = [lado * (MEIA + 0.08), alturaPonte(z) + 0.5, z];
      corda(c, [baixo, meio, cima], 0.016, 5, 0.85 + s() * 0.2);
      no(c, cima, 0.05, [0, 0, 1]);
      no(c, baixo, 0.055, [0, 0, 1]);
      no(c, meio, 0.028, [0, 1, 0]);
    }
  }
  /* Amarrações cruzadas sob o tabuleiro. */
  for (let i = 0; i < amarras; i += 2) {
    const z = zDaPonte((i + 0.5) / amarras);
    const y = alturaPonte(z) - ESPESSURA - 0.05;
    corda(c, [[-xCorda, y, z], [0, y - 0.03, z], [xCorda, y, z]], 0.015, 4, 0.8);
  }
  const geoCordas = c.geometria();
  disposaveis.push(geoCordas);
  const cordas = new THREE.Mesh(geoCordas, matCorda);
  cordas.name = "cordas";
  cordas.castShadow = true;
  cordas.receiveShadow = true;
  cordas.customDepthMaterial = profCorda;
  raiz.add(cordas);

  /* Postes de ancoragem nas duas margens. */
  const madeira = criarConstrutor();
  const fixas = criarConstrutor();
  for (const [zPonta, sentido] of [[PONTE.z0, 1], [PONTE.z1, -1]]) {
    for (const lado of [-1, 1]) {
      const x = lado * (xCorrimao + 0.05);
      const z = zPonta + sentido * 0.1;
      const y = alturaTerreno(x, z);
      poste(madeira, x, y, z, 1.7, 0.14, x + z);
      colisores.push(fisica.adicionarCaixa({ x, y: y + 0.8, z }, { x: 0.15, y: 0.9, z: 0.15 }));
      for (let k = 0; k < 4; k += 1) no(fixas, [x, y + 1.25 + k * 0.06, z], 0.15, [0, 1, 0]);
      for (let k = 0; k < 3; k += 1) no(fixas, [x, y + 0.05 + k * 0.06, z], 0.16, [0, 1, 0]);
      /* Estaca de ancoragem mais atrás, ligada por um cabo. */
      const xe = x + lado * 0.7;
      const ze = z + sentido * 2.2;
      const ye = alturaTerreno(xe, ze);
      poste(madeira, xe, ye, ze, 0.6, 0.11, xe * 2);
      colisores.push(fisica.adicionarCaixa({ x: xe, y: ye + 0.3, z: ze }, { x: 0.12, y: 0.3, z: 0.12 }));
      const cabo = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return [misturar(x, xe, t), misturar(y + 1.35, ye + 0.4, t) - Math.sin(t * Math.PI) * 0.06, misturar(z, ze, t)];
      });
      corda(fixas, cabo, 0.035, 6);
      no(fixas, [xe, ye + 0.4, ze], 0.12, [0, 1, 0]);
    }
    /* Viga de apoio na cabeceira. */
    const y = alturaPonte(zPonta);
    madeira.tubo([[-MEIA - 0.3, y - 0.12, zPonta], [MEIA + 0.3, y - 0.12, zPonta]], [0.12, 0.12], 8, { k: [0.7, 0.7, 0.7], escalaUv: 0.8 });
  }
  for (const [construtor, mat, nome] of [[madeira, recursos.materiais.madeira, "postes"], [fixas, recursos.materiais.corda, "ancoragens"]]) {
    const geo = construtor.geometria();
    disposaveis.push(geo);
    const o = new THREE.Mesh(geo, mat);
    o.name = nome;
    o.castShadow = true;
    o.receiveShadow = true;
    raiz.add(o);
  }

  /* Colisão: tabuleiro liso e barreiras nos corrimãos. */
  const passos = 48;
  const vertices = [];
  const indices = [];
  for (let i = 0; i <= passos; i += 1) {
    const z = zDaPonte(i / passos);
    const y = alturaPonte(z);
    vertices.push(-MEIA, y, z, MEIA, y, z);
    if (i < passos) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  colisores.push(fisica.adicionarTrimesh(new Float32Array(vertices), new Uint32Array(indices)));
  const trechos = 16;
  const eixoX = new THREE.Vector3(1, 0, 0);
  for (const lado of [-1, 1]) {
    for (let i = 0; i < trechos; i += 1) {
      const za = zDaPonte(i / trechos);
      const zb = zDaPonte((i + 1) / trechos);
      const ya = alturaPonte(za);
      const yb = alturaPonte(zb);
      const ang = Math.atan2(yb - ya, za - zb);
      q.setFromAxisAngle(eixoX, ang);
      colisores.push(fisica.adicionarCaixa(
        { x: lado * (MEIA + 0.12), y: (ya + yb) / 2 + 0.9, z: (za + zb) / 2 },
        { x: 0.1, y: 1.3, z: Math.hypot(za - zb, yb - ya) / 2 + 0.05 },
        { x: q.x, y: q.y, z: q.z, w: q.w },
      ));
    }
  }

  return {
    grupo: raiz,
    balanco,
    atualizar(dt, foco) {
      balanco.atualizar(dt, atmosfera.uniformes.uTempo.value, foco);
    },
    liberar() {
      for (const col of colisores) fisica.removerColisor(col);
      for (const d of disposaveis) d.dispose();
      raiz.removeFromParent();
    },
  };
}
