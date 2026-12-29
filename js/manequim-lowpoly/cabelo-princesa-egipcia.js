/**
 * Peruca da princesa egípcia: alto da cabeça liso e rente, franja reta e tranças grossas com a
 * ponta aberta em borla. Dois feixes presos por anéis de ouro caem à frente dos ombros e uma
 * cortina de tranças desce pelas costas.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COR_CABELO } from "./cabelo.js";
import { FISICA_DREAD } from "./cabelo-dreads.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { malhaDeAneis } from "./geometria.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;
const MEIA_VOLTA = Math.PI / 2;

export const CENTRO_PERUCA = V(0, 1.535, -0.012);
const RX = 0.099;
const RY = 0.114;
const RZ_FRENTE = 0.108;
const RZ_TRAS = 0.114;
/** Seção um pouco quadrada, como a do crânio. */
const QUINA = 2.35;
const CUME = 2.2;
const RAIO_TRANCA = 0.0082;
const FIM_FRANJA = 1.542;

function juntar(geos) {
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  return geo;
}

const quina = (v, n = QUINA) => Math.sign(v) * Math.abs(v) ** (2 / n);

/**
 * Ponto da peruca sem folga. `phi` é o ângulo polar: 0 no alto e π/2 na altura da testa;
 * abaixo disso o cabelo cai quase reto.
 */
function pontoBruto(az, phi) {
  const s = quina(Math.sin(az));
  const c = quina(Math.cos(az));
  let r;
  let y;
  if (phi <= MEIA_VOLTA) {
    r = quina(Math.sin(phi), CUME);
    y = CENTRO_PERUCA.y + quina(Math.cos(phi), CUME) * RY;
  } else {
    const desce = (phi - MEIA_VOLTA) * RY;
    y = CENTRO_PERUCA.y - desce;
    r = 1 - 14 * desce * desce * lerp(0.6, 1.2, smoothstep(-c, -0.2, 0.6));
  }
  return V(s * RX * r, y, CENTRO_PERUCA.z + c * (c > 0 ? RZ_FRENTE : RZ_TRAS) * r);
}

/** Ângulo polar da peruca na altura `y`. */
export function phiNaAltura(y) {
  const h = (y - CENTRO_PERUCA.y) / RY;
  if (h <= 0) return MEIA_VOLTA - h;
  return Math.acos(Math.min(1, h) ** (CUME / 2));
}

export function normalDaPeruca(az, phi) {
  const f = Math.max(phi, 0.05);
  const a = pontoBruto(az + 0.01, f).sub(pontoBruto(az - 0.01, f));
  const b = pontoBruto(az, f + 0.01).sub(pontoBruto(az, f - 0.01));
  return b.cross(a).normalize();
}

/** Ponto sobre a peruca, afastado de `folga`. */
export function naPeruca(az, phi, folga = 0) {
  const p = pontoBruto(az, phi);
  return folga ? p.addScaledVector(normalDaPeruca(az, phi), folga) : p;
}

/** Ponto sobre a peruca na direção `d` a partir do centro dela. */
export function sobreAPeruca(d, folga = 0) {
  const n = d.clone().normalize();
  const rz = n.z > 0 ? RZ_FRENTE : RZ_TRAS;
  const az = Math.atan2(quina(n.x / RX, 4 / QUINA), quina(n.z / rz, 4 / QUINA));
  const h = Math.hypot(n.x / RX, n.z / rz);
  const v = n.y / RY;
  const phi = v >= 0 ? Math.atan2(quina(h, 4 / CUME), quina(v, 4 / CUME)) : MEIA_VOLTA - v / Math.max(h, 0.2);
  return naPeruca(az, phi, folga);
}

/** Borda de baixo da peruca: franja reta na frente, acima da orelha no lado e nuca atrás. */
function bordaDaPeruca(az) {
  const a = Math.abs(Math.atan2(Math.sin(az), Math.cos(az)));
  return FIM_FRANJA - 0.028 * smoothstep(a, 0.8, 1.5) - 0.09 * smoothstep(a, 1.75, 2.5);
}

function calota(sorteio) {
  const lados = 72;
  const faixas = 18;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const az = (k / lados) * VOLTA;
      const fim = phiNaAltura(bordaDaPeruca(az));
      const sulco = (k % 2 ? 0.0008 : -0.0008) * smoothstep(t, 0.3, 0.8);
      anel.push(naPeruca(az, lerp(0.05, fim, t), sulco - 0.003 * smoothstep(t, 0.88, 1)));
    }
    aneis.push(anel);
  }
  const borda = aneis[faixas];
  for (const [f, dy] of [[0.93, 0.001], [0.7, 0.01]]) {
    aneis.push(borda.map((p) => V(p.x * f, p.y + dy, CENTRO_PERUCA.z + (p.z - CENTRO_PERUCA.z) * f)));
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.03, fios: { listras: 24 } });
}

/** Mecha achatada deitada sobre a peruca. */
function mechaDeitada(sorteio, caminho, largura, espessura) {
  const aneis = [];
  const n = 14;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const [az, phi] = caminho(t);
    const [az2, phi2] = caminho(Math.min(1, t + 0.02));
    const [az1, phi1] = caminho(Math.max(0, t - 0.02));
    const fora = normalDaPeruca(az, phi);
    const tg = pontoBruto(az2, phi2).sub(pontoBruto(az1, phi1)).normalize();
    const lado = new THREE.Vector3().crossVectors(tg, fora).normalize();
    const c = naPeruca(az, phi, lerp(-0.004, -0.0005, smoothstep(t, 0, 0.4)));
    const l = largura * lerp(0.4, 1, smoothstep(t, 0, 0.5));
    const e = espessura * lerp(1, 0.4, smoothstep(t, 0.85, 1));
    aneis.push([[1, 0], [0.6, 0.8], [0, 1], [-0.6, 0.8], [-1, 0], [0, -1]].map(([x, z]) => c.clone().addScaledVector(lado, x * l).addScaledVector(fora, z * e)));
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.04, fios: { listras: 2 } });
}

function mechasFixas(sorteio) {
  const geos = [];
  /* Franja: mechas finas descendo da coroa até o corte reto. */
  const n = 21;
  for (let m = 0; m < n; m += 1) {
    const az = lerp(-0.95, 0.95, m / (n - 1));
    const fim = phiNaAltura(bordaDaPeruca(az) + 0.001 - sorteio() * 0.002);
    geos.push(mechaDeitada(sorteio, (t) => [az * lerp(0.6, 1, smoothstep(t, 0, 0.6)), lerp(0.45, fim, t)], 0.008, 0.0028));
  }
  /* Laterais penteadas para trás, por cima das orelhas. */
  for (const s of [1, -1]) {
    for (let m = 0; m < 9; m += 1) {
      const u = m / 8;
      const az1 = lerp(1.2, 2.6, u);
      const fim = phiNaAltura(bordaDaPeruca(az1) + 0.004);
      geos.push(mechaDeitada(sorteio, (t) => [s * lerp(az1 - 0.3, az1, smoothstep(t, 0.2, 1)), lerp(0.4, fim, t)], 0.012, 0.0025));
    }
  }
  return geos;
}

/**
 * Trança de três mechas com a ponta aberta em borla.
 * `fora` é a direção para onde o dorso da trança aponta.
 */
function geoTranca(pontos, sorteio, raio, fora, { liso = 0 } = {}) {
  const ultimo = pontos.length - 1;
  const fase = sorteio() * VOLTA;
  const total = pontos.reduce((s, p, i) => (i ? s + p.distanceTo(pontos[i - 1]) : 0), 0);
  let s = 0;
  const aneis = pontos.map((p, i) => {
    if (i) s += p.distanceTo(pontos[i - 1]);
    const tg = pontos[Math.min(ultimo, i + 1)].clone().sub(pontos[Math.max(0, i - 1)]).normalize();
    const u = fora.clone().addScaledVector(tg, -fora.dot(tg)).normalize();
    const w = new THREE.Vector3().crossVectors(tg, u);
    const resta = total - s;
    const borla = 1 - smoothstep(resta, 0.006, 0.028);
    const no = Math.exp(-(((resta - 0.03) / 0.005) ** 2));
    const tranca = smoothstep(s, liso, liso + 0.03) * (1 - borla);
    const onda = (s / 0.018) * VOLTA + fase;
    const r = raio * lerp(0.6, 1, smoothstep(s, 0, 0.03)) * (1 - 0.28 * no) * lerp(1, 1.25, borla) * lerp(0.85, 1, smoothstep(resta, 0, 0.004));
    const centro = p.clone().addScaledVector(w, Math.sin(onda) * r * 0.12 * tranca);
    const anel = [];
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * VOLTA;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const espinha = Math.sin(onda + Math.abs(sn) * 2.4 + (sn > 0 ? 0 : Math.PI));
      const lobo = 1 + 0.18 * espinha * tranca + 0.12 * Math.cos(a * 5) * borla;
      anel.push(centro.clone().addScaledVector(u, c * r * 0.85 * lobo).addScaledVector(w, sn * r * lobo));
    }
    return anel;
  });
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.06, fios: { listras: 3 } });
}

const caminho = (controles, n = 72) => new THREE.CatmullRomCurve3(controles).getSpacedPoints(n);

/**
 * Peruca de tranças com física.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {() => number} sorteio
 * @param {{ frente: (x: number, y: number) => number, costas: (x: number, y: number) => number }} apoio
 *   profundidade do corpo e do colar onde as tranças se apoiam
 */
export function criarCabeloPrincesaEgipcia(base, sorteio, apoio) {
  const { modelo } = base;
  const mechas = [];
  const aneis = [];

  const feixe = (caminhos, fora, { fisica, anel = null, solta = 1.47, liso = 0.05, raio = RAIO_TRANCA, eixo = null }) => {
    const pontos = eixo ?? caminhos[Math.floor(caminhos.length / 2)];
    mechas.push({
      pontos,
      geo: juntar(caminhos.map((c) => geoTranca(c, sorteio, raio * (0.95 + sorteio() * 0.1), fora, { liso }))),
      soltaDesde: clamp(pontos.findIndex((p, i) => i > 3 && p.y < solta), 1, pontos.length - 8),
      nos: 5,
      fisica: { ...FISICA_DREAD, ...fisica },
      folgaColisao: 0.006,
      raizSuave: true,
    });
    aneis.push(anel && { ...anel, pontos, fora });
  };

  /* Cortina das costas. */
  const grupos = 6;
  const porGrupo = 3;
  for (let g = 0; g < grupos; g += 1) {
    const comAnel = g === 0 || g === grupos - 1;
    const caminhos = [];
    const centroG = lerp(-1, 1, (g + 0.5) / grupos);
    for (let k = 0; k < porGrupo; k += 1) {
      const indice = g * porGrupo + k;
      const u = lerp(-1, 1, indice / (grupos * porGrupo - 1));
      const az = Math.PI - u * 1.15;
      const x = u * 0.1;
      const xAnel = comAnel ? centroG * 0.098 + (k - 1) * 0.005 : x * 0.92;
      const fim = 1.15 + 0.03 * u * u + (sorteio() - 0.5) * 0.01;
      const camada = indice % 2 ? 0.005 : 0;
      const z = (xx, y) => Math.min(-0.098 + 0.02 * u * u, apoio.costas(xx, y) - 0.016) - camada;
      caminhos.push(caminho([
        naPeruca(az, 0.75, -0.01),
        naPeruca(az, 1.2, -0.004),
        naPeruca(az, 1.6, -0.001 + camada * 0.5),
        naPeruca(az, 2.0, -0.002 + camada * 0.5),
        V(xAnel, 1.415, Math.min(z(xAnel, 1.415), -0.112 + 0.045 * u * u)),
        V(x, 1.34, z(x, 1.34)),
        V(x * 1.03, 1.25, z(x, 1.25)),
        V(x * 1.05, fim, z(x, fim)),
      ]));
    }
    feixe(caminhos, V(centroG * 0.4, 0, -1).normalize(), {
      fisica: { rigidezRaiz: 0.6, rigidezPonta: 0.3, rigidezHorizontal: 0.9 },
      anel: comAnel ? { y: 1.415, raio: 0.015 } : null,
      liso: 0.07,
    });
  }

  /* Feixes da frente, presos junto ao queixo e abertos sobre o colar. */
  for (const s of [1, -1]) {
    const anel = V(s * 0.074, 1.408, 0.02);
    const fim = 1.262;
    const xEm = (y) => lerp(0.074, 0.082, smoothstep(anel.y - y, 0, anel.y - fim));
    const meiaEm = (y) => lerp(0.007, 0.019, clamp((anel.y - y) / (anel.y - fim), 0, 1) ** 0.8);
    /* Profundidade do eixo: passa por fora do corpo em toda a largura do feixe. */
    const alturas = [];
    const zs = [];
    for (let y = anel.y; y >= fim - 0.011; y -= 0.01) {
      let z = anel.z;
      for (let k = -1; k <= 1; k += 1) {
        const x = s * (xEm(y) + k * (meiaEm(y) + 0.004));
        z = Math.max(z, apoio.frente(x, y - 0.004) + 0.017);
      }
      alturas.push(y);
      zs.push(z);
    }
    /* Sobe a folga para cima, para o feixe cair numa curva suave. */
    for (let i = zs.length - 2; i > 0; i -= 1) zs[i] = Math.max(zs[i], zs[i + 1] - 0.011);
    for (let vez = 0; vez < 4; vez += 1) for (let i = 1; i < zs.length - 1; i += 1) zs[i] = Math.max(zs[i], (zs[i - 1] + zs[i + 1]) / 2);
    const zEm = (y) => {
      const f = clamp((anel.y - y) / 0.01, 0, zs.length - 1.0001);
      const i = Math.floor(f);
      return lerp(zs[i], zs[i + 1], f - i);
    };
    const tranca = (u, camada, ate) => {
      const az = s * lerp(1.95, 2.15, (u + 1) / 2);
      const controles = [
        naPeruca(az, 1.1, -0.012),
        naPeruca(az, 1.6, -0.008),
        V(s * (0.076 + u * 0.004), 1.47, -0.05 + u * 0.006),
        V(s * (0.077 + u * 0.005), 1.438, -0.008 + camada * 0.5),
        anel.clone().add(V(s * u * 0.006, 0, camada)),
      ];
      for (const t of [0.2, 0.4, 0.6, 0.8, 1]) {
        const y = lerp(anel.y, ate, t);
        controles.push(V(s * (xEm(y) + u * meiaEm(y)), y, zEm(y) + camada));
      }
      return caminho(controles, 72);
    };
    const n = 5;
    const caminhos = [];
    for (let k = 0; k < n; k += 1) caminhos.push(tranca((k / (n - 1)) * 2 - 1, k % 2 ? 0.004 : -0.003, fim + (sorteio() - 0.5) * 0.008));
    feixe(caminhos, V(s * 0.2, 0, 1).normalize(), {
      fisica: { rigidezRaiz: 0.7, rigidezPonta: 0.4, rigidezHorizontal: 0.9 },
      anel: { y: anel.y, raio: 0.0155 },
      solta: 1.45,
      liso: 0.04,
      raio: 0.0078,
      eixo: tranca(0, 0, fim),
    });
  }

  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [-0.05, 0.05].map((x) => ({ a: marcador(modelo.Spine2, x, 1.28, 0.0), b: marcador(modelo.Spine1, x, 1.1, 0.0), raio: 0.07 }));
  /* O busto segura as pontas dos feixes da frente. */
  for (const s of [1, -1]) {
    const z = apoio.frente(s * 0.07, 1.21) - 0.062;
    colisores.push({ a: marcador(modelo.Spine2, s * 0.06, 1.205, z), b: marcador(modelo.Spine2, s * 0.08, 1.205, z), raio: 0.07 });
  }

  const fixas = [calota(sorteio), ...mechasFixas(sorteio)];
  const cabelo = criarCabeloFisico({ cabeca: modelo.Head, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "trancas-egipcias";
  prenderAneis(base, cabelo, aneis);
  return assentarNoTronco(base, cabelo);
}

/** As tranças continuam apoiadas no tronco quando a cabeça inclina ou gira. */
function assentarNoTronco(base, cabelo) {
  const raiz = base.modelo.Head.getObjectByName("RaizCabelo");
  const tronco = base.modelo.Spine2;
  const pivos = [...raiz.children].map((filho) => {
    const pivo = new THREE.Bone();
    pivo.position.copy(filho.position);
    raiz.add(pivo);
    pivo.add(filho);
    filho.position.set(0, 0, 0);
    return { pivo, repouso: pivo.position.clone() };
  });
  const paraRaiz = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const alvo = new THREE.Vector3();
  const escala = new THREE.Vector3();
  const desvio = new THREE.Vector3();
  const atualizar = cabelo.atualizar;
  cabelo.atualizar = (dt) => {
    raiz.updateWorldMatrix(true, false);
    tronco.updateWorldMatrix(true, false);
    paraRaiz.copy(raiz.matrixWorld).invert().multiply(tronco.matrixWorld);
    paraRaiz.decompose(alvo, q, escala);
    q.slerp(IDENTIDADE, 0.1);
    for (const { pivo, repouso } of pivos) {
      desvio.copy(repouso).applyMatrix4(paraRaiz).sub(repouso).multiplyScalar(0.7).clampLength(0, 0.03);
      pivo.position.copy(repouso).add(desvio);
      pivo.quaternion.copy(q);
    }
    atualizar(dt);
  };
  return cabelo;
}

const IDENTIDADE = new THREE.Quaternion();

/** Anéis de ouro em volta dos feixes, presos ao osso da cadeia mais próximo. */
function prenderAneis(base, cabelo, aneis) {
  const raiz = base.modelo.Head.getObjectByName("RaizCabelo");
  const material = new THREE.MeshStandardMaterial({ color: 0xd8a84e, roughness: 0.34, metalness: 0.4, side: THREE.DoubleSide });
  base.disposaveis.push(material);
  const ossos = [];
  const geos = [];
  raiz.children.forEach((primeiro, i) => {
    const anel = aneis[i];
    if (!anel) return;
    const { pontos, y, raio, fora } = anel;
    const k = clamp(pontos.findIndex((p) => p.y <= y), 3, pontos.length - 4);
    const c = pontos[k];
    const dir = pontos[k + 3].clone().sub(pontos[k - 3]).normalize();
    let osso = primeiro;
    const pos = primeiro.position.clone();
    while (osso.children.length) {
      const prox = pos.clone().add(osso.children[0].position);
      if (prox.y < c.y) break;
      osso = osso.children[0];
      pos.copy(prox);
    }
    const indice = ossos.push(osso) - 1;
    const h = 0.013;
    const perfil = [[0.8, -h], [1.04, -h], [1.08, -h + 0.003], [1, -h + 0.005], [1, h - 0.005], [1.08, h - 0.003], [1.04, h], [0.8, h]]
      .map(([r, a]) => new THREE.Vector2(r * raio, a));
    const z = fora.clone().addScaledVector(dir, -fora.dot(dir)).normalize();
    const x = new THREE.Vector3().crossVectors(dir, z);
    const geo = new THREE.LatheGeometry(perfil, 16).scale(1.15, 1, 0.95).applyMatrix4(new THREE.Matrix4().makeBasis(x, dir, z).setPosition(c));
    geo.deleteAttribute("uv");
    const total = geo.attributes.position.count;
    const si = new Uint16Array(total * 4);
    const sw = new Float32Array(total * 4);
    for (let v = 0; v < total; v += 1) {
      si[v * 4] = indice;
      sw[v * 4] = 1;
    }
    geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    geos.push(geo);
  });
  const geo = juntar(geos);
  const malha = new THREE.SkinnedMesh(geo, material);
  malha.name = "aneis-trancas-egipcias";
  malha.frustumCulled = false;
  base.modelo.Head.add(malha);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(ossos);
  malha.bind(esqueleto);
  base.disposaveis.push(geo, esqueleto);
  cabelo.malhas.push(malha);
}
