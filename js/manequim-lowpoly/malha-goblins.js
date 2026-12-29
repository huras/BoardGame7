import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { COR_CABELO } from "./cabelo.js";
import { criarCabeloFisico, raioPorTrechos, tuboDeCabelo } from "./cabelo-mechas.js";
import { CENTRO_CRANIO, FISICA_DREAD, alinharAoTronco, calotaDreads, caminhoDread, geoDread, noCranio } from "./cabelo-dreads.js";
import { SEIO_CHEFE, moldarCorpoChefe } from "./corpo-chefe.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { anelY, criarSorteio, malhaDeAneis, suavizarGeometria } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { PERFIL_CABECA } from "./rosto.js";
import { criarTrajeContas } from "./traje-contas.js";
import { criarTrajeOssos } from "./traje-ossos.js";

const { lerp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

export const CORES = {
  pele: 0x8f9a5a,
  osso: 0xe0c09c,
  corda: 0xb08e72,
  forro: 0x9a7a5e,
  cabelo: 0x2c1f18,
  pena: 0x8a6c52,
  penaAzul: 0x2a6a86,
  penaLaranja: 0xb05a28,
  conta: 0xc09a60,
};

/** Multiplicadores da pele para os detalhes do corpo ficarem verde-escuros. */
export const PIGMENTOS = {
  areola: [0.45, 0.6, 0.36],
  mamilo: [0.32, 0.45, 0.25],
  umbigo: [0.45, 0.55, 0.35],
  vulva: [0.5, 0.62, 0.4],
  mucosa: [0.36, 0.46, 0.28],
};

export const CORES_ROSTO = {
  esclera: "#ece6d2",
  irisEscura: "#1e120a",
  irisMedia: "#4e3018",
  irisClara: "#7a5228",
  contornoIris: "#140c06",
  cilios: "#1a140c",
  sobrancelha: "#2a2a14",
  labio: "#5e6a30",
  contornoBoca: "#3a421c",
};

export function criarMateriais() {
  const mat = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, ...extra });
  return {
    osso: mat(CORES.osso, { roughness: 0.5, vertexColors: true }),
    corda: mat(CORES.corda, { roughness: 0.9, vertexColors: true }),
    forro: mat(CORES.forro, { roughness: 0.85 }),
    ossoRigido: mat(CORES.osso, { roughness: 0.5 }),
    penas: mat(0xffffff, { roughness: 0.7, vertexColors: true }),
    conta: mat(CORES.conta, { roughness: 0.4, metalness: 0.3 }),
  };
}

export function pecaRigida(base, pai, geo, material, nome) {
  const m = new THREE.Mesh(geo, material);
  m.name = nome;
  m.castShadow = true;
  m.receiveShadow = true;
  pai.add(m);
  base.disposaveis.push(geo);
  return m;
}

export function juntar(geos) {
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

export function lisa(facetada) {
  const geo = suavizarGeometria(facetada, Math.PI);
  facetada.dispose();
  return geo;
}

/* ---------- cabeça e orelhas ---------- */

const PERFIL_CRANIO = [
  { y: 1.642, rx: 0.004, zf: -0.016, zb: -0.024 },
  { y: 1.638, rx: 0.03, zf: 0.012, zb: -0.052 },
  { y: 1.626, rx: 0.052, zf: 0.036, zb: -0.074 },
  { y: 1.6, rx: 0.073, zf: 0.062, zb: -0.094 },
  { y: 1.56, rx: 0.087, zf: 0.083, zb: -0.108 },
  ...PERFIL_CABECA.slice(3),
];

/** Anéis do crânio arredondado e denso, que aparece na cabeça careca. */
function aneisDoCranio() {
  const curva = new THREE.CatmullRomCurve3(PERFIL_CRANIO.map((s) => V(s.rx, s.zf, s.zb)));
  const alturas = new THREE.CatmullRomCurve3(PERFIL_CRANIO.map((s) => V(0, s.y, 0)));
  const passos = 48;
  const aneis = [];
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const { x: rx, y: zf, z: zb } = curva.getPoint(t);
    const y = alturas.getPoint(t).y;
    const cz = Math.min(0.02, (zf + zb) / 2 + 0.03);
    const centro = Math.max(cz, (zf + zb) / 2);
    aneis.push(anelY({ y, rx, zf: zf - centro, zb: centro - zb, cz: centro }, 48, 2.3));
  }
  return aneis;
}

/** Anel do crânio numa altura qualquer. */
function anelEm(aneis, y) {
  const i = aneis.findIndex((a) => a[0].y <= y);
  if (i <= 0) return aneis[i < 0 ? aneis.length - 1 : 0];
  const a = aneis[i - 1];
  const b = aneis[i];
  const t = (a[0].y - y) / Math.max(1e-6, a[0].y - b[0].y);
  return a.map((p, k) => p.clone().lerp(b[k], t));
}

/** Assenta os decalques do rosto no crânio novo. */
function reassentarRosto(base, aneis) {
  base.rosto.grupo.traverse((m) => {
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const anel = anelEm(aneis, pos.getY(i));
      let z = -Infinity;
      for (let k = 0; k < anel.length; k += 1) {
        const a = anel[k];
        const b = anel[(k + 1) % anel.length];
        if ((a.x - x) * (b.x - x) > 0 || a.x === b.x) continue;
        z = Math.max(z, lerp(a.z, b.z, (x - a.x) / (b.x - a.x)));
      }
      if (Number.isFinite(z)) pos.setZ(i, z + 0.0016);
    }
    pos.needsUpdate = true;
    m.geometry.computeVertexNormals();
  });
}

const RAIZ_ORELHA = V(0.078, 1.49, -0.022);
const PONTA_ORELHA = V(0.172, 1.548, -0.07);
export const LOBO_ORELHA = V(0.086, 1.466, -0.02);

/** Orelha comprida e pontuda de goblin, saindo para o lado e para cima. */
function geometriaOrelha(lado, cor, sorteio) {
  const aneis = [];
  const passos = 14;
  const lados = 16;
  const eixo = PONTA_ORELHA.clone().sub(RAIZ_ORELHA).normalize();
  const frente = V(0.6, 0, 1);
  frente.addScaledVector(eixo, -frente.dot(eixo)).normalize();
  const cima = new THREE.Vector3().crossVectors(frente, eixo).normalize();
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const c = RAIZ_ORELHA.clone().lerp(PONTA_ORELHA, t).add(V(-0.012 * (1 - t), 0.006 * Math.sin(t * Math.PI), 0));
    const altura = 0.031 * (1 - t) ** 0.85 + 0.0008;
    const espessura = 0.009 * (1 - t * 0.85) + 0.0008;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const a = (k / lados) * VOLTA;
      const h = Math.cos(a);
      const f = Math.sin(a);
      /* Concha funda na frente. */
      const concha = f > 0 ? espessura * 0.9 * f * (1 - Math.abs(h)) * (1 - t) : 0;
      const p = c.clone().addScaledVector(cima, h * altura).addScaledVector(frente, f * espessura - concha);
      p.x *= lado;
      anel.push(p);
    }
    aneis.push(anel);
  }
  const geo = lisa(malhaDeAneis(aneis, { cor, sorteio, variacao: 0.01 }));
  const { position, color, normal } = geo.attributes;
  const fora = V(frente.x * lado, frente.y, frente.z);
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    n.fromBufferAttribute(normal, i);
    const d = Math.abs(position.getX(i)) - RAIZ_ORELHA.x;
    const sombra = 1 - 0.22 * smoothstep(n.dot(fora), 0.3, 0.9) * (1 - smoothstep(d, 0.02, 0.07));
    color.setXYZ(i, color.getX(i) * sombra, color.getY(i) * sombra, color.getZ(i) * sombra);
  }
  return geo;
}

export function trocarCabeca(base, sorteio) {
  const cabeca = base.modelo.Head;
  const peles = cabeca.children.filter((o) => o.isMesh && o.material === base.materialPele);
  const [original, , ...orelhas] = peles;
  const cor = new THREE.Color().fromBufferAttribute(original.geometry.attributes.color, 0);
  original.visible = false;
  for (const o of orelhas) o.visible = false;
  const aneis = aneisDoCranio();
  pecaRigida(base, cabeca, lisa(malhaDeAneis(aneis, { cor, sorteio, variacao: 0.01 })), base.materialPele, "cabeca-goblin");
  reassentarRosto(base, aneis);
  for (const lado of [1, -1]) pecaRigida(base, cabeca, geometriaOrelha(lado, cor, sorteio), base.materialPele, "orelha-goblin");
  return aneis;
}

/* ---------- penas ---------- */

/** Pena pendurada a partir de `raiz`, com a ponta em outra cor. */
export function geometriaPena(raiz, direcao, comprimento, largura, corBase, corPonta, fora = V(0, 0, 1)) {
  const d = direcao.clone().normalize();
  const normal = fora.clone().addScaledVector(d, -fora.dot(d)).normalize();
  const lado = new THREE.Vector3().crossVectors(d, normal).normalize();
  const pos = [];
  const cor = [];
  const idx = [];
  const passos = 10;
  const a = new THREE.Color(corBase);
  const b = new THREE.Color(corPonta);
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const w = largura * Math.sin(Math.min(1, t) * Math.PI) ** 0.6 * smoothstep(t, 0.02, 0.2) + 0.0008;
    const c = raiz.clone().addScaledVector(d, t * comprimento).addScaledVector(normal, 0.006 * t * t);
    const tom = a.clone().lerp(b, smoothstep(t, 0.45, 0.7));
    for (const s of [-1, 0, 1]) {
      const p = c.clone().addScaledVector(lado, s * w).addScaledVector(normal, s === 0 ? 0.002 : 0);
      pos.push(p.x, p.y, p.z);
      const k = s === 0 ? 1.15 : 0.9;
      cor.push(tom.r * k, tom.g * k, tom.b * k);
    }
  }
  for (let i = 0; i < passos; i += 1) {
    const o = i * 3;
    idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------- tatuagens da Brekka ---------- */

const TATUAGEM = { y0: 1.4, y1: 1.64, largura: 2048, altura: 768 };

function desenharTatuagens() {
  const { largura, altura } = TATUAGEM;
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, largura, altura);
  ctx.strokeStyle = "rgba(34, 38, 20, 0.9)";
  ctx.lineWidth = 7;
  ctx.lineJoin = "miter";
  ctx.lineCap = "round";
  /* u = 0.5 é a frente; cada lado do rosto fica em ±0.25. */
  const px = (az, y) => [(0.5 + az / VOLTA) * largura, (1 - (y - TATUAGEM.y0) / (TATUAGEM.y1 - TATUAGEM.y0)) * altura];
  const linha = (pts, fechar = false) => {
    ctx.beginPath();
    pts.forEach(([az, y], i) => {
      const [x, yy] = px(az, y);
      if (i) ctx.lineTo(x, yy);
      else ctx.moveTo(x, yy);
    });
    if (fechar) ctx.closePath();
    ctx.stroke();
  };
  for (const s of [1, -1]) {
    const L = (pts, f) => linha(pts.map(([az, y]) => [az * s, y]), f);
    /* Faixa de triângulos da têmpora até a nuca. */
    const faixa = (a) => 1.6 - 0.045 * smoothstep(a, 1.5, 2.9);
    const arco = (dy, a0 = 0.85, a1 = 2.9) => L(Array.from({ length: 12 }, (_, i) => {
      const a = lerp(a0, a1, i / 11);
      return [a, faixa(a) + dy];
    }));
    arco(0.012);
    arco(0.004);
    arco(-0.04);
    arco(-0.048, 0.9, 2.85);
    for (let i = 0; i < 7; i += 1) {
      const a = 0.88 + i * 0.28;
      const b = a + 0.28;
      const m = (a + b) / 2;
      L([[a, faixa(a)], [m, faixa(m) - 0.036], [b, faixa(b)]]);
      L([[a + 0.07, faixa(a) - 0.004], [m, faixa(m) - 0.022], [b - 0.07, faixa(b) - 0.004]], true);
    }
    /* Triângulo na bochecha, ligado à têmpora. */
    L([[0.66, 1.468], [1.02, 1.5], [1.12, 1.545]]);
    L([[0.66, 1.468], [1.1, 1.505], [1.08, 1.43]], true);
    L([[0.76, 1.467], [1.04, 1.49], [1.03, 1.445]], true);
    L([[0.86, 1.466], [0.99, 1.478], [0.98, 1.458]], true);
    /* Nuca. */
    L([[2.25, 1.52], [2.85, 1.5], [2.55, 1.45]], true);
    L([[2.4, 1.508], [2.72, 1.497], [2.56, 1.47]], true);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Casca colada na cabeça com as tatuagens tribais. */
function criarTatuagens(base, aneis) {
  const colunas = 96;
  const linhas = 48;
  const pos = [];
  const uv = [];
  const idx = [];
  const cz = -0.012;
  for (let j = 0; j <= linhas; j += 1) {
    const y = lerp(TATUAGEM.y0, TATUAGEM.y1, j / linhas);
    const anel = anelEm(aneis, Math.min(y, 1.636));
    for (let i = 0; i <= colunas; i += 1) {
      const u = i / colunas;
      const az = (u - 0.5) * VOLTA;
      const dx = Math.sin(az);
      const dz = Math.cos(az);
      let r = 0.005;
      for (let k = 0; k < anel.length; k += 1) {
        const a = anel[k];
        const b = anel[(k + 1) % anel.length];
        const ex = b.x - a.x;
        const ez = b.z - a.z;
        const den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-12) continue;
        const ax = a.x;
        const az0 = a.z - cz;
        const t = (ax * ez - az0 * ex) / den;
        const s = (ax * dz - az0 * dx) / den;
        if (t > 0 && s >= 0 && s <= 1) {
          r = t;
          break;
        }
      }
      r += 0.0012;
      pos.push(dx * r, anel[0].y, cz + dz * r);
      uv.push(u, j / linhas);
    }
  }
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const a = j * (colunas + 1) + i;
      const c = a + colunas + 1;
      idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = desenharTatuagens();
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, depthWrite: false, roughness: 0.7,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  base.disposaveis.push(tex, mat);
  const m = pecaRigida(base, base.modelo.Head, geo, mat, "tatuagens");
  m.castShadow = false;
  m.userData.semSombra = true;
  m.renderOrder = 1;
}

function brincosDeOsso(base, mat) {
  const geos = [];
  for (const s of [1, -1]) {
    const c = V(LOBO_ORELHA.x * s, LOBO_ORELHA.y - 0.004, LOBO_ORELHA.z);
    geos.push(new THREE.TorusGeometry(0.004, 0.0012, 6, 12).rotateY(Math.PI / 2).translate(c.x, c.y, c.z));
    geos.push(new THREE.CylinderGeometry(0.0055, 0.007, 0.04, 10).translate(c.x, c.y - 0.026, c.z));
    for (let i = 0; i < 4; i += 1) {
      geos.push(new THREE.TorusGeometry(0.0062 + i * 0.0003, 0.0016, 6, 12).rotateX(Math.PI / 2).translate(c.x, c.y - 0.012 - i * 0.01, c.z));
    }
    geos.push(new THREE.SphereGeometry(0.0075, 10, 8).scale(1, 0.7, 1).translate(c.x, c.y - 0.048, c.z));
  }
  pecaRigida(base, base.modelo.Head, juntar(geos), mat.ossoRigido, "brincos");
}

/* ---------- dreads da Brika ---------- */

function criarDreads(base, sorteio, mat) {
  const { modelo, articulacoes } = base;
  const cabeca = modelo.Head;
  const mechas = [];
  const adicionar = (pontos, escala = 1) =>
    mechas.push({
      pontos,
      geo: geoDread(pontos, sorteio, escala),
      soltaDesde: Math.max(1, pontos.findIndex((p, i) => i > 4 && p.y < 1.48)),
      nos: 5,
      fisica: FISICA_DREAD,
      folgaColisao: 0.012,
    });

  /* Dreads que saem da testa, passam por cima da cabeça e caem nas costas. */
  const cima = 13;
  for (let i = 0; i < cima; i += 1) {
    const u = i / (cima - 1);
    const frente = lerp(-1.15, 1.15, u);
    const s = frente < 0 ? -1 : 1;
    const tras = s * lerp(Math.PI, 1.95, Math.abs(u - 0.5) * 2);
    const f = 0.022;
    const meio = 1 - Math.abs(u - 0.5) * 2;
    const x = Math.sin(tras) * 0.13;
    const fim = lerp(1.13, 1.02, meio) + (sorteio() - 0.5) * 0.05;
    adicionar(caminhoDread([
      noCranio(frente, 0.66 - Math.abs(frente) * 0.3, 0.004),
      noCranio(frente * 1.05, 1.05 - Math.abs(frente) * 0.25, f),
      noCranio(s * lerp(Math.abs(frente), Math.abs(tras), 0.5), 1.35 - Math.abs(frente) * 0.45, f),
      noCranio(tras, 0.6, f),
      noCranio(tras, -0.15, f + 0.004),
    ], [
      [x * 1.05, 1.38, -0.128],
      [x * 1.1, 1.24, -0.132],
      [x * 1.02, fim, -0.12],
    ], sorteio), 0.95 + sorteio() * 0.15);
  }
  /* Camada de baixo, da nuca e das laterais. */
  const baixo = 18;
  for (let i = 0; i < baixo; i += 1) {
    const u = i / (baixo - 1);
    const az = lerp(1.6, VOLTA - 1.6, u);
    const x = Math.sin(az) * 0.125;
    const meio = 1 - Math.abs(u - 0.5) * 2;
    const fim = lerp(1.15, 1.04, meio) + (sorteio() - 0.5) * 0.05;
    adicionar(caminhoDread([
      noCranio(az, 0.9, 0.01),
      noCranio(az, 0.35, 0.012),
      noCranio(az, -0.25, 0.014),
    ], [
      [x * 1.05, 1.38, -0.108],
      [x * 1.12, 1.24, -0.112],
      [x * 1.05, fim, -0.104],
    ], sorteio), 0.95 + sorteio() * 0.15);
  }
  /* Dreads à frente dos ombros, emoldurando o rosto. */
  for (const s of [1, -1]) {
    [1.0, 1.12, 1.24, 1.36].forEach((az, i) => {
      const x = 0.105 + i * 0.012;
      const z = 0.06 - i * 0.014;
      const fim = 1.16 + i * 0.015 + sorteio() * 0.03;
      const f = 0.012 + (i % 2) * 0.008;
      adicionar(caminhoDread([
        noCranio(s * (az - 0.3), 1.1, f),
        noCranio(s * (az - 0.1), 0.5, f + 0.004),
        noCranio(s * az, -0.15, f + 0.008),
      ], [
        [s * (x - 0.005), 1.4, z - 0.015],
        [s * (x + 0.018), 1.3, z + 0.02],
        [s * (x + 0.015), fim, z + 0.035],
      ], sorteio));
    });
    /* Dreads atrás da orelha. */
    [1.85, 2.0].forEach((az, i) => {
      adicionar(caminhoDread([
        noCranio(s * (az - 0.4), 1.0, 0.016),
        noCranio(s * az, 0.4, 0.02),
        noCranio(s * az, -0.2, 0.022),
      ], [
        [s * (0.11 + i * 0.01), 1.38, -0.08 - i * 0.015],
        [s * (0.13 + i * 0.01), 1.26, -0.09 - i * 0.015],
        [s * (0.125 + i * 0.01), 1.15, -0.09 - i * 0.015],
      ], sorteio));
    });
  }

  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  for (const x of [-0.045, 0.045]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.085 });
  }
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });
  }
  /* Dreads presos no alto da cabeça, cobrindo o couro. */
  const fixas = [calotaDreads(sorteio)];
  for (const dx of [-0.03, -0.01, 0.01, 0.03]) {
    const pontos = [];
    for (let i = 0; i <= 14; i += 1) {
      const a = lerp(0.75, Math.PI - 0.2, i / 14);
      const f = 1 - Math.abs(dx) * 4;
      pontos.push(V(dx, CENTRO_CRANIO.y + Math.sin(a) * 0.138 * f, CENTRO_CRANIO.z + Math.cos(a) * 0.118 * f));
    }
    fixas.push(geoDread(pontos, sorteio));
  }
  const cabelo = criarCabeloFisico({ cabeca, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "dreads-brika";

  /* Penas e contas presas nos dreads. */
  const penas = [];
  const contas = [];
  const enfeites = [
    [1.2, 0.15, CORES.penaLaranja],
    [2.0, 0.05, CORES.penaAzul],
    [2.6, 0.2, CORES.penaAzul],
    [3.1, -0.1, CORES.penaLaranja],
    [-1.2, 0.15, CORES.penaAzul],
    [-2.0, 0.05, CORES.penaLaranja],
    [-2.6, 0.15, CORES.penaAzul],
  ];
  for (const [az, elev, ponta] of enfeites) {
    const r = noCranio(az, elev, 0.034);
    const fora = V(Math.sin(az), 0, Math.cos(az));
    const dir = fora.clone().multiplyScalar(0.12).add(V(0, -1, 0));
    penas.push(geometriaPena(r, dir, 0.12, 0.015, CORES.pena, ponta, fora));
    contas.push(new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 8).translate(r.x, r.y, r.z));
  }
  for (const [az, elev] of [[0.6, 0.8], [-0.6, 0.8], [1.6, 0.6], [-1.6, 0.6], [2.3, -0.3], [-2.3, -0.3], [2.8, 0.7]]) {
    const r = noCranio(az, elev, 0.032);
    contas.push(new THREE.SphereGeometry(0.0065, 8, 6).translate(r.x, r.y, r.z));
  }
  pecaRigida(base, cabeca, juntar(penas), mat.penas, "penas");
  pecaRigida(base, cabeca, juntar(contas), mat.conta, "contas");
  return alinharAoTronco(base, cabelo);
}

function brincosDePena(base, mat) {
  const penas = [];
  const contas = [];
  for (const s of [1, -1]) {
    const c = V(LOBO_ORELHA.x * s, LOBO_ORELHA.y - 0.01, LOBO_ORELHA.z + 0.012);
    penas.push(geometriaPena(c, V(s * 0.1, -1, 0.15), 0.1, 0.012, CORES.pena, CORES.penaAzul, V(s * 0.5, 0, 1)));
    contas.push(new THREE.SphereGeometry(0.005, 8, 6).translate(c.x, c.y + 0.004, c.z));
  }
  pecaRigida(base, base.modelo.Head, juntar(penas), mat.penas, "brincos");
  pecaRigida(base, base.modelo.Head, juntar(contas), mat.conta, "contas-brincos");
}

/* ---------- cabelo cacheado da chefe ---------- */

const FISICA_CACHO = {
  gravidade: V(0, -5, 0),
  amortecimento: 0.88,
  rigidezRaiz: 0.5,
  rigidezPonta: 0.16,
  rigidezHorizontal: 0.8,
};
const raioCacho = raioPorTrechos([[0, 0.002], [0.06, 0.007], [0.16, 0.013], [0.4, 0.019], [0.8, 0.017], [1, 0.003]]);

/** Cacho: caminho enrolado em espiral, mais solto longe da raiz. */
function caminhoCacho(controles, sorteio, amplitude = 0.008) {
  const passos = 56;
  const pontos = new THREE.CatmullRomCurve3(controles).getPoints(passos);
  const fase = sorteio() * VOLTA;
  const voltas = 6 + sorteio() * 2;
  return pontos.map((p, i) => {
    const t = i / passos;
    const a = fase + t * voltas * VOLTA;
    const r = amplitude * smoothstep(t, 0.05, 0.35);
    return p.add(V(Math.cos(a) * r, Math.sin(a * 0.5) * r * 0.4, Math.sin(a) * r));
  });
}

function geoCacho(pontos, sorteio, escala = 1) {
  const fase = sorteio() * VOLTA;
  return tuboDeCabelo(pontos, (t) => raioCacho(t) * escala * (1 + 0.1 * Math.sin(t * 40 + fase)), {
    sorteio, lados: 8, achatar: 0.8, listras: 5,
  });
}

/** Volume de cabelo atrás da cabeça, para não sobrar vão entre os cachos. */
function massaCachos(sorteio) {
  const aneis = [];
  const faixas = 14;
  const lados = 28;
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const y = lerp(1.64, 1.4, t);
    const k = Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI) ** 0.6;
    const rx = 0.03 + 0.1 * k;
    const rz = 0.02 + 0.06 * k;
    const cz = lerp(-0.07, -0.11, smoothstep(t, 0, 0.5));
    const anel = [];
    for (let j = 0; j < lados; j += 1) {
      const a = (j / lados) * VOLTA;
      const onda = 1 + 0.06 * Math.sin(a * 9 + i * 1.7);
      anel.push(V(Math.sin(a) * rx * onda, y, cz + Math.cos(a) * rz * onda));
    }
    aneis.push(anel);
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.08, fios: { listras: lados / 2 } });
}

function criarCachos(base, sorteio, cranio) {
  const { modelo, articulacoes } = base;
  const cabeca = modelo.Head;
  const mechas = [];
  const adicionar = (controles, escala = 1, amplitude) => {
    const pontos = caminhoCacho(controles, sorteio, amplitude);
    mechas.push({
      pontos,
      geo: geoCacho(pontos, sorteio, escala),
      soltaDesde: Math.max(1, pontos.findIndex((p, i) => i > 8 && p.y < 1.5)),
      nos: 4,
      fisica: FISICA_CACHO,
      folgaColisao: 0.02,
    });
  };

  /* Cachos puxados para trás desde a testa, caindo volumosos nas costas. */
  const cima = 19;
  for (let i = 0; i < cima; i += 1) {
    const u = i / (cima - 1);
    const frente = lerp(-1.2, 1.2, u);
    const s = frente < 0 ? -1 : 1;
    const tras = s * lerp(Math.PI, 1.9, Math.abs(u - 0.5) * 2);
    const meio = 1 - Math.abs(u - 0.5) * 2;
    const x = Math.sin(tras) * 0.15;
    const fim = lerp(1.2, 1.13, meio) + (sorteio() - 0.5) * 0.05;
    const f = 0.018 + (i % 2) * 0.008;
    adicionar([
      noCranio(frente, 0.78 - Math.abs(frente) * 0.25, -0.006),
      noCranio(frente * 1.05, 0.95 - Math.abs(frente) * 0.25, f * 0.6),
      noCranio(s * lerp(Math.abs(frente), Math.abs(tras), 0.55), 1.45 - Math.abs(frente) * 0.55, f + 0.006),
      noCranio(tras, 0.55, f + 0.03),
      V(x, 1.5, -0.15 - 0.03 * meio),
      V(x * 1.08, 1.38, -0.16 - 0.02 * meio),
      V(x * 0.95, fim, -0.13),
    ], 0.95 + sorteio() * 0.25);
  }
  /* Camada de baixo, da nuca e de trás das orelhas. */
  const baixo = 16;
  for (let i = 0; i < baixo; i += 1) {
    const u = i / (baixo - 1);
    const az = lerp(1.75, VOLTA - 1.75, u);
    const x = Math.sin(az) * 0.14;
    const meio = 1 - Math.abs(u - 0.5) * 2;
    const fim = lerp(1.22, 1.15, meio) + (sorteio() - 0.5) * 0.04;
    adicionar([
      noCranio(az, 0.8, 0.01),
      noCranio(az, 0.3, 0.025),
      V(x * 0.95, 1.48, -0.12 - 0.02 * meio),
      V(x * 1.05, 1.37, -0.13),
      V(x, fim, -0.115),
    ], 1 + sorteio() * 0.2, 0.01);
  }
  /* Cachos dos lados, atrás das orelhas e sobre os ombros. */
  for (const s of [1, -1]) {
    [1.7, 1.85, 2.0].forEach((az, i) => {
      adicionar([
        noCranio(s * (az - 0.5), 1.05, 0.018),
        noCranio(s * az, 0.45, 0.035),
        V(s * (0.12 + i * 0.008), 1.5, -0.09 - i * 0.012),
        V(s * (0.14 + i * 0.006), 1.38, -0.1 - i * 0.01),
        V(s * (0.13 + i * 0.004), 1.23 + i * 0.01, -0.1),
      ], 1, 0.009);
    });
  }

  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  for (const x of [-0.05, 0.05]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.09 });
  }
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.055 });
  }
  /* Couro cabeludo com a borda da testa rente à pele. */
  const calota = [];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    const anel = [];
    for (let k = 0; k < 48; k += 1) {
      const az = (k / 48) * VOLTA;
      const atras = Math.abs(az > Math.PI ? az - VOLTA : az) / Math.PI;
      const limite = lerp(1.6, 1.45, smoothstep(atras, 0.28, 0.8));
      const y = lerp(1.641, limite, t);
      const anelCranio = anelEm(cranio, y);
      const p = anelCranio[k];
      const fora = V(p.x, (y - CENTRO_CRANIO.y) * 0.8, p.z - CENTRO_CRANIO.z).normalize();
      anel.push(p.clone().addScaledVector(fora, lerp(0.008, 0.0015, smoothstep(t, 0.8, 1))));
    }
    calota.push(anel);
  }
  const fixas = [malhaDeAneis(calota, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: 24 } }), massaCachos(sorteio)];
  for (const dx of [-0.05, -0.03, -0.01, 0.01, 0.03, 0.05]) {
    const pontos = [];
    for (let i = 0; i <= 16; i += 1) {
      const a = lerp(0.9, Math.PI - 0.3, i / 16);
      const f = (1 - Math.abs(dx) * 4) * lerp(0.85, 1, smoothstep(i, 0, 4));
      pontos.push(V(dx, CENTRO_CRANIO.y + Math.sin(a) * 0.14 * f, CENTRO_CRANIO.z + Math.cos(a) * 0.12 * f));
    }
    fixas.push(geoCacho(pontos, sorteio, 1));
  }
  /* Mechas puxadas das têmporas para trás, por cima das orelhas. */
  for (const s of [1, -1]) {
    for (const [e0, e1] of [[0.5, 0.3], [0.65, 0.48], [0.8, 0.65]]) {
      const pontos = [];
      for (let i = 0; i <= 12; i += 1) {
        const t = i / 12;
        pontos.push(noCranio(s * lerp(0.9, 2.3, t), lerp(e0, e1, t), lerp(-0.004, 0.014, smoothstep(t, 0, 0.3))));
      }
      fixas.push(geoCacho(pontos, sorteio, 0.8));
    }
  }
  const cabelo = criarCabeloFisico({ cabeca, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "cachos-chefe";
  return alinharAoTronco(base, cabelo);
}

function brincosDeMadeira(base, mat) {
  const madeira = [];
  const aneis = [];
  for (const s of [1, -1]) {
    const c = V(LOBO_ORELHA.x * s, LOBO_ORELHA.y - 0.004, LOBO_ORELHA.z + 0.004);
    aneis.push(new THREE.TorusGeometry(0.004, 0.0012, 6, 12).rotateY(Math.PI / 2).translate(c.x, c.y, c.z));
    const perfil = [[0.001, 0], [0.004, -0.008], [0.0075, -0.025], [0.007, -0.04], [0.004, -0.055], [0.0005, -0.062]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    madeira.push(new THREE.LatheGeometry(perfil, 10).translate(c.x, c.y - 0.004, c.z));
    aneis.push(new THREE.CylinderGeometry(0.0082, 0.0082, 0.007, 10).translate(c.x, c.y - 0.036, c.z));
  }
  pecaRigida(base, base.modelo.Head, juntar(madeira), mat.madeira, "brincos");
  pecaRigida(base, base.modelo.Head, juntar(aneis), mat.marfim, "aneis-brincos");
}

/* ---------- montagem ---------- */

function criarGoblin(estilo, expressao, semente, { pele = CORES.pele, cabelo = CORES.cabelo, porte = null, vestir = null } = {}) {
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.1, asaCilio: 0.7 },
    expressao,
  });
  const { modelo, disposaveis, materialPele } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(semente);
  tingirPele(base, pele);
  esconderPenteado(base);
  tingirCabelo(base, cabelo, { raiz: 0.2, tinta: 0.3, brilho: 0.12, corBrilho: [0.36, 0.28, 0.22] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: PIGMENTOS, porte });
  const traje = vestir ? vestir(base, corpo, mat) : criarTrajeOssos(base, corpo, estilo, mat);
  const cranio = trocarCabeca(base, sorteio);
  return { base, mat, sorteio, cranio, traje };
}

/** Itens do inventário: cada função mostra ou esconde as malhas de um item. */
export function criarPecas(base, adornos, traje) {
  const corpo = base.grupo.getObjectByName("corpo-princesa");
  const itens = { ...traje };
  for (const [id, nomes] of Object.entries(adornos)) itens[id] = nomes.map((n) => base.grupo.getObjectByName(n));
  return Object.fromEntries(Object.entries(itens).map(([id, malhas]) => [id, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    if (id.startsWith("top-")) definirFormaCorpo(corpo, "semTop", !vestida);
    if (id.startsWith("tanga-")) definirFormaCorpo(corpo, "semCalca", !vestida);
  }]));
}

export function finalizar(base, nome, extra = {}) {
  base.grupo.updateMatrixWorld(true);
  extra.cabelo?.ligar();
  base.grupo.name = nome;
  return { ...base, ...extra, seios: { lados: [], malhas: [] }, gluteos: { lados: [] } };
}

/** Brekka: goblin careca com tatuagens tribais, traje de ossos, braçadeiras e perneiras. */
export function criarBrekka() {
  const { base, mat, cranio, traje } = criarGoblin("brekka", "seria", 17);
  criarTatuagens(base, cranio);
  brincosDeOsso(base, mat);
  return finalizar(base, "brekka", { pecas: criarPecas(base, { "brincos-osso": ["brincos"] }, traje) });
}

/** Brika: goblin de dreads compridos com penas e contas, traje de ossos e colar. */
export function criarBrika() {
  const { base, mat, sorteio, traje } = criarGoblin("brika", "moleca", 29);
  const cabelo = criarDreads(base, sorteio, mat);
  brincosDePena(base, mat);
  const pecas = criarPecas(base, { "penas-cabelo": ["penas", "contas"], "brincos-pena": ["brincos", "contas-brincos"] }, traje);
  return finalizar(base, "brika", { cabelo, pecas });
}

/** Chefe goblin: corpo cheio, cabelo cacheado volumoso e traje de contas. */
export function criarChefeGoblin() {
  const { base, mat, sorteio, cranio, traje } = criarGoblin("chefe", "confiante", 41, {
    pele: 0x8fa04e,
    cabelo: 0x1a1514,
    porte: { moldar: moldarCorpoChefe, seio: SEIO_CHEFE, escalaMamilo: 1.35 },
    vestir: criarTrajeContas,
  });
  mat.madeira = new THREE.MeshStandardMaterial({ color: 0x9a5a2c, roughness: 0.5, side: THREE.DoubleSide });
  mat.marfim = new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.4 });
  base.disposaveis.push(mat.madeira, mat.marfim);
  const cabelo = criarCachos(base, sorteio, cranio);
  brincosDeMadeira(base, mat);
  const pecas = criarPecas(base, { "brincos-madeira": ["brincos", "aneis-brincos"] }, traje);
  return finalizar(base, "chefe-goblin", { cabelo, pecas });
}
