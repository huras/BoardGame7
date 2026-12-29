/** Chifres, asas de morcego e cauda das demônias. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarCadeiaFisica } from "./cadeia-fisica.js";
import { criarSorteio } from "./geometria.js";
import { criarOssoMola } from "./osso-mola.js";
import { criarSuperficieCorpo, lerCorpo } from "./peca-vestida.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

/** Base de cada chifre, no alto da testa (lado esquerdo). */
export const RAIZ_CHIFRE = V(0.046, 1.6, 0.012);
/** Raiz de cada asa, sobre a omoplata (lado esquerdo). */
export const RAIZ_ASA = V(0.07, 1.255, -0.06);

/* ---------- geometria ---------- */

/** Malha indexada com cor por vértice e coordenadas de textura. */
function criarMalha() {
  const pos = [];
  const cor = [];
  const uv = [];
  const idx = [];
  const vertice = (p, c, u = 0, v = 0) => {
    pos.push(p.x, p.y, p.z);
    cor.push(c.r, c.g, c.b);
    uv.push(u, v);
    return pos.length / 3 - 1;
  };
  const tri = (a, b, c) => idx.push(a, b, c);
  const quad = (a, b, c, d) => idx.push(a, c, b, b, c, d);
  const ligar = (cima, baixo, fechado = true) => {
    const n = fechado ? cima.length : cima.length - 1;
    for (let k = 0; k < n; k += 1) {
      const m = (k + 1) % cima.length;
      quad(cima[k], cima[m], baixo[k], baixo[m]);
    }
  };
  const tampar = (anel, c, inverter) => {
    const centro = new THREE.Vector3();
    for (const i of anel) centro.add(V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
    const m = vertice(centro.divideScalar(anel.length), c);
    for (let k = 0; k < anel.length; k += 1) {
      const a = anel[k];
      const b = anel[(k + 1) % anel.length];
      if (inverter) tri(m, b, a);
      else tri(m, a, b);
    }
  };
  const geometria = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  return { vertice, tri, quad, ligar, tampar, geometria, total: () => pos.length / 3 };
}

/**
 * Tubo ao longo de pontos. `raio(t)` e `cor(t, a)` variam no comprimento.
 * `achatar` reduz a seção na direção `cima`.
 */
function tubo(malha, pontos, raio, cor, { lados = 10, achatar = 1, cima = V(0, 0, 1), relevo = null, aoAnel = null } = {}) {
  const n = pontos.length;
  let ref = cima.clone();
  let anterior = null;
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    const tg = pontos[Math.min(n - 1, i + 1)].clone().sub(pontos[Math.max(0, i - 1)]).normalize();
    if (Math.abs(ref.dot(tg)) > 0.97) ref = V(1, 0, 0);
    const u = ref.clone().addScaledVector(tg, -ref.dot(tg)).normalize();
    ref = u;
    const w = new THREE.Vector3().crossVectors(tg, u);
    const r = raio(t);
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const a = (k / lados) * VOLTA;
      const rr = r * (relevo ? relevo(t, a) : 1);
      const p = pontos[i].clone().addScaledVector(w, Math.cos(a) * rr).addScaledVector(u, Math.sin(a) * rr * achatar);
      anel.push(malha.vertice(p, cor(t, a), k / lados, t));
    }
    aoAnel?.(anel, t);
    if (anterior) malha.ligar(anterior, anel);
    else {
      malha.tampar(anel, cor(0, 0), false);
      aoAnel?.([malha.total() - 1], 0);
    }
    anterior = anel;
  }
  malha.tampar(anterior, cor(1, 0), true);
  aoAnel?.([malha.total() - 1], 1);
}

const curva = (pontos, passos) => new THREE.CatmullRomCurve3(pontos).getPoints(passos);

function peca(base, pai, geo, material, nome) {
  const m = new THREE.Mesh(geo, material);
  m.name = nome;
  m.castShadow = true;
  m.receiveShadow = true;
  pai.add(m);
  base.disposaveis.push(geo);
  return m;
}

/* ---------- chifres ---------- */

function chifre(lado, cores) {
  const malha = criarMalha();
  const r = RAIZ_CHIFRE;
  const pontos = curva([
    V(r.x * 0.85, r.y - 0.03, r.z - 0.006),
    V(r.x, r.y, r.z),
    V(r.x + 0.03, r.y + 0.035, r.z - 0.004),
    V(r.x + 0.052, r.y + 0.085, r.z - 0.012),
    V(r.x + 0.05, r.y + 0.14, r.z - 0.012),
    V(r.x + 0.032, r.y + 0.185, r.z - 0.002),
    V(r.x + 0.012, r.y + 0.215, r.z + 0.012),
  ], 120).map((p) => V(p.x * lado, p.y, p.z));
  const gomo = (t) => {
    const f = (t * 15) % 1;
    return Math.sin(f * Math.PI) ** 0.6;
  };
  const escuro = new THREE.Color(cores.chifre);
  const claro = new THREE.Color(cores.chifreClaro);
  tubo(
    malha,
    pontos,
    (t) => (0.029 * (1 - t) ** 0.8 + 0.0008) * (1 + 0.12 * gomo(t) * (1 - smoothstep(t, 0.75, 1))),
    (t) => escuro.clone().lerp(claro, 0.55 * gomo(t) * (1 - t * 0.6)),
    { lados: 14, achatar: 0.9 },
  );
  return malha.geometria();
}

/* ---------- asas ---------- */

function desenharMembrana() {
  const lado = 512;
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const sorteio = criarSorteio(23);
  ctx.fillStyle = "#e6e6e6";
  ctx.fillRect(0, 0, lado, lado);
  for (let i = 0; i < 220; i += 1) {
    const tom = Math.floor(170 + sorteio() * 85);
    ctx.fillStyle = `rgba(${tom},${tom},${tom},0.18)`;
    ctx.beginPath();
    ctx.ellipse(sorteio() * lado, sorteio() * lado, 10 + sorteio() * 40, 8 + sorteio() * 30, sorteio() * 3, 0, VOLTA);
    ctx.fill();
  }
  ctx.lineCap = "round";
  const veia = (x, y, ang, comp, larg, nivel) => {
    if (nivel > 4 || comp < 6) return;
    let px = x;
    let py = y;
    ctx.strokeStyle = `rgba(40,30,30,${0.55 - nivel * 0.07})`;
    ctx.lineWidth = larg;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let k = 0; k < 6; k += 1) {
      ang += (sorteio() - 0.5) * 0.5;
      px += Math.cos(ang) * (comp / 6);
      py += Math.sin(ang) * (comp / 6);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    veia(px, py, ang - 0.45 - sorteio() * 0.3, comp * 0.65, larg * 0.65, nivel + 1);
    veia(px, py, ang + 0.4 + sorteio() * 0.3, comp * 0.6, larg * 0.6, nivel + 1);
  };
  for (let i = 0; i < 9; i += 1) veia(sorteio() * lado, 0, Math.PI / 2 + (sorteio() - 0.5), 90 + sorteio() * 60, 4, 0);
  for (let i = 0; i < 6; i += 1) veia(0, sorteio() * lado, (sorteio() - 0.5) * 1.2, 80 + sorteio() * 50, 3, 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Ângulo com que cada asa se abre para trás. */
const ABERTURA_ASA = 0.62;

function asa(lado, cores) {
  const ossos = criarMalha();
  const membrana = criarMalha();
  const fora = V(Math.cos(ABERTURA_ASA) * lado, 0, -Math.sin(ABERTURA_ASA));
  const frente = V(Math.sin(ABERTURA_ASA) * lado, 0, Math.cos(ABERTURA_ASA));
  /* Ponto no plano da asa: u para fora, v para cima, w para a frente. */
  const P = (u, v, w = 0) => new THREE.Vector3().addScaledVector(fora, u).addScaledVector(frente, w).add(V(0, v, 0));

  const raiz = P(-0.01, 0, 0.01);
  const cotovelo = P(0.12, 0.07, -0.03);
  const punho = P(0.25, 0.25, -0.02);
  const dedos = [
    P(0.5, 0.12, -0.06),
    P(0.5, -0.16, -0.07),
    P(0.4, -0.38, -0.06),
    P(0.24, -0.42, -0.04),
  ];
  const baixo = P(0.0, -0.13, 0.0);

  const osso = new THREE.Color(cores.ossoAsa);
  const ossoClaro = new THREE.Color(cores.ossoAsa).lerp(new THREE.Color(cores.chifreClaro), 0.5);
  const corOsso = (t) => osso.clone().lerp(ossoClaro, 0.3 + 0.3 * Math.sin(t * 30));

  tubo(ossos, curva([raiz, cotovelo, P(0.2, 0.17, -0.03), punho], 24), (t) => lerp(0.022, 0.012, t) * (1 + 0.25 * Math.exp(-(((t - 0.4) / 0.08) ** 2))), corOsso, { lados: 10 });
  /* Junta do punho e garra em gancho. */
  tubo(ossos, curva([P(0.235, 0.22, -0.02), punho, P(0.262, 0.275, -0.02)], 6), (t) => 0.016 * Math.sin(Math.PI * (0.15 + t * 0.7)), corOsso);
  tubo(ossos, curva([punho, P(0.27, 0.3, -0.01), P(0.3, 0.33, 0), P(0.335, 0.325, 0.01), P(0.35, 0.3, 0.015)], 16), (t) => 0.011 * (1 - t) + 0.0008, corOsso, { lados: 8 });

  const caminhos = dedos.map((fim, i) => {
    const meio = punho.clone().lerp(fim, 0.5).add(V(0, 0.03 - i * 0.006, 0)).addScaledVector(frente, -0.015);
    const pts = curva([punho, meio, fim], 20);
    tubo(ossos, pts, (t) => lerp(0.0085, 0.0012, t ** 0.8), corOsso, { lados: 7 });
    return pts;
  });
  /* Borda interna da membrana, do punho até as costas. */
  const interna = curva([punho, P(0.2, 0.17, -0.03), cotovelo, P(0.05, 0.02, -0.01), raiz, baixo], 20);

  const corM = new THREE.Color(cores.membrana);
  const corEscura = corM.clone().multiplyScalar(0.45);
  const painel = (a, b, recuo) => {
    const colunas = 12;
    const linhas = a.length - 1;
    let anterior = null;
    for (let j = 0; j <= linhas; j += 1) {
      const t = j / linhas;
      const linha = [];
      for (let i = 0; i <= colunas; i += 1) {
        const s = i / colunas;
        /* A borda de baixo entra em arco entre os dedos. */
        const arco = Math.sin(s * Math.PI);
        const tt = t * (1 - recuo * arco);
        const k = tt * linhas;
        const k0 = Math.min(linhas - 1, Math.floor(k));
        const f = k - k0;
        const pa = a[k0].clone().lerp(a[k0 + 1], f);
        const pb = b[k0].clone().lerp(b[k0 + 1], f);
        const p = pa.lerp(pb, s).addScaledVector(frente, -0.018 * arco * Math.sin(t * Math.PI));
        const tom = corEscura.clone().lerp(corM, smoothstep(arco, 0, 0.6) * smoothstep(t, 0, 0.25));
        tom.multiplyScalar(lerp(1, 0.7, smoothstep(t, 0.85, 1)));
        const u = p.dot(fora) * 2.2;
        const v = p.y * 2.2;
        linha.push(membrana.vertice(p, tom, u, v));
      }
      if (anterior) membrana.ligar(anterior, linha, false);
      anterior = linha;
    }
  };
  for (let i = 0; i < caminhos.length - 1; i += 1) painel(caminhos[i], caminhos[i + 1], 0.16);
  painel(caminhos[caminhos.length - 1], interna, 0.12);
  return { ossos: ossos.geometria(), membrana: membrana.geometria() };
}

/* ---------- cauda ---------- */

const NOS_CAUDA = 10;

function criarCauda(base, corpo, cores, material) {
  const costas = criarSuperficieCorpo(corpo, (p, w) => p.y > 0.8 && p.y < 1.05 && corpo.pesoDe(w, (n) => /Arm|Hand/.test(n)) === 0);
  const y0 = 0.935;
  const toque = costas.tocar(V(0, y0, -1), V(0, 0, 1));
  const z0 = toque ? toque.ponto.z : -0.11;
  const caminho = new THREE.CatmullRomCurve3([
    V(0, y0 + 0.005, z0 + 0.02),
    V(0, y0 - 0.01, z0 - 0.06),
    V(0, y0 - 0.07, z0 - 0.15),
    V(0.01, y0 - 0.2, z0 - 0.22),
    V(0.03, y0 - 0.38, z0 - 0.25),
    V(0.07, y0 - 0.55, z0 - 0.27),
    V(0.13, y0 - 0.66, z0 - 0.3),
    V(0.2, y0 - 0.7, z0 - 0.32),
    V(0.26, y0 - 0.68, z0 - 0.32),
  ]);
  const passos = 110;
  const pontos = caminho.getSpacedPoints(passos);
  const comprimento = caminho.getLength();
  const passo = comprimento / NOS_CAUDA;

  const raiz = new THREE.Group();
  raiz.name = "raiz-cauda-demonia";
  base.modelo.Hips.add(raiz);
  const ossos = [];
  let pai = raiz;
  let anterior = new THREE.Vector3();
  for (let k = 0; k < NOS_CAUDA; k += 1) {
    const p = caminho.getPointAt(k / NOS_CAUDA);
    const osso = new THREE.Bone();
    osso.name = `cauda-demonia-${k}`;
    osso.position.copy(p).sub(anterior);
    pai.add(osso);
    ossos.push(osso);
    pai = osso;
    anterior = p;
  }

  const malha = criarMalha();
  const aoLongo = [];
  const escuro = new THREE.Color(cores.cauda);
  const claro = new THREE.Color(cores.caudaClara);
  const escama = (t, a) => {
    const linha = Math.floor(t * 60);
    const f = (t * 60) % 1;
    const g = ((a / VOLTA) * 8 + (linha % 2) * 0.5) % 1;
    return Math.sin(f * Math.PI) * Math.sin(g * Math.PI);
  };
  const fimTubo = 0.9;
  const corpoTubo = pontos.slice(0, Math.round(passos * fimTubo) + 1);
  tubo(
    malha,
    corpoTubo,
    (t) => lerp(0.022, 0.006, t ** 0.9),
    (t, a) => escuro.clone().lerp(claro, 0.45 * escama(t, a) + 0.15 * Math.max(0, Math.sin(a))),
    {
      lados: 16,
      cima: V(0, 1, 0),
      relevo: (t, a) => 1 + 0.05 * escama(t, a),
      aoAnel: (anel, t) => { for (const i of anel) aoLongo[i] = t * fimTubo; },
    },
  );

  /* Ponta em forma de espada. */
  const inicio = caminho.getPointAt(fimTubo - 0.01);
  const fim = caminho.getPointAt(1);
  const dir = fim.clone().sub(inicio).normalize();
  const lado = new THREE.Vector3().crossVectors(dir, V(0, 0, 1)).normalize();
  const normal = new THREE.Vector3().crossVectors(lado, dir).normalize();
  const comp = 0.12;
  const perfil = [[0, 0.006], [0.12, 0.012], [0.22, 0.034], [0.3, 0.036], [0.5, 0.026], [0.75, 0.013], [1, 0.0008]];
  let anelAnterior = null;
  const aneis = [];
  for (let i = 0; i < perfil.length - 1; i += 1) {
    for (let s = 0; s < 4; s += 1) {
      const f = s / 4;
      aneis.push([lerp(perfil[i][0], perfil[i + 1][0], f), lerp(perfil[i][1], perfil[i + 1][1], f)]);
    }
  }
  aneis.push(perfil[perfil.length - 1]);
  for (const [t, largura] of aneis) {
    const c = inicio.clone().addScaledVector(dir, t * comp);
    const esp = Math.max(0.0006, 0.007 * (1 - t * 0.85));
    const anel = [[1, 0], [0.4, 0.7], [0, 1], [-0.4, 0.7], [-1, 0], [-0.4, -0.7], [0, -1], [0.4, -0.7]].map(([l, n]) => {
      const p = c.clone().addScaledVector(lado, l * largura).addScaledVector(normal, n * esp);
      /* As farpas da espada voltam para trás. */
      if (t > 0.15 && t < 0.4) p.addScaledVector(dir, -0.018 * Math.abs(l) * Math.sin(((t - 0.15) / 0.25) * Math.PI));
      const i = malha.vertice(p, escuro.clone().lerp(claro, 0.2 + 0.3 * Math.abs(n)), l, t);
      aoLongo[i] = clamp(fimTubo + t * (1 - fimTubo), 0, 1);
      return i;
    });
    if (anelAnterior) malha.ligar(anelAnterior, anel);
    anelAnterior = anel;
  }

  const geo = malha.geometria();
  const total = geo.attributes.position.count;
  const si = new Uint16Array(total * 4);
  const sw = new Float32Array(total * 4);
  for (let i = 0; i < total; i += 1) {
    const u = (aoLongo[i] ?? 1) * NOS_CAUDA;
    const k = Math.min(NOS_CAUDA - 1, Math.floor(u));
    const f = u - k;
    const prox = k < NOS_CAUDA - 1 ? 0.5 * smoothstep(f, 0.6, 1) : 0;
    const ant = k > 0 ? 0.5 * (1 - smoothstep(f, 0, 0.4)) : 0;
    si.set([k, Math.min(k + 1, NOS_CAUDA - 1), Math.max(k - 1, 0), 0], i * 4);
    sw.set([1 - prox - ant, prox, ant, 0], i * 4);
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));

  const cauda = new THREE.SkinnedMesh(geo, material);
  cauda.name = "cauda-demonia";
  cauda.castShadow = true;
  cauda.receiveShadow = true;
  cauda.frustumCulled = false;
  raiz.add(cauda);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(ossos);
  cauda.bind(esqueleto);
  base.disposaveis.push(geo, esqueleto);

  const { articulacoes } = base;
  const colisores = [];
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}UpLeg`], b: articulacoes[`${l}Leg`], raio: 0.1 });
    colisores.push({ a: articulacoes[`${l}Leg`], b: articulacoes[`${l}Foot`], raio: 0.07 });
  }
  const cadeia = criarCadeiaFisica(ossos, {
    comprimentoPonta: passo,
    gravidade: V(0, -3, 0),
    amortecimento: 0.9,
    rigidezRaiz: 0.5,
    rigidezPonta: 0.16,
    rigidezHorizontal: 0.75,
    colisores,
    colidirDesde: 3,
    pose: (i, n, tempo) => ({
      curva: 0.012 * Math.sin(tempo * 1.3 - i * 0.4),
      balanco: 0.05 * (i / n) * Math.sin(tempo * 1.8 - i * 0.5),
    }),
  });
  const empurrao = new THREE.Vector3();
  return {
    malha: cauda,
    atualizar: (dt) => cadeia.atualizar(dt),
    empurrar(deltaV) {
      const { particulas } = cadeia;
      for (let i = 1; i < particulas.length; i += 1) {
        particulas[i].add(empurrao.copy(deltaV).multiplyScalar((1 / 60) * (i / (particulas.length - 1))));
      }
    },
  };
}

/* ---------- montagem ---------- */

/**
 * Chifres na cabeça, asas nas costas e cauda no quadril.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @param {{ chifre: number, chifreClaro: number, ossoAsa: number, membrana: number, cauda: number, caudaClara: number }} cores
 */
export function criarApendicesDemonia(base, malhaCorpo, cores) {
  base.grupo.updateMatrixWorld(true);
  const corpo = lerCorpo(malhaCorpo, base);
  const tex = desenharMembrana();
  const matChifre = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15, side: THREE.DoubleSide });
  const matOsso = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide });
  const matMembrana = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.65, side: THREE.DoubleSide });
  const matCauda = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.1, side: THREE.DoubleSide });
  base.disposaveis.push(tex, matChifre, matOsso, matMembrana, matCauda);

  const partes = [chifre(1, cores), chifre(-1, cores)];
  const chifres = mergeGeometries(partes);
  for (const g of partes) g.dispose();
  peca(base, base.modelo.Head, chifres, matChifre, "chifres");

  const costas = criarSuperficieCorpo(corpo, (p, w) => p.y > 1.15 && p.y < 1.35 && corpo.pesoDe(w, (n) => /Arm|Hand/.test(n)) < 0.5);
  const asas = [];
  for (const lado of [1, -1]) {
    const toque = costas.tocar(V(RAIZ_ASA.x * lado, RAIZ_ASA.y, -1), V(0, 0, 1));
    const balanco = new THREE.Group();
    balanco.name = lado > 0 ? "asa-esquerda" : "asa-direita";
    balanco.position.set(RAIZ_ASA.x * lado, RAIZ_ASA.y, toque ? toque.ponto.z + 0.008 : RAIZ_ASA.z);
    base.modelo.Spine2.add(balanco);
    const mola = new THREE.Group();
    balanco.add(mola);
    const { ossos, membrana } = asa(lado, cores);
    peca(base, mola, ossos, matOsso, "ossos-asa");
    peca(base, mola, membrana, matMembrana, "membrana-asa");
    const centro = V(Math.cos(ABERTURA_ASA) * lado * 0.3, -0.05, -Math.sin(ABERTURA_ASA) * 0.3);
    base.grupo.updateMatrixWorld(true);
    const fisica = criarOssoMola(mola, {
      centroLocal: centro,
      frequencia: 2.2,
      amortecimento: 0.45,
      rigidez: { lado: 1, vertical: 1, frente: 1 },
      limite: { lado: 0.12, cima: 0.18, baixo: 0.18, frente: 0.15, tras: 0.15 },
      gravidade: 0.1,
      estica: 0,
    });
    asas.push({ lado, balanco, fisica });
  }

  const cauda = criarCauda(base, corpo, cores, matCauda);
  let tempo = 0;
  const asasFisica = {
    atualizar(dt) {
      tempo += dt;
      for (const { lado, balanco, fisica } of asas) {
        const s = Math.sin(tempo * 1.6);
        balanco.rotation.set(0, lado * 0.05 * s, lado * 0.035 * Math.sin(tempo * 1.6 + 0.8));
        fisica.atualizar(dt);
      }
    },
    empurrar(deltaV) {
      for (const { fisica } of asas) fisica.empurrar(deltaV);
    },
  };
  return { asas: asasFisica, cauda };
}
