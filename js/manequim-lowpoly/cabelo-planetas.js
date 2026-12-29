/**
 * Tranças das personagens dos planetas: tranças finas caindo pelas costas e pelos ombros, com
 * coque, coroa de tranças ou contas nas pontas conforme o penteado.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COR_CABELO } from "./cabelo.js";
import { FISICA_DREAD, alinharAoTronco } from "./cabelo-dreads.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { malhaDeAneis } from "./geometria.js";
import { couroCabeludo, linhaDoCabelo, naCabeca, sobreACabeca } from "./malha-guerreira.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;
const RAIO = 0.0062;

/** Trança torcida ao longo de um caminho. */
export function geoTranca(pontos, sorteio, raio = RAIO, ponta = true) {
  const ultimo = pontos.length - 1;
  const fase = sorteio() * VOLTA;
  let s = 0;
  let ref = V(0, 0, 1);
  const aneis = pontos.map((p, i) => {
    if (i) s += p.distanceTo(pontos[i - 1]);
    const tg = pontos[Math.min(ultimo, i + 1)].clone().sub(pontos[Math.max(0, i - 1)]).normalize();
    if (Math.abs(ref.dot(tg)) > 0.95) ref = V(1, 0, 0);
    const u = ref.clone().addScaledVector(tg, -ref.dot(tg)).normalize();
    ref = u;
    const w = new THREE.Vector3().crossVectors(tg, u);
    const t = i / ultimo;
    const gomo = Math.sin(i * 1.6 + fase);
    const r = raio * lerp(0.7, 1, smoothstep(t, 0, 0.06)) * (ponta ? lerp(1, 0.4, smoothstep(t, 0.92, 1)) : 1) * (1 + 0.06 * gomo);
    const giro = s * 40 + fase;
    const anel = [];
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * VOLTA + giro;
      anel.push(p.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r * 0.9));
    }
    return anel;
  });
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: 2 } });
}

function juntar(geos) {
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  return geo;
}

/** Caminho de trança com pontos espaçados por igual. */
export function caminhoTranca(controles, sorteio, n = 30) {
  const pontos = new THREE.CatmullRomCurve3(controles).getSpacedPoints(n);
  const fase = sorteio() * VOLTA;
  return pontos.map((p, i) => {
    const t = i / n;
    return p.add(V(Math.sin(t * 5 + fase) * 0.0015 * t, 0, Math.cos(t * 4 + fase) * 0.001 * t));
  });
}

/** Coque de tranças enroladas atrás da cabeça. */
function coque(sorteio, centro, raio) {
  const geos = [];
  const aneis = [];
  for (let i = 0; i <= 10; i += 1) {
    const el = lerp(Math.PI / 2 - 0.08, -Math.PI / 2 + 0.08, i / 10);
    const anel = [];
    for (let k = 0; k < 16; k += 1) {
      const az = (k / 16) * VOLTA;
      anel.push(centro.clone().add(V(Math.sin(az) * Math.cos(el), Math.sin(el) * 0.85, Math.cos(az) * Math.cos(el)).multiplyScalar(raio * 0.82)));
    }
    aneis.push(anel);
  }
  geos.push(malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.06, fios: { listras: 8 } }));
  for (let n = 0; n < 7; n += 1) {
    const el0 = lerp(-0.9, 0.9, n / 6);
    const pontos = [];
    for (let k = 0; k <= 40; k += 1) {
      const t = k / 40;
      const az = t * VOLTA * 1.1 + n * 1.3;
      const el = el0 + 0.25 * Math.sin(t * VOLTA * 2 + n);
      pontos.push(centro.clone().add(V(Math.sin(az) * Math.cos(el), Math.sin(el) * 0.85, Math.cos(az) * Math.cos(el)).multiplyScalar(raio * 0.9)));
    }
    geos.push(geoTranca(pontos, sorteio, raio * 0.2, false));
  }
  return geos;
}

/** Coroa de tranças grossas em volta do alto da cabeça. */
function coroaDeTrancas(sorteio, voltas = 2) {
  const geos = [];
  for (let n = 0; n < voltas; n += 1) {
    /* Duas mechas entrelaçadas formam cada trança grossa da coroa. */
    for (const lado of [0, Math.PI]) {
      const pontos = [];
      for (let k = 0; k <= 120; k += 1) {
        const az = lerp(-2.9, 2.9, k / 120);
        const torce = az * 14 + lado + n;
        const y = lerp(1.606, 1.53, smoothstep(Math.abs(az), 0.2, 2.6)) + n * 0.012 + 0.004 * Math.sin(torce);
        pontos.push(naCabeca(az, Math.min(1.636, y), 0.014 + n * 0.002 + 0.003 * Math.cos(torce)));
      }
      geos.push(geoTranca(pontos, sorteio, 0.0065, false));
    }
  }
  return geos;
}

/**
 * Penteado de tranças com física.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {() => number} sorteio
 * @param {{
 *   fim: number, frente?: number, frenteFim?: number, coque?: number, coroa?: number,
 *   contas?: number[], recuo?: number, largura?: number, semFrente?: boolean,
 * }} estilo fim: altura das pontas nas costas; frente: tranças à frente de cada ombro;
 *   recuo: quanto as tranças se afastam das costas por causa da roupa
 */
export function criarTrancasPlaneta(base, sorteio, estilo) {
  const { modelo, articulacoes } = base;
  const { fim, frente = 2, frenteFim = fim + 0.08, recuo = 0, largura = 1 } = estilo;
  const mechas = [];
  const pontas = [];
  const curto = fim > 1.3;

  const feixe = (caminhos) => {
    const pontos = caminhos[Math.floor(caminhos.length / 2)];
    const soltaDesde = clamp(pontos.findIndex((p, i) => i > 3 && p.y < 1.47), 1, pontos.length - 6);
    mechas.push({
      pontos,
      geo: juntar(caminhos.map((c) => geoTranca(c, sorteio, RAIO * (0.92 + sorteio() * 0.16), !estilo.contas))),
      soltaDesde,
      nos: curto ? 3 : 5,
      fisica: curto ? { ...FISICA_DREAD, rigidezRaiz: 0.6, rigidezPonta: 0.3 } : FISICA_DREAD,
      folgaColisao: 0.008,
    });
    pontas.push(caminhos);
  };

  /** Descida pelas costas a partir da nuca. */
  const descer = (x, z, ate) => {
    const zz = z - recuo;
    if (curto) return [V(x, 1.45, z + 0.012), V(x, ate, z + 0.016)];
    const meio = lerp(1.36, ate, 0.5);
    return [V(x, 1.4, zz + 0.01), V(x * 1.04, 1.3, zz), V(x * 1.06, meio, zz), V(x * 1.03, ate, zz + 0.004)];
  };

  /* Camada de cima: sai da testa e cai nas costas. */
  const grupos = 10;
  for (let i = 0; i < grupos; i += 1) {
    const caminhos = [];
    for (let k = 0; k < 3; k += 1) {
      const u = (i * 3 + k) / (grupos * 3 - 1);
      const fr = lerp(-1.2, 1.2, u);
      const s = fr < 0 ? -1 : 1;
      const tras = s * lerp(Math.PI, 1.85, Math.abs(u - 0.5) * 2);
      const x = Math.sin(tras) * (curto ? 0.1 : 0.12) * largura;
      const ate = fim + (curto ? 0.01 : 0.05) * Math.abs(u - 0.5) * 2 + (sorteio() - 0.5) * (curto ? 0.01 : 0.04);
      const inicio = sobreACabeca(fr, tras, 0.008 + (k % 2) * 0.003);
      const fimCabeca = inicio[inicio.length - 1];
      const baixo = curto
        ? descer(fimCabeca.x * 1.05, fimCabeca.z - 0.012, ate)
        : descer(x, -0.118 - (k % 2) * 0.007, ate);
      caminhos.push(caminhoTranca([...inicio, ...baixo], sorteio));
    }
    feixe(caminhos);
  }

  /* Camada de baixo, da nuca. */
  for (let i = 0; i < 7; i += 1) {
    const caminhos = [];
    for (let k = 0; k < 3; k += 1) {
      const u = (i * 3 + k) / 20;
      const az = lerp(1.75, VOLTA - 1.75, u);
      const x = Math.sin(az) * 0.115 * largura;
      const ate = curto ? fim + 0.008 + sorteio() * 0.01 : fim + 0.03 + 0.04 * Math.abs(u - 0.5) * 2 + (sorteio() - 0.5) * 0.04;
      const nuca = naCabeca(az, 1.48, 0.013);
      caminhos.push(caminhoTranca([
        naCabeca(az, 1.6, 0.006),
        naCabeca(az, 1.54, 0.009),
        nuca,
        ...(curto ? descer(nuca.x * 1.04, nuca.z - 0.01, ate) : descer(x, -0.106 - (k % 2) * 0.006, ate)),
      ], sorteio));
    }
    feixe(caminhos);
  }

  for (const s of [1, -1]) {
    /* Laterais, caindo atrás do ombro. */
    feixe([0, 1, 2].map((k) => {
      const az = 1.5 + k * 0.1;
      const ate = fim + (curto ? 0.005 : 0.04) + k * 0.006;
      const baixo = curto
        ? [V(s * 0.104, 1.44, -0.01 - k * 0.012), V(s * 0.105, ate, -0.012 - k * 0.012)]
        : [V(s * (0.108 + k * 0.005), 1.4, -0.06 - k * 0.01), V(s * (0.122 + k * 0.004) * largura, 1.27, -0.085 - k * 0.008 - recuo), V(s * (0.118 + k * 0.004) * largura, ate, -0.09 - k * 0.006 - recuo)];
      return caminhoTranca([
        naCabeca(s * (az - 0.4), 1.62, 0.01),
        naCabeca(s * (az - 0.1), 1.57, 0.015),
        naCabeca(s * az, 1.5, 0.02),
        ...baixo,
      ], sorteio);
    }));
    /* Tranças à frente dos ombros. */
    for (let g = 0; g < frente; g += 1) {
      feixe([0, 1].map((k) => {
        const i = g * 2 + k;
        const az = 1.0 + i * 0.09;
        const x = 0.104 + i * 0.008;
        const z = 0.05 - i * 0.012;
        const ate = curto ? frenteFim + sorteio() * 0.01 : frenteFim + i * 0.012 + sorteio() * 0.02;
        const baixo = curto
          ? [V(s * (0.1 + i * 0.001), 1.44, z - 0.005), V(s * (0.101 + i * 0.001), ate, z - 0.005)]
          : [V(s * (x - 0.004), 1.41, z - 0.01), V(s * (x + 0.01), 1.31, z + 0.02), V(s * (x + 0.014), ate, z + 0.04 + recuo)];
        return caminhoTranca([
          naCabeca(s * (az - 0.25), 1.615, 0.01),
          naCabeca(s * (az - 0.1), 1.57, 0.014),
          naCabeca(s * az, 1.5, 0.022),
          ...baixo,
        ], sorteio);
      }));
    }
  }

  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  if (!curto) {
    for (const x of [-0.045, 0.045]) {
      colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.085 + recuo * 0.6 });
    }
    for (const l of ["Left", "Right"]) colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });
  }

  const fixas = [couroCabeludo(sorteio)];
  for (let n = -6; n <= 6; n += 1) {
    const fr = n * 0.2 + 0.001;
    const s = fr < 0 ? -1 : 1;
    const tras = s * lerp(Math.PI, 1.95, Math.abs(n) / 6);
    fixas.push(geoTranca(new THREE.CatmullRomCurve3(sobreACabeca(fr, tras, 0.007)).getSpacedPoints(20), sorteio, RAIO * 1.1, false));
  }
  /* Tranças fixas nas laterais, cobrindo o couro acima das orelhas. */
  for (const s of [1, -1]) {
    for (let n = 0; n < 7; n += 1) {
      const az0 = 0.9 + n * 0.12;
      const pts = [];
      for (let k = 0; k <= 16; k += 1) {
        const t = k / 16;
        const az = s * lerp(az0, az0 + 0.5, t);
        const y = lerp(1.6 - n * 0.004, 1.47, t);
        pts.push(naCabeca(az, y, 0.008 + (n % 2) * 0.003));
      }
      fixas.push(geoTranca(pts, sorteio, RAIO * 1.05, false));
    }
  }
  /* Tranças rentes à linha do cabelo, para cobrir a borda do couro. */
  for (const s of [1, -1]) {
    const borda = [];
    for (let k = 0; k <= 24; k += 1) {
      const az = s * lerp(0.02, 1.6, k / 24);
      borda.push(naCabeca(az, linhaDoCabelo(az) + 0.004, 0.006));
    }
    fixas.push(geoTranca(borda, sorteio, RAIO * 0.9, false));
  }
  if (estilo.coque) fixas.push(...coque(sorteio, V(0, 1.6, -0.11), estilo.coque));
  if (estilo.coroa) fixas.push(...coroaDeTrancas(sorteio, estilo.coroa));

  const cabelo = criarCabeloFisico({ cabeca: modelo.Head, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "trancas-planeta";
  if (estilo.contas) prenderContas(base, cabelo, pontas, estilo.contas);
  return alinharAoTronco(base, cabelo);
}

/** Contas nas pontas das tranças, presas ao último osso de cada feixe. */
function prenderContas(base, cabelo, pontas, cores) {
  const raiz = base.modelo.Head.getObjectByName("RaizCabelo");
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.3 });
  base.disposaveis.push(material);
  const ossos = [];
  const geos = [];
  const cor = new THREE.Color();
  raiz.children.forEach((primeiro, i) => {
    let osso = primeiro;
    while (osso.children.length) osso = osso.children[0];
    const indice = ossos.push(osso) - 1;
    pontas[i].forEach((c, n) => {
      const fim = c.length - 1;
      const dir = c[fim].clone().sub(c[fim - 2]).normalize();
      for (let b = 0; b < 3; b += 1) {
        const p = c[fim].clone().addScaledVector(dir, -0.004 - b * 0.0105);
        const geo = new THREE.SphereGeometry(0.0085, 8, 6).scale(1, 0.7, 1).translate(p.x, p.y, p.z);
        cor.set(cores[(b + n) % cores.length]);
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
  malha.name = "contas-trancas";
  malha.frustumCulled = false;
  base.modelo.Head.add(malha);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(ossos);
  malha.bind(esqueleto);
  base.disposaveis.push(geo, esqueleto);
  cabelo.malhas.push(malha);
}
