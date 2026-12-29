/**
 * Penteados das caçadoras goblin.
 * Os afros são volumes de cachos presos à cabeça. As tranças usam a mesma geometria dos
 * planetas e balançam com física; contas e braceletes acompanham os ossos das tranças.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COR_CABELO } from "./cabelo.js";
import { FISICA_DREAD, alinharAoTronco, calotaDreads, noCranio } from "./cabelo-dreads.js";
import { criarCabeloFisico, tuboDeCabelo } from "./cabelo-mechas.js";
import { caminhoTranca, geoTranca } from "./cabelo-planetas.js";
import { malhaDeAneis } from "./geometria.js";
import { geometriaPena, juntar, pecaRigida } from "./malha-goblins.js";

const { lerp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

function cacho(raiz, direcao, comprimento, raio, sorteio) {
  const pontos = [];
  const lado = new THREE.Vector3(direcao.z, 0.2, -direcao.x).normalize();
  const outro = new THREE.Vector3().crossVectors(direcao, lado).normalize();
  const fase = sorteio() * VOLTA;
  const voltas = 2.2 + sorteio();
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    const a = fase + t * voltas * VOLTA;
    const r = raio * (0.35 + 0.65 * Math.sin(t * Math.PI));
    pontos.push(raiz.clone()
      .addScaledVector(direcao, t * comprimento)
      .addScaledVector(lado, Math.cos(a) * r)
      .addScaledVector(outro, Math.sin(a) * r));
  }
  return tuboDeCabelo(pontos, (t) => 0.0055 * (1 - t * 0.35), { sorteio, lados: 5, achatar: 0.9, listras: 3 });
}

/** Volume de cachos sobre o crânio. */
function afro(sorteio, { raio, altura, densidade }) {
  const geos = [];
  const centro = V(0, 1.55, -0.02);
  for (let i = 0; i < densidade * 2; i += 1) {
    const az = sorteio() * VOLTA;
    const el = lerp(-0.15, 1.25, sorteio() ** 0.7);
    const dir = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    const raiz = centro.clone().add(V(dir.x * 0.09, dir.y * 0.1, dir.z * 0.09));
    if (raiz.y < 1.48 && Math.abs(raiz.x) < 0.07 && raiz.z > 0.04) continue;
    geos.push(cacho(raiz, dir, altura * (0.7 + sorteio() * 0.55), raio * 1.15, sorteio));
  }
  /* Volume arredondado por baixo dos cachos. */
  const aneis = [];
  const escala = raio > 0.024 ? 1.55 : 1.32;
  for (let j = 0; j <= 10; j += 1) {
    const el = lerp(1.25, -0.35, j / 10);
    const anel = [];
    for (let k = 0; k < 22; k += 1) {
      const az = (k / 22) * VOLTA;
      const onda = 1 + 0.04 * Math.sin(az * 5 + el * 3);
      anel.push(centro.clone().add(V(
        Math.sin(az) * Math.cos(el) * 0.1 * escala * onda,
        Math.sin(el) * 0.12 * escala,
        Math.cos(az) * Math.cos(el) * 0.1 * escala * onda,
      )));
    }
    aneis.push(anel);
  }
  geos.push(malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: 6 } }));
  return juntar(geos);
}

function marcadores(base, recuo) {
  const { modelo, articulacoes } = base;
  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  for (const x of [-0.045, 0.045]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.085 + recuo });
  }
  for (const l of ["Left", "Right"]) colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });
  return colisores;
}

function mechaTranca(pontos, sorteio, raio) {
  return {
    pontos,
    geo: geoTranca(pontos, sorteio, raio),
    soltaDesde: Math.max(1, pontos.findIndex((p, i) => i > 3 && p.y < 1.47)),
    nos: 5,
    fisica: FISICA_DREAD,
    folgaColisao: 0.01,
  };
}

/** Tranças longas ou até o ombro, caindo pelas costas. */
function trancas(base, sorteio, { fim, quantidade, raio, frente = 0 }) {
  const mechas = [];
  const caminhos = [];
  for (let i = 0; i < quantidade; i += 1) {
    const u = quantidade === 1 ? 0.5 : i / (quantidade - 1);
    const az = lerp(1.7, VOLTA - 1.7, u);
    const x = Math.sin(az) * 0.11;
    const ate = fim + (sorteio() - 0.5) * 0.03;
    const pontos = caminhoTranca([
      noCranio(az, 1.15, 0.01),
      noCranio(az, 0.45, 0.016),
      noCranio(az, -0.15, 0.02),
      V(x, 1.28, -0.13),
      V(x * 1.05, lerp(1.28, ate, 0.5), -0.14),
      V(x, ate, -0.13),
    ], sorteio, 28);
    mechas.push(mechaTranca(pontos, sorteio, raio));
    caminhos.push(pontos);
  }
  for (const s of [1, -1]) {
    for (let g = 0; g < frente; g += 1) {
      const az = s * (0.85 + g * 0.12);
      const pontos = caminhoTranca([
        noCranio(az, 1.05, 0.012),
        noCranio(az, 0.35, 0.02),
        V(s * (0.1 + g * 0.008), 1.32, 0.04),
        V(s * (0.11 + g * 0.006), fim + 0.18, 0.05),
      ], sorteio, 22);
      mechas.push(mechaTranca(pontos, sorteio, raio * 0.9));
      caminhos.push(pontos);
    }
  }
  const fixas = [calotaDreads(sorteio)];
  for (let i = 0; i < 16; i += 1) {
    const az = (i / 16) * VOLTA;
    fixas.push(geoTranca(caminhoTranca([
      noCranio(az, 0.9, 0.008),
      noCranio(az, 0.4, 0.012),
      noCranio(az, 0.05, 0.014),
    ], sorteio, 12), sorteio, raio * 1.15, false));
  }
  return { mechas, caminhos, fixas };
}

function prenderAdornos(base, cabelo, caminhos, { contas = null, braceletes = 0 } = {}) {
  if (!contas && !braceletes) return;
  const raiz = base.modelo.Head.getObjectByName("RaizCabelo");
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.35, metalness: contas ? 0.15 : 0.45 });
  base.disposaveis.push(material);
  const ossos = [];
  const geos = [];
  const cor = new THREE.Color();
  raiz.children.forEach((primeiro, i) => {
    let osso = primeiro;
    while (osso.children.length) osso = osso.children[0];
    const indice = ossos.push(osso) - 1;
    const c = caminhos[i];
    if (!c) return;
    const fim = c.length - 1;
    const dir = c[fim].clone().sub(c[fim - 2]).normalize();
    const por = (geo, tom) => {
      cor.set(tom);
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
    };
    if (contas) {
      for (let b = 0; b < 3; b += 1) {
        const p = c[fim].clone().addScaledVector(dir, -0.008 - b * 0.016);
        por(new THREE.SphereGeometry(0.01, 8, 6).translate(p.x, p.y, p.z), contas[b % contas.length]);
      }
    }
    for (let b = 0; b < braceletes; b += 1) {
      const alvo = 1.4 - b * 0.16;
      let indice = 2;
      for (let k = 2; k < fim; k += 1) if (Math.abs(c[k].y - alvo) < Math.abs(c[indice].y - alvo)) indice = k;
      const p = c[indice];
      const anel = new THREE.TorusGeometry(0.016, 0.004, 6, 12);
      const eixo = c[Math.min(fim, indice + 1)].clone().sub(c[Math.max(0, indice - 1)]).normalize();
      anel.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), eixo));
      anel.translate(p.x, p.y, p.z);
      por(anel, 0xe0c36a);
    }
  });
  if (!geos.length) return;
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  const malha = new THREE.SkinnedMesh(geo, material);
  malha.name = "adornos-trancas";
  malha.frustumCulled = false;
  base.modelo.Head.add(malha);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(ossos);
  malha.bind(esqueleto);
  base.disposaveis.push(geo, esqueleto);
  cabelo.malhas.push(malha);
}

function faixaConchas(base) {
  const couro = new THREE.MeshStandardMaterial({ color: 0xa87848, roughness: 0.78 });
  const concha = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.45 });
  base.disposaveis.push(couro, concha);
  const geos = [];
  const aneis = [];
  for (let j = 0; j <= 4; j += 1) {
    const y = 1.575 + j * 0.006;
    const anel = [];
    for (let k = 0; k <= 28; k += 1) {
      const az = (k / 28) * VOLTA;
      anel.push(noCranio(az, 0.55 + j * 0.07, 0.028));
      void y;
    }
    aneis.push(anel);
  }
  geos.push(malhaDeAneis(aneis, { cor: new THREE.Color(0xa87848), sorteio: () => 0.5, variacao: 0, tampas: false }));
  pecaRigida(base, base.modelo.Head, geos[0], couro, "faixa-conchas");
  const conchas = [];
  for (let i = 0; i < 7; i += 1) {
    const az = lerp(-0.9, 0.9, i / 6);
    const p = noCranio(az, 0.62, 0.04);
    conchas.push(new THREE.SphereGeometry(0.014, 8, 6).scale(1.45, 0.55, 0.9).translate(p.x, p.y, p.z));
  }
  pecaRigida(base, base.modelo.Head, juntar(conchas), concha, "conchas-faixa");
}

function cocarPenas(base) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, vertexColors: true, side: THREE.DoubleSide });
  base.disposaveis.push(mat);
  const geos = [];
  const n = 15;
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    const az = lerp(-1.35, 1.35, u);
    const raiz = noCranio(az * 0.28, 1.2, 0.012);
    const dir = V(Math.sin(az) * 0.72, 1, -0.08 - Math.abs(az) * 0.05).normalize();
    const comp = lerp(0.28, 0.46, 1 - Math.abs(u - 0.5) * 1.15);
    geos.push(geometriaPena(raiz, dir, comp, 0.046, 0x241c16, 0x5a4838, V(0, 0, 1)));
  }
  pecaRigida(base, base.modelo.Head, juntar(geos), mat, "cocar-penas");
}

/**
 * Monta o cabelo e os adornos de cabeça de uma caçadora.
 * @param {"rikka"|"sarni"|"vexa"|"korba"} id
 */
export function criarCabeloCacadora(base, sorteio, id) {
  const cabeca = base.modelo.Head;
  const nomes = [];
  let cabelo = null;

  if (id === "rikka" || id === "vexa") {
    const grande = id === "vexa";
    const geo = afro(sorteio, grande ? { raio: 0.03, altura: 0.085, densidade: 280 } : { raio: 0.024, altura: 0.058, densidade: 220 });
    const malha = new THREE.Mesh(geo, base.materialCabelo);
    malha.name = "cabelo-cacadora";
    malha.castShadow = true;
    cabeca.add(malha);
    base.disposaveis.push(geo);
    nomes.push("cabelo-cacadora");
  }

  if (id === "sarni" || id === "korba" || id === "vexa") {
    const estilo = id === "sarni"
      ? { fim: 0.95, quantidade: 14, raio: 0.007, frente: 0 }
      : id === "korba"
        ? { fim: 1.22, quantidade: 10, raio: 0.0064, frente: 1 }
        : { fim: 1.28, quantidade: 0, raio: 0.0055, frente: 3 };
    estilo.raio *= 1.7;
    const feito = trancas(base, sorteio, estilo);
    if (id === "vexa") {
      feito.mechas = feito.mechas.filter((m) => m.pontos.some((p) => p.z > 0));
      feito.caminhos = feito.caminhos.filter((c) => c.some((p) => p.z > 0));
      feito.fixas = [afro(sorteio, { raio: 0.026, altura: 0.06, densidade: 40 })];
    }
    if (!feito.mechas.length) {
      /* Vexa sem tranças de costas: as da frente ainda entram. */
    }
    cabelo = criarCabeloFisico({
      cabeca,
      material: base.materialCabelo,
      sorteio,
      colisores: marcadores(base, 0.01),
      partesFixas: feito.fixas.length ? feito.fixas : [afro(sorteio, { raio: 0.02, altura: 0.04, densidade: 20 })],
      mechas: feito.mechas,
    });
    base.disposaveis.push(...cabelo.disposaveis);
    for (const m of cabelo.malhas) m.name = "cabelo-cacadora";
    prenderAdornos(base, cabelo, feito.caminhos, id === "sarni"
      ? { braceletes: 2 }
      : { contas: [0xc45a28, 0xe0b040, 0x3a6a48] });
    cabelo = alinharAoTronco(base, cabelo);
  }

  if (id === "rikka") faixaConchas(base);
  if (id === "korba") cocarPenas(base);

  return { cabelo, nomes };
}
