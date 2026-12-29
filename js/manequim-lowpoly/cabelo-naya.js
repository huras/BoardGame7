/**
 * Tranças nagô da Naya: fileiras trançadas rentes ao couro, da testa até a nuca, com as riscas
 * aparentes entre elas. Na nuca cada fileira vira uma trança curta solta, com contas de madeira
 * empilhadas na ponta.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COR_CABELO } from "./cabelo.js";
import { CENTRO_CRANIO, FISICA_DREAD, alinharAoTronco } from "./cabelo-dreads.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { malhaDeAneis } from "./geometria.js";
import { naCabeca } from "./malha-guerreira.js";

const { lerp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

const FILEIRAS = 11;
const RAIO_NAGO = 0.0092;
const RAIO_SOLTA = 0.0048;
const PONTA = 1.405;
const MADEIRAS = [0x8a5a34, 0xa8744a, 0x6e4428, 0x9a6a40];

function juntar(geos) {
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  return geo;
}

/** Consulta o couro cabeludo de verdade, para as tranças assentarem na cabeça. */
function criarCouro(base) {
  const cabeca = base.modelo.Head;
  const malha = cabeca.children.find((o) => o.isMesh && o.material === base.materialPele);
  if (!malha) return (d, folga) => naCabeca(Math.atan2(d.x, d.z), CENTRO_CRANIO.y + d.y * 0.11, folga);
  const pos = malha.geometry.attributes.position;
  const idx = malha.geometry.index;
  const tris = [];
  const total = idx ? idx.count : pos.count;
  const ler = (i) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i);
  for (let i = 0; i < total; i += 3) tris.push([ler(i), ler(i + 1), ler(i + 2)]);
  const raio = new THREE.Ray();
  const toque = new THREE.Vector3();
  return (direcao, folga) => {
    const d = direcao.clone().normalize();
    raio.set(CENTRO_CRANIO.clone().addScaledVector(d, 0.3), d.clone().negate());
    let melhor = Infinity;
    const ponto = new THREE.Vector3();
    for (const [a, b, c] of tris) {
      if (!raio.intersectTriangle(a, b, c, false, toque)) continue;
      const dist = toque.distanceToSquared(raio.origin);
      if (dist < melhor) {
        melhor = dist;
        ponto.copy(toque);
      }
    }
    if (melhor === Infinity) ponto.copy(CENTRO_CRANIO).addScaledVector(d, 0.1);
    return ponto.addScaledVector(d, folga);
  };
}

/**
 * Trança de três mechas: o contorno alterna gomos de um lado e do outro.
 * `cima(i)` dá a normal da superfície onde a trança assenta.
 */
function geoTranca(pontos, sorteio, raio, { cima = null, achatar = 0.85, gomo = 0.011, ponta = false, inicio = 0.55 } = {}) {
  const ultimo = pontos.length - 1;
  const fase = sorteio() * VOLTA;
  let s = 0;
  let ref = V(0, 0, 1);
  const aneis = pontos.map((p, i) => {
    if (i) s += p.distanceTo(pontos[i - 1]);
    const tg = pontos[Math.min(ultimo, i + 1)].clone().sub(pontos[Math.max(0, i - 1)]).normalize();
    if (cima) ref = cima(p);
    else if (Math.abs(ref.dot(tg)) > 0.95) ref = V(1, 0, 0);
    const u = ref.clone().addScaledVector(tg, -ref.dot(tg)).normalize();
    ref = u;
    const w = new THREE.Vector3().crossVectors(tg, u);
    const t = i / ultimo;
    const onda = (s / gomo) * VOLTA + fase;
    const escala = lerp(inicio, 1, smoothstep(t, 0, 0.14)) * (ponta ? lerp(1, 0.55, smoothstep(t, 0.9, 1)) : lerp(1, 0.7, smoothstep(t, 0.94, 1)));
    const r = raio * escala;
    /* O zigue-zague do centro imita as mechas cruzadas. */
    const centro = p.clone().addScaledVector(w, Math.sin(onda) * r * 0.08);
    const anel = [];
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * VOLTA;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      /* Gomos em espinha de peixe, alternados dos dois lados. */
      const espinha = Math.sin(onda + Math.abs(sn) * 2.2 + (sn > 0 ? 0 : Math.PI));
      const lobo = 1 + 0.12 * espinha * Math.max(0, c + 0.3);
      anel.push(centro.clone().addScaledVector(u, c * r * achatar * lobo).addScaledVector(w, sn * r * lobo));
    }
    return anel;
  });
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.08, fios: { listras: 3 } });
}

/** Direção sobre o crânio de uma fileira: `lado` vai de -1 a 1 e `t` da testa à nuca. */
function direcaoDaFileira(lado, t) {
  const a = Math.abs(lado);
  /* As fileiras laterais começam mais baixas e passam acima das orelhas. */
  const frente = lerp(0.42, 0.3, smoothstep(a, 0.2, 1));
  const tras = lerp(-0.7, -0.55, a);
  const arco = lerp(Math.PI - frente, tras, t);
  const abertura = lado * lerp(1.05, 1.25, smoothstep(t, 0.05, 0.5));
  const fecho = lerp(1, 0.9, smoothstep(t, 0.6, 1));
  const x = Math.sin(abertura * fecho);
  const r = Math.cos(abertura * fecho);
  return V(x, Math.sin(arco) * r, -Math.cos(arco) * r).normalize();
}

/** Trança curta que sai do fim de uma fileira e desce rente à nuca. */
function pontaSolta(caminho, ate) {
  const fim = caminho[caminho.length - 1];
  const antes = caminho[caminho.length - 6];
  const fora = V(fim.x, 0, fim.z - CENTRO_CRANIO.z).normalize();
  const q = fim.clone().addScaledVector(fora, 0.007);
  const meio = V(q.x + fora.x * 0.002, lerp(fim.y, ate, 0.5), q.z + fora.z * 0.002);
  return new THREE.CatmullRomCurve3([antes, fim, V(q.x, fim.y - 0.01, q.z), meio, V(meio.x, ate, meio.z)]).getSpacedPoints(30);
}

/**
 * Penteado nagô com pontas soltas e contas.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {() => number} sorteio
 */
export function criarCabeloNaya(base, sorteio) {
  const { modelo } = base;
  const couro = criarCouro(base);
  const normalCouro = (p) => p.clone().sub(CENTRO_CRANIO).normalize();
  const fixas = [];
  const soltas = [];

  for (let i = 0; i < FILEIRAS; i += 1) {
    const lado = (i / (FILEIRAS - 1)) * 2 - 1;
    const controles = [];
    for (let k = 0; k <= 18; k += 1) {
      const t = k / 18;
      controles.push(couro(direcaoDaFileira(lado, t), lerp(0.001, 0.0035, smoothstep(t, 0, 0.12))));
    }
    const caminho = new THREE.CatmullRomCurve3(controles).getSpacedPoints(90);
    const raio = RAIO_NAGO * lerp(1.05, 0.85, Math.abs(lado));
    fixas.push(geoTranca(caminho, sorteio, raio * 1.08, { cima: normalCouro, achatar: 0.58, gomo: 0.013, inicio: 0.55 }));
    /* Fios puxados para dentro da fileira, deixando só uma risca fina de couro. */
    const base0 = caminho.filter((_, k) => k % 3 === 0).map((p) => p.clone().addScaledVector(normalCouro(p), -0.0018));
    fixas.push(geoTranca(base0, sorteio, raio * 1.25, { cima: normalCouro, achatar: 0.16, gomo: 0.05, inicio: 0.5 }));
    soltas.push(pontaSolta(caminho, PONTA + 0.01 * Math.abs(lado) + (sorteio() - 0.5) * 0.006));
  }

  /* Fileiras curtas nas têmporas, descendo até atrás das orelhas. */
  for (const s of [1, -1]) {
    for (let n = 0; n < 2; n += 1) {
      const controles = [];
      for (let k = 0; k <= 12; k += 1) {
        const t = k / 12;
        const az = s * lerp(1.0 + n * 0.14, 1.95 + n * 0.05, t);
        const el = lerp(0.22 - n * 0.14, -0.48 - n * 0.04, t) + Math.sin(t * Math.PI) * 0.16;
        controles.push(couro(V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), 0.0035));
      }
      const caminho = new THREE.CatmullRomCurve3(controles).getSpacedPoints(50);
      fixas.push(geoTranca(caminho, sorteio, RAIO_NAGO * 0.72, { cima: normalCouro, achatar: 0.6, gomo: 0.011 }));
      soltas.push(pontaSolta(caminho, PONTA + 0.016 + n * 0.006));
    }
  }

  const mechas = [];
  const pontas = [];
  for (let i = 0; i < soltas.length; i += 2) {
    const feixe = soltas.slice(i, i + 2);
    mechas.push({
      pontos: feixe[0],
      geo: juntar(feixe.map((c) => geoTranca(c, sorteio, RAIO_SOLTA, { gomo: 0.009, ponta: true, inicio: 1.1 }))),
      soltaDesde: 3,
      nos: 3,
      fisica: { ...FISICA_DREAD, rigidezRaiz: 0.55, rigidezPonta: 0.22 },
      folgaColisao: 0.006,
    });
    pontas.push(feixe);
  }

  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [{ a: marcador(modelo.Neck, 0, 1.46, -0.02), b: marcador(modelo.Spine2, 0, 1.36, -0.02), raio: 0.05 }];

  const cabelo = criarCabeloFisico({ cabeca: modelo.Head, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "trancas-naya";
  prenderContas(base, cabelo, pontas, sorteio);
  return alinharAoTronco(base, cabelo);
}

/** Contas de madeira empilhadas na ponta de cada trança, presas ao último osso do feixe. */
function prenderContas(base, cabelo, pontas, sorteio) {
  const raiz = base.modelo.Head.getObjectByName("RaizCabelo");
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55 });
  base.disposaveis.push(material);
  const perfil = [[0.0044, -0.0042], [0.0064, -0.0038], [0.0078, -0.002], [0.008, 0], [0.0078, 0.002], [0.0064, 0.0038], [0.0044, 0.0042]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const ossos = [];
  const geos = [];
  const cor = new THREE.Color();
  const q = new THREE.Quaternion();
  raiz.children.forEach((primeiro, i) => {
    let osso = primeiro;
    while (osso.children.length) osso = osso.children[0];
    const indice = ossos.push(osso) - 1;
    pontas[i].forEach((c, n) => {
      const fim = c.length - 1;
      const dir = c[fim].clone().sub(c[fim - 6]).normalize();
      q.setFromUnitVectors(V(0, 1, 0), dir);
      const quantas = 3 + ((i + n) % 2);
      for (let b = 0; b < quantas; b += 1) {
        const p = c[fim].clone().addScaledVector(dir, -0.009 - b * 0.0086);
        const escala = 0.92 + sorteio() * 0.16;
        const geo = new THREE.LatheGeometry(perfil, 10).scale(escala, 1, escala).applyQuaternion(q).translate(p.x, p.y, p.z);
        cor.set(MADEIRAS[(b + n + i) % MADEIRAS.length]);
        const total = geo.attributes.position.count;
        const tons = new Float32Array(total * 3);
        const si = new Uint16Array(total * 4);
        const sw = new Float32Array(total * 4);
        for (let v = 0; v < total; v += 1) {
          cor.toArray(tons, v * 3);
          si[v * 4] = indice;
          sw[v * 4] = 1;
        }
        geo.setAttribute("color", new THREE.BufferAttribute(tons, 3));
        geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
        geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
        geos.push(geo);
      }
    });
  });
  const geo = juntar(geos);
  const malha = new THREE.SkinnedMesh(geo, material);
  malha.name = "contas-naya";
  malha.frustumCulled = false;
  base.modelo.Head.add(malha);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(ossos);
  malha.bind(esqueleto);
  base.disposaveis.push(geo, esqueleto);
  cabelo.malhas.push(malha);
}
