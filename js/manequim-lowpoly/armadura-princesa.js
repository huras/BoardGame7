import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pontoDaSecao, secaoEm } from "./armadura-comum.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;

/** Volumes do busto liso, em coordenadas do modelo (lado esquerdo; o direito é espelho). */
const BUSTO = { x: 0.052, y: 1.224, z: 0.052, rx: 0.063, cima: 0.078, baixo: 0.06, rz: 0.08 };

/** Bordas do top pelo ângulo em volta do tronco (0 = frente, PI = costas). */
const BORDA_CIMA = [
  [0, 1.232],
  [0.2, 1.246],
  [0.45, 1.255],
  [0.75, 1.247],
  [1.15, 1.222],
  [1.7, 1.205],
  [Math.PI, 1.2],
];
const BORDA_BAIXO = [
  [0, 1.178],
  [0.25, 1.168],
  [0.5, 1.162],
  [0.85, 1.164],
  [1.3, 1.172],
  [Math.PI, 1.174],
];

/** Interpolação suave de uma tabela [ângulo, valor]. */
function curva(tabela, a) {
  const s = Math.abs(a);
  for (let i = 1; i < tabela.length; i += 1) {
    const [a1, v1] = tabela[i];
    if (s > a1) continue;
    const [a0, v0] = tabela[i - 1];
    const t = (s - a0) / (a1 - a0);
    const antes = tabela[Math.max(0, i - 2)][1];
    const depois = tabela[Math.min(tabela.length - 1, i + 1)][1];
    const m0 = i === 1 ? 0 : (v1 - antes) / 2;
    const m1 = i === tabela.length - 1 ? 0 : (depois - v0) / 2;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * m1;
  }
  return tabela[tabela.length - 1][1];
}

const maximoSuave = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1);
  return lerp(b, a, h) + k * h * (1 - h);
};

/** Malha indexada lisa a partir de uma grade de pontos. */
function grade(colunas, linhas, ponto, fechar = false) {
  const pos = [];
  const idx = [];
  const nc = fechar ? colunas : colunas + 1;
  for (let j = 0; j <= linhas; j += 1) {
    for (let i = 0; i < nc; i += 1) {
      const p = ponto(i / colunas, j / linhas);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const a = j * nc + i;
      const b = j * nc + ((i + 1) % nc);
      const c = a + nc;
      const d = b + nc;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function virar(geo) {
  const idx = geo.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  geo.computeVertexNormals();
  return geo;
}

/** Garante que as normais apontem para fora de `centro`. */
function paraFora(geo, centro) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  let soma = 0;
  for (let i = 0; i < pos.count; i += 7) {
    p.fromBufferAttribute(pos, i).sub(centro);
    n.fromBufferAttribute(nor, i);
    soma += p.dot(n);
  }
  return soma < 0 ? virar(geo) : geo;
}

function friso(pontos, raio, fechado = true, segmentos = pontos.length * 2) {
  const caminho = new THREE.CatmullRomCurve3(pontos, fechado, "centripetal");
  const geo = new THREE.TubeGeometry(caminho, segmentos, raio, 10, fechado);
  geo.deleteAttribute("uv");
  return geo;
}

function juntar(geos) {
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  return geo;
}

/** Seção do tórax com passagem arredondada entre os anéis do corpo. */
function secaoLisa(torax, y) {
  const d = 0.012 * smoothstep(y, 1.17, 1.21);
  const a = secaoEm(torax, y + d);
  const b = secaoEm(torax, y);
  const c = secaoEm(torax, y - d);
  const s = { y };
  for (const k of ["rx", "zf", "zb", "cz"]) s[k] = (a[k] + 2 * b[k] + c[k]) / 4;
  return s;
}

/** Superfície do tronco com o busto: distância ao eixo do corpo em cada ângulo e altura. */
function criarSuperficiePeito(torax) {
  const raioTorax = (ang, y) => {
    const p = pontoDaSecao({ ...secaoLisa(torax, y), cz: 0 }, ang);
    return Math.hypot(p.x, p.z);
  };
  const raioBusto = (ang, y, lado) => {
    /* Parte de cima mais longa e rasa, parte de baixo cheia. */
    const h = y - BUSTO.y;
    const dy = h / (h > 0 ? BUSTO.cima : BUSTO.baixo);
    if (Math.abs(dy) >= 1) return 0;
    const k = h > 0 ? (1 - dy ** 2) ** 0.75 : Math.sqrt(1 - dy * dy);
    const rx = BUSTO.rx * (h > 0 ? Math.sqrt(1 - dy * dy) : k);
    const rz = BUSTO.rz * k;
    const cx = BUSTO.x * lado;
    const cz = BUSTO.z - (h > 0 ? 0.012 * dy : 0);
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    const A = (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz);
    const B = -2 * ((cx * dx) / (rx * rx) + (cz * dz) / (rz * rz));
    const C = (cx * cx) / (rx * rx) + (cz * cz) / (rz * rz) - 1;
    const disc = B * B - 4 * A * C;
    if (disc <= 0) return 0;
    return Math.max(0, (-B + Math.sqrt(disc)) / (2 * A));
  };
  const raio = (ang, y) => {
    const base = raioTorax(ang, y);
    const e = raioBusto(ang, y, 1);
    const d = raioBusto(ang, y, -1);
    const busto = maximoSuave(e, d, 0.006);
    return busto <= 0 ? base : maximoSuave(base, busto, 0.014);
  };
  /* O metal une as duas taças no meio, com o vale mais raso que o da pele. */
  const raioMetal = (ang, y) => {
    const base = raioTorax(ang, y);
    const e = raioBusto(ang, y, 1);
    const d = raioBusto(ang, y, -1);
    const busto = maximoSuave(e, d, 0.02);
    return busto <= 0 ? base : maximoSuave(base, busto, 0.018);
  };
  const ponto = (ang, y, folga = 0) => {
    const r = raioMetal(ang, y) + folga;
    return new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r);
  };
  return { ponto, raio, raioTorax };
}

/** Altura da borda de cima do top no ângulo `ang` (0 = frente). */
export const bordaDoTop = (ang) => curva(BORDA_CIMA, Math.atan2(Math.sin(ang), Math.cos(ang)));

/**
 * Pele do tórax com o busto, que aparece no decote acima do top.
 * `semTop`: o busto inteiro, para quando o top é tirado.
 * @returns {(ang: number, y: number) => THREE.Vector3} `ang` 0 é a frente e PI/2 o lado esquerdo.
 */
export function criarPeleDoPeito(torax, semTop = false) {
  const sup = criarSuperficiePeito(torax);
  /* Sem o top, o busto é suavizado na altura para não marcar a passagem entre as metades. */
  const raioLiso = (a, y) => {
    const d = 0.012 * smoothstep(y, 1.17, 1.2) * (1 - smoothstep(y, 1.25, 1.28));
    if (d <= 0) return sup.raio(a, y);
    return (sup.raio(a, y - d) + 2 * sup.raio(a, y) + sup.raio(a, y + d)) / 4;
  };
  return (ang, y) => {
    const a = Math.atan2(Math.sin(ang), Math.cos(ang));
    const cz = secaoLisa(torax, y).cz;
    const sob = semTop ? 0 : smoothstep(curva(BORDA_CIMA, a) - y, 0.004, 0.02);
    const r = semTop ? raioLiso(a, y) : lerp(sup.raio(a, y), sup.raioTorax(a, y), sob);
    return new THREE.Vector3(Math.sin(a) * r, y, cz + Math.cos(a) * r);
  };
}

/** Relevo das taças: uma crista suave atravessando cada lado. */
function relevoTaca(ang, v) {
  const s = Math.abs(ang);
  const naTaca = smoothstep(s, 0.06, 0.3) * (1 - smoothstep(s, 0.75, 1.15));
  const linha = 0.42 + 0.12 * Math.sin(clamp(s / 0.9, 0, 1) * Math.PI);
  const crista = Math.exp(-(((v - linha) / 0.12) ** 2)) * 0.002;
  const bojo = Math.sin(v * Math.PI) * 0.002;
  return naTaca * (crista + bojo);
}

function pontoDoTop(sup, ang, v, extra = 0) {
  const y = lerp(curva(BORDA_BAIXO, ang), curva(BORDA_CIMA, ang), v);
  return sup.ponto(ang, y, 0.0065 + relevoTaca(ang, v) + extra);
}

function geometriaTop(sup) {
  const casca = grade(128, 28, (u, v) => {
    const ang = lerp(-Math.PI, Math.PI, u);
    return pontoDoTop(sup, ang, v);
  }, true);
  paraFora(casca, new THREE.Vector3(0, 1.22, 0));
  /* Espessura nas bordas, para o top não parecer papel. */
  const labio = (v) =>
    paraFora(
      grade(128, 2, (u, w) => {
        const ang = lerp(-Math.PI, Math.PI, u);
        const y = v ? curva(BORDA_CIMA, ang) : curva(BORDA_BAIXO, ang);
        return sup.ponto(ang, y, lerp(0.0065, -0.002, w));
      }, true),
      new THREE.Vector3(0, v ? 1.1 : 1.35, 0),
    );
  return juntar([casca, labio(1), labio(0)]);
}

function geometriaFrisosTop(sup) {
  const volta = (v, raio, extra) => {
    const pontos = [];
    for (let i = 0; i < 96; i += 1) pontos.push(pontoDoTop(sup, lerp(-Math.PI, Math.PI, i / 96), v, extra));
    return friso(pontos, raio);
  };
  return juntar([volta(0.965, 0.0052, 0.0005), volta(0.04, 0.0048, 0.0005)]);
}

/* ---------- ombreira ---------- */

/** Centro da cúpula da ombreira no espaço do braço esquerdo. */
const CENTRO_OMBREIRA = new THREE.Vector3(-0.012, -0.02, 0);
const EIXO_OMBREIRA = new THREE.Vector3(1, 0.75, 0).normalize();
const CIMA_OMBREIRA = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, 1), EIXO_OMBREIRA).normalize();
const FRENTE_OMBREIRA = new THREE.Vector3().crossVectors(EIXO_OMBREIRA, CIMA_OMBREIRA).normalize();

/**
 * Abertura da ombreira em volta do eixo: longa para baixo no braço, curta rumo ao pescoço.
 * `giro` 0 aponta para cima, PI/2 para a frente.
 */
function aberturaOmbreira(giro) {
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  let a = 1.72 - 0.12 * c - 0.22 * Math.max(0, c);
  /* Recorte curvo na frente, onde fica o botão. */
  a -= 0.22 * Math.exp(-(((giro - 0.95) / 0.3) ** 2));
  a += 0.1 * s;
  return a;
}

function pontoOmbreira(giro, t, folga = 0) {
  const alfa = aberturaOmbreira(giro) * t;
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  const dir = EIXO_OMBREIRA.clone()
    .multiplyScalar(Math.cos(alfa))
    .addScaledVector(CIMA_OMBREIRA, c * Math.sin(alfa))
    .addScaledVector(FRENTE_OMBREIRA, s * Math.sin(alfa));
  /* Alonga a cúpula para baixo, acompanhando o braço. */
  const desce = Math.max(0, -c) * t;
  const p = CENTRO_OMBREIRA.clone();
  p.x += dir.x * (0.078 + folga);
  p.y += dir.y * (0.076 + folga) - 0.04 * desce * desce;
  p.z += dir.z * (0.066 + folga);
  p.x += 0.03 * desce;
  /* A borda de baixo fica por fora do braço. */
  const minimo = 0.05 + folga;
  const radial = Math.hypot(p.x, p.z);
  if (p.y < -0.03 && radial < minimo) {
    const k = lerp(1, minimo / Math.max(radial, 1e-4), smoothstep(-p.y, 0.03, 0.07));
    p.x *= k;
    p.z *= k;
  }
  return p;
}

function geometriaOmbreira() {
  const fora = paraFora(grade(72, 20, (u, v) => pontoOmbreira(u * Math.PI * 2, Math.max(v, 0.002)), true), CENTRO_OMBREIRA);
  const dentro = virar(paraFora(grade(72, 12, (u, v) => pontoOmbreira(u * Math.PI * 2, Math.max(v, 0.002), -0.006), true), CENTRO_OMBREIRA));
  return juntar([fora, dentro]);
}

function geometriaFrisosOmbreira() {
  const borda = [];
  for (let i = 0; i < 96; i += 1) borda.push(pontoOmbreira((i / 96) * Math.PI * 2, 1, -0.002));
  const giro = 1.0;
  const t = 0.8;
  const centro = pontoOmbreira(giro, t);
  const normal = centro.clone().sub(CENTRO_OMBREIRA).normalize();
  const botao = new THREE.SphereGeometry(0.011, 20, 14);
  botao.scale(1, 1, 0.55);
  botao.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal));
  botao.translate(centro.x, centro.y, centro.z);
  botao.deleteAttribute("uv");
  const aro = new THREE.TorusGeometry(0.0135, 0.0028, 10, 28);
  aro.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal));
  aro.translate(centro.x, centro.y, centro.z);
  aro.deleteAttribute("uv");
  return juntar([friso(borda, 0.0062), botao, aro]);
}

function malha(pai, geo, material, nome, disposaveis) {
  const m = new THREE.Mesh(geo, material);
  m.name = nome;
  m.castShadow = true;
  m.receiveShadow = true;
  pai.add(m);
  disposaveis.push(geo);
  return m;
}

/**
 * Armadura lisa da princesa: top tomara que caia sobre o busto liso e uma ombreira só,
 * no ombro esquerdo.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {object[]} torax seções do tórax do corpo
 * @param {{ bronze: THREE.Material, ouro: THREE.Material, gema: THREE.Material }} mat
 */
export function criarArmaduraPrincesa(base, torax, mat) {
  const { modelo, articulacoes, disposaveis, materialPele } = base;
  const peito = modelo.Spine2;
  const sup = criarSuperficiePeito(torax);

  for (const seio of base.seios.malhas) seio.visible = false;
  const corpo = peito.children.find((o) => o.isMesh && !o.isSkinnedMesh && o.material === materialPele);
  corpo.visible = false;

  malha(peito, geometriaTop(sup), mat.bronze, "top-bronze", disposaveis);
  malha(peito, geometriaFrisosTop(sup), mat.ouro, "frisos-top", disposaveis);

  const gema = new THREE.SphereGeometry(0.011, 24, 16);
  gema.scale(1.3, 0.75, 0.45);
  const posGema = pontoDoTop(sup, 0, 0.88, 0.005);
  gema.translate(posGema.x, posGema.y, posGema.z);
  malha(peito, gema, mat.gema, "gema-top", disposaveis);

  const ombro = articulacoes.LeftArm;
  malha(ombro, geometriaOmbreira(), mat.bronze, "ombreira", disposaveis);
  malha(ombro, geometriaFrisosOmbreira(), mat.ouro, "frisos-ombreira", disposaveis);
}
