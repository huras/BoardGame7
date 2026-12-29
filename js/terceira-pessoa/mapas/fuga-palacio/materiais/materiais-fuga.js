import * as THREE from "three";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { criarFbm, criarRuidoPeriodico } from "./ruido.js";

/**
 * Materiais PBR procedurais da Fuga para o Palácio. Cada superfície gera cor, normal e rugosidade
 * a partir de um campo de altura azulejável. A cor da textura é quase neutra: o tom final vem da
 * cor por vértice do lote, que também carrega a oclusão de ambiente.
 */

const LADO = 256;

function textura(dados, lado, cor) {
  const t = new THREE.DataTexture(dados, lado, lado, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * @param {(u: number, v: number, saida: { h: number, r: number, g: number, b: number, rug: number }) => void} campo
 */
function superficie(campo, forca = 2, lado = LADO) {
  const n = lado * lado;
  const altura = new Float32Array(n);
  const cor = new Uint8Array(n * 4);
  const rug = new Uint8Array(n * 4);
  const nor = new Uint8Array(n * 4);
  const s = { h: 0, r: 1, g: 1, b: 1, rug: 0.8 };
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const i = y * lado + x;
      campo(x / lado, y / lado, s);
      altura[i] = s.h;
      cor[i * 4] = byte(s.r);
      cor[i * 4 + 1] = byte(s.g);
      cor[i * 4 + 2] = byte(s.b);
      cor[i * 4 + 3] = 255;
      rug[i * 4] = 255;
      rug[i * 4 + 1] = byte(s.rug);
      rug[i * 4 + 2] = 255;
      rug[i * 4 + 3] = 255;
    }
  }
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const i = y * lado + x;
      const dx = altura[y * lado + ((x + 1) % lado)] - altura[y * lado + ((x + lado - 1) % lado)];
      const dy = altura[((y + 1) % lado) * lado + x] - altura[((y + lado - 1) % lado) * lado + x];
      const nx = -dx * forca;
      const ny = -dy * forca;
      const l = Math.hypot(nx, ny, 1);
      nor[i * 4] = byte((nx / l) * 0.5 + 0.5);
      nor[i * 4 + 1] = byte((ny / l) * 0.5 + 0.5);
      nor[i * 4 + 2] = byte((1 / l) * 0.5 + 0.5);
      nor[i * 4 + 3] = 255;
    }
  }
  return { map: textura(cor, lado, true), normalMap: textura(nor, lado, false), roughnessMap: textura(rug, lado, false) };
}

const cinza = (s, v, calor = 0) => {
  s.r = v;
  s.g = v * (1 - calor * 0.5);
  s.b = v * (1 - calor);
};

function reboco() {
  const f = criarFbm(11, 4, 5);
  const g = criarFbm(12, 16, 2);
  return superficie((u, v, s) => {
    const a = f(u, v);
    const b = g(u, v);
    s.h = a * 0.7 + b * 0.3;
    cinza(s, 0.8 + a * 0.2 + (b - 0.5) * 0.08, 0.06);
    s.rug = 0.85 + b * 0.15;
  }, 3);
}

function arenito() {
  const f = criarFbm(21, 4, 4);
  const sorteio = criarSorteio(22);
  const linhas = 6;
  const colunas = 3;
  const tons = Array.from({ length: linhas * colunas }, () => sorteio());
  return superficie((u, v, s) => {
    const ly = v * linhas;
    const l = Math.floor(ly);
    const lx = (u * colunas + (l % 2) * 0.5) % colunas;
    const c = Math.floor(lx);
    const fx = lx - c;
    const fy = ly - l;
    const borda = Math.min(fx, 1 - fx) * 2;
    const junta = Math.min(borda, Math.min(fy, 1 - fy));
    const dentro = THREE.MathUtils.smoothstep(junta, 0.01, 0.06);
    const a = f(u, v);
    const tom = tons[l * colunas + c];
    s.h = dentro * (0.6 + a * 0.4);
    cinza(s, (0.62 + dentro * 0.3) * (0.9 + tom * 0.1 + (a - 0.5) * 0.15), 0.05);
    s.rug = 0.75 + a * 0.2;
  }, 4);
}

function madeira() {
  const f = criarFbm(31, 4, 4);
  const veio = criarRuidoPeriodico(32, 32);
  return superficie((u, v, s) => {
    const tabuas = 4;
    const t = (v * tabuas) % 1;
    const junta = THREE.MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.05);
    const onda = veio(u * 4 + Math.floor(v * tabuas) * 7, v * 32);
    const a = f(u, v);
    s.h = junta * (0.5 + onda * 0.5);
    cinza(s, (0.55 + junta * 0.35) * (0.85 + onda * 0.2 + (a - 0.5) * 0.1), 0.1);
    s.rug = 0.7 + onda * 0.2;
  }, 3);
}

function tecido() {
  const f = criarFbm(41, 4, 3);
  return superficie((u, v, s) => {
    const trama = Math.sin(u * Math.PI * 128) * Math.sin(v * Math.PI * 128);
    const a = f(u, v);
    s.h = trama * 0.2 + a * 0.3;
    cinza(s, 0.86 + a * 0.12 + trama * 0.03);
    s.rug = 0.95;
  }, 1.5, 128);
}

function marmore() {
  const f = criarFbm(51, 3, 5);
  const g = criarFbm(52, 4, 4);
  return superficie((u, v, s) => {
    const a = f(u, v);
    const b = g(u, v);
    const veio = Math.abs(Math.sin((u * 2 + v + a * 2.4) * Math.PI * 2));
    const linha = 1 - THREE.MathUtils.smoothstep(veio, 0, 0.12);
    s.h = a * 0.2 - linha * 0.05;
    cinza(s, 0.96 - linha * 0.18 - (b - 0.5) * 0.08, 0.04);
    s.rug = 0.22 + b * 0.15 + linha * 0.1;
  }, 1);
}

function ouro() {
  const f = criarFbm(61, 8, 3);
  return superficie((u, v, s) => {
    const a = f(u, v);
    s.h = a;
    cinza(s, 0.9 + a * 0.1);
    s.rug = 0.25 + a * 0.2;
  }, 0.8, 128);
}

function areia() {
  const f = criarFbm(71, 4, 5);
  return superficie((u, v, s) => {
    const a = f(u, v);
    const onda = Math.sin((v * 8 + a * 2) * Math.PI * 2) * 0.5 + 0.5;
    s.h = a * 0.6 + onda * 0.4;
    cinza(s, 0.82 + a * 0.15 + onda * 0.05, 0.05);
    s.rug = 1;
  }, 2);
}

/** Cria o conjunto de materiais; todos aceitam cor por vértice. */
export function criarMateriaisFuga() {
  const disposaveis = [];
  const pbr = (mapas, metros, extra = {}) => {
    disposaveis.push(...Object.values(mapas));
    const m = new THREE.MeshStandardMaterial({ ...mapas, vertexColors: true, roughness: 1, metalness: 0, ...extra });
    m.userData.metrosUv = metros;
    disposaveis.push(m);
    return m;
  };
  const liso = (extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...extra });
    m.userData.metrosUv = 1;
    disposaveis.push(m);
    return m;
  };
  const materiais = {
    reboco: pbr(reboco(), 3),
    arenito: pbr(arenito(), 3.2),
    madeira: pbr(madeira(), 1.6),
    tecido: pbr(tecido(), 1, { side: THREE.DoubleSide }),
    marmore: pbr(marmore(), 3),
    ouro: pbr(ouro(), 1, { metalness: 0.85 }),
    areia: pbr(areia(), 6),
    liso: liso(),
    folha: liso({ roughness: 0.8, flatShading: true }),
    brilho: liso({ emissive: 0xffb060, emissiveIntensity: 2.2 }),
  };
  return {
    materiais,
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}

/** Paleta do mapa. */
export const CORES = Object.freeze({
  adobe: [0xd98a5c, 0xe3a274, 0xc97a52, 0xe8b48a],
  telhado: 0xf0d2a8,
  borda: 0xfff0d2,
  pedra: 0xe6cfab,
  pedraClara: 0xf3e3c6,
  pedraEscura: 0xc4a27c,
  madeira: 0x8a5a36,
  madeiraEscura: 0x5e3b24,
  madeiraClara: 0xb07c4c,
  janela: 0x3a2420,
  marmore: 0xf4ece0,
  ouro: 0xe8b04a,
  bronze: 0xa8743a,
  vermelho: 0xa8232c,
  azul: 0x2f5f8a,
  turquesa: 0x2f8f8a,
  ocre: 0xd9a23a,
  folha: 0x4f7a3a,
  folhaClara: 0x6f9a45,
  flor: 0xfff6e8,
  areia: 0xe2c093,
});
