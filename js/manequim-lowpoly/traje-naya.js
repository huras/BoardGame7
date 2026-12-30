/**
 * Traje de juta da Naya: faixa sem alças amarrada nas costas, duas tiras descendo pela frente do
 * tronco e um cinto de corda torcida baixo no quadril, com panos compridos na frente e atrás.
 */
import * as THREE from "three";
import { pesosDoTronco } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { misturarPesos } from "./peca-vestida.js";
import { centroEnv, coberturaDaPele, criarContextoRoupa, ehBraco, pano, pesosDaSaia, vestirItens } from "./roupas-planetas.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";
import { tubo } from "./traje-ossos.js";
import { amostrar } from "./traje-princesa-lilas.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

/* ---------- tecido de juta ---------- */

const LADO_TRAMA = 256;
const FIOS_TRAMA = 32;

/** Trama grossa de juta em textura repetível: cor e relevo dos fios cruzados. */
export function criarTexturasJuta() {
  const sorteio = criarSorteio(91);
  const n = LADO_TRAMA;
  const passo = n / FIOS_TRAMA;
  const fiosU = Array.from({ length: FIOS_TRAMA }, () => ({ tom: 0.9 + sorteio() * 0.18, grossura: 0.86 + sorteio() * 0.14, fase: sorteio() * VOLTA }));
  const fiosV = Array.from({ length: FIOS_TRAMA }, () => ({ tom: 0.9 + sorteio() * 0.18, grossura: 0.86 + sorteio() * 0.14, fase: sorteio() * VOLTA }));
  const altura = new Float32Array(n * n);
  const cor = new Uint8Array(n * n * 4);
  const base = new THREE.Color(0x7a5c42);
  const escura = new THREE.Color(0x34241a);
  const c = new THREE.Color();
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const i = Math.floor(x / passo);
      const j = Math.floor(y / passo);
      const u = (x % passo) / passo;
      const v = (y % passo) / passo;
      const fu = fiosU[i];
      const fv = fiosV[j];
      /* Ondulação periódica de cada fio. */
      const du = Math.sin((y / n) * VOLTA * 3 + fu.fase) * 0.06;
      const dv = Math.sin((x / n) * VOLTA * 2 + fv.fase) * 0.06;
      const perfilU = Math.max(0, 1 - ((u - 0.5 + du) / (0.5 * fu.grossura)) ** 2);
      const perfilV = Math.max(0, 1 - ((v - 0.5 + dv) / (0.5 * fv.grossura)) ** 2);
      const sobre = (i + j) % 2 === 0;
      const sobeU = 0.5 + 0.5 * Math.sin(v * Math.PI) * (sobre ? 1 : -1);
      const sobeV = 0.5 + 0.5 * Math.sin(u * Math.PI) * (sobre ? -1 : 1);
      const hu = Math.sqrt(perfilU) * (0.35 + 0.65 * sobeU);
      const hv = Math.sqrt(perfilV) * (0.35 + 0.65 * sobeV);
      const h = Math.max(hu, hv);
      const fibra = hu > hv ? Math.sin(x * 2.1 + fu.fase) : Math.sin(y * 2.3 + fv.fase);
      const k = y * n + x;
      altura[k] = h + fibra * 0.04 * h;
      const no = 0.9 + 0.2 * Math.sin(((i * 12.9898 + j * 78.233) % 6.28) * 3.1);
      const tom = (hu > hv ? fu.tom : fv.tom) * no * (0.94 + 0.06 * fibra) * (0.94 + sorteio() * 0.12);
      c.copy(escura).lerp(base, smoothstep(h, 0.05, 0.75)).multiplyScalar(tom);
      c.convertLinearToSRGB();
      cor[k * 4] = clamp(c.r * 255, 0, 255);
      cor[k * 4 + 1] = clamp(c.g * 255, 0, 255);
      cor[k * 4 + 2] = clamp(c.b * 255, 0, 255);
      cor[k * 4 + 3] = 255;
    }
  }
  const normal = new Uint8Array(n * n * 4);
  const em = (x, y) => altura[((y + n) % n) * n + ((x + n) % n)];
  const d = new THREE.Vector3();
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      d.set((em(x - 1, y) - em(x + 1, y)) * 2.4, (em(x, y - 1) - em(x, y + 1)) * 2.4, 1).normalize();
      const k = (y * n + x) * 4;
      normal[k] = (d.x * 0.5 + 0.5) * 255;
      normal[k + 1] = (d.y * 0.5 + 0.5) * 255;
      normal[k + 2] = (d.z * 0.5 + 0.5) * 255;
      normal[k + 3] = 255;
    }
  }
  const textura = (dados, srgb) => {
    const t = new THREE.DataTexture(dados, n, n, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { cor: textura(cor, true), normal: textura(normal, false) };
}

/** Material de juta projetado em três eixos sobre a posição de repouso da peça. */
function criarJuta(texturas, { tinta = 0xffffff, escala = 9, relevo = 0.9 } = {}) {
  const material = new THREE.MeshStandardMaterial({ color: tinta, vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide });
  const uniformes = {
    uJutaCor: { value: texturas.cor },
    uJutaNormal: { value: texturas.normal },
    uJutaEscala: { value: escala },
    uJutaRelevo: { value: relevo },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vJuta;\nvarying vec3 vJutaNormal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvJuta = position;\nvJutaNormal = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vJuta;
varying vec3 vJutaNormal;
uniform sampler2D uJutaCor;
uniform sampler2D uJutaNormal;
uniform float uJutaEscala;
uniform float uJutaRelevo;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
vec3 pesoJuta = pow( abs( normalize( vJutaNormal ) ), vec3( 4.0 ) );
pesoJuta /= pesoJuta.x + pesoJuta.y + pesoJuta.z;
vec3 pj = vJuta * uJutaEscala;
vec3 trama = texture2D( uJutaCor, pj.zy ).rgb * pesoJuta.x + texture2D( uJutaCor, pj.xz ).rgb * pesoJuta.y + texture2D( uJutaCor, pj.xy ).rgb * pesoJuta.z;
float mancha = 0.5 + 0.25 * sin( vJuta.x * 37.0 + sin( vJuta.y * 21.0 ) * 2.0 ) + 0.25 * sin( vJuta.y * 29.0 + vJuta.z * 31.0 + sin( vJuta.x * 17.0 ) );
diffuseColor.rgb *= trama * ( 0.82 + mancha * 0.3 );`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
vec2 nj = ( texture2D( uJutaNormal, pj.zy ).xy * pesoJuta.x + texture2D( uJutaNormal, pj.xz ).xy * pesoJuta.y + texture2D( uJutaNormal, pj.xy ).xy * pesoJuta.z ) * 2.0 - 1.0;
vec3 tj = normalize( cross( normal, vec3( 0.0, 1.0, 0.001 ) ) );
vec3 bj = cross( normal, tj );
normal = normalize( normal + ( tj * nj.x + bj * nj.y ) * uJutaRelevo );`);
  };
  material.customProgramCacheKey = () => "juta-naya";
  return material;
}

/* ---------- ferramentas ---------- */

/** Fios soltos saindo de uma borda desfiada. */
function desfiar(peca, borda, fora, sorteio, { comprimento = 0.008, densidade = 1 } = {}) {
  for (let i = 0; i < borda.length - 1; i += 1) {
    const a = borda[i];
    const b = borda[i + 1];
    const passos = Math.max(1, Math.round((a.p.distanceTo(b.p) / 0.005) * densidade));
    for (let k = 0; k < passos; k += 1) {
      if (sorteio() < 0.35) continue;
      const t = (k + sorteio()) / passos;
      const p = a.p.clone().lerp(b.p, t);
      const n = a.normal.clone().lerp(b.normal, t).normalize();
      const d = fora(a, b, p).clone().normalize();
      const tangente = b.p.clone().sub(a.p).normalize();
      d.addScaledVector(tangente, (sorteio() - 0.5) * 1.6).add(V(0, -0.35, 0)).addScaledVector(n, 0.1 + sorteio() * 0.3).normalize();
      const l = comprimento * (0.25 + sorteio() ** 2 * 1.4);
      const lado = new THREE.Vector3().crossVectors(d, n);
      if (lado.lengthSq() < 1e-6) lado.set(1, 0, 0);
      lado.normalize().multiplyScalar(0.0006);
      const tom = 0.9 + sorteio() * 0.35;
      const raiz = p.clone().addScaledVector(d, -0.0015);
      const meio = p.clone().addScaledVector(d, l * 0.55).addScaledVector(lado, (sorteio() - 0.5) * 2);
      const fim = p.clone().addScaledVector(d, l).addScaledVector(lado, (sorteio() - 0.5) * 4);
      const v0 = peca.vertice(raiz.clone().add(lado), a.pesos, tom);
      const v1 = peca.vertice(raiz.clone().sub(lado), a.pesos, tom);
      const v2 = peca.vertice(meio.clone().addScaledVector(lado, 0.8), a.pesos, tom);
      const v3 = peca.vertice(meio.clone().addScaledVector(lado, -0.8), a.pesos, tom);
      const v4 = peca.vertice(fim, a.pesos, tom * 1.1);
      peca.tri(v0, v1, v2);
      peca.tri(v1, v3, v2);
      peca.tri(v2, v3, v4);
    }
  }
}

/** Desfia as laterais e a barra de um painel. */
function desfiarPainel(peca, grade, sorteio, opcoes = {}) {
  const linhas = grade.length - 1;
  const colunas = grade[0].length - 1;
  const esquerda = grade.map((l) => l[0]);
  const direita = grade.map((l) => l[colunas]);
  const indice = new Map(grade.map((l, j) => [l[0], j]));
  const indiceD = new Map(grade.map((l, j) => [l[colunas], j]));
  const indiceB = new Map(grade[linhas].map((c, i) => [c, i]));
  desfiar(peca, esquerda, (a) => a.p.clone().sub(grade[indice.get(a)][1].p), sorteio, opcoes);
  desfiar(peca, direita, (a) => a.p.clone().sub(grade[indiceD.get(a)][colunas - 1].p), sorteio, opcoes);
  desfiar(peca, grade[linhas], (a) => a.p.clone().sub(grade[linhas - 1][indiceB.get(a)].p), sorteio, { ...opcoes, comprimento: (opcoes.comprimento ?? 0.008) * 1.6 });
}

/** Corda de três pernas torcidas ao longo de um caminho { p, normal, pesos }. */
function cordaTorcida(peca, caminho, raio, { fechada = false, voltas = 0.03 } = {}) {
  const n = caminho.length;
  const arcos = [0];
  for (let i = 1; i < n; i += 1) arcos.push(arcos[i - 1] + caminho[i].p.distanceTo(caminho[i - 1].p));
  const total = arcos[n - 1] + (fechada ? caminho[n - 1].p.distanceTo(caminho[0].p) : 0);
  const giros = Math.max(1, Math.round(total / voltas));
  for (let perna = 0; perna < 3; perna += 1) {
    const pts = caminho.map((c, i) => {
      const a = caminho[fechada ? (i - 1 + n) % n : Math.max(0, i - 1)].p;
      const b = caminho[fechada ? (i + 1) % n : Math.min(n - 1, i + 1)].p;
      const tg = b.clone().sub(a).normalize();
      const u = c.normal.clone().addScaledVector(tg, -c.normal.dot(tg)).normalize();
      const w = new THREE.Vector3().crossVectors(tg, u);
      const ang = (arcos[i] / total) * giros * VOLTA + (perna / 3) * VOLTA;
      return c.p.clone().addScaledVector(u, Math.cos(ang) * raio * 0.5).addScaledVector(w, Math.sin(ang) * raio * 0.5);
    });
    tubo(peca, pts, raio * 0.58, (i) => caminho[i].pesos, { lados: 5, fechado: fechada, tom: 0.9 + perna * 0.08 });
  }
}

/** Painel plano pendurado, medido em X e Y, com a profundidade tirada de `fundo(x, y)`. */
function painelPlano(peca, { colunas = 10, linhas = 30, x0, x1, y0, y1, fundo, sentido, pesar, sorteio, barra = 0.02, dobra = 0.003 }) {
  const serrilha = Array.from({ length: colunas + 1 }, () => sorteio());
  const fase = sorteio() * VOLTA;
  const grade = amostrar(colunas, linhas, (u, v) => {
    const i = Math.round(u * colunas);
    const fim = y1 + (serrilha[i] - 0.5) * barra + Math.sin(u * 7 + fase) * barra * 0.4;
    const y = lerp(y0, fim, v);
    const borda = (u === 0 || u === 1) ? (sorteio() - 0.5) * 0.0025 : 0;
    const xa = x0(v);
    const xb = x1(v);
    const x = lerp(xa, xb, u) + borda;
    const onda = Math.sin(u * Math.PI * 3 + v * 4 + fase) * dobra * smoothstep(v, 0.05, 0.5);
    const z = fundo(x, y) + sentido * (onda + dobra * 0.5);
    const p = V(x, y, z);
    return { p, normal: V(x * 2, 0, sentido).normalize(), pesos: pesar(p) };
  });
  pano(peca, grade, { espessura: 0.003, tom: (u, v) => 0.9 + 0.1 * Math.sin(u * Math.PI * 3 + v * 4 + fase) - 0.08 * smoothstep(v, 0.8, 1) });
  return grade;
}

/** Profundidade de um pano que cai reto a partir de uma altura, sem entrar no corpo. */
function quedaPlana(ctx, sentido, { x0 = -0.16, x1 = 0.16, topo, base, folga, recuo = 0.0006, solto = 0 }) {
  const nx = 32;
  const passo = 0.01;
  const ny = Math.ceil((topo - base) / passo);
  const tabela = [];
  for (let j = 0; j <= ny; j += 1) {
    const y = topo - j * passo;
    const cz = centroEnv(y);
    /* Contorno da envoltória desse lado, ordenado em x. */
    const contorno = [];
    for (let k = -32; k <= 32; k += 1) {
      const a = (sentido > 0 ? 0 : Math.PI) + (k / 32) * 1.55;
      const r = ctx.raio(y, a);
      contorno.push([Math.sin(a) * r, sentido * (cz + Math.cos(a) * r)]);
    }
    contorno.sort((p, q) => p[0] - q[0]);
    const linha = [];
    for (let i = 0; i <= nx; i += 1) {
      const x = lerp(x0, x1, i / nx);
      let k = 1;
      while (k < contorno.length - 1 && contorno[k][0] < x) k += 1;
      const [xa, za] = contorno[k - 1];
      const [xb, zb] = contorno[k];
      let z = lerp(za, zb, clamp((x - xa) / Math.max(1e-6, xb - xa), 0, 1));
      if (j > 0) z = Math.max(z, tabela[j - 1][i] - recuo);
      linha.push(z);
    }
    tabela.push(linha);
  }
  for (let vez = 0; vez < 4; vez += 1) {
    for (let j = 0; j <= ny; j += 1) {
      for (let i = 1; i < nx; i += 1) tabela[j][i] = Math.max(tabela[j][i], (tabela[j][i - 1] + tabela[j][i + 1]) / 2);
    }
  }
  return (x, y) => {
    const fx = clamp((x - x0) / (x1 - x0), 0, 1) * nx;
    const fy = clamp((topo - y) / passo, 0, ny);
    const i = Math.min(nx - 1, Math.floor(fx));
    const j = Math.min(ny - 1, Math.floor(fy));
    const tx = fx - i;
    const ty = fy - j;
    const z = lerp(lerp(tabela[j][i], tabela[j][i + 1], tx), lerp(tabela[j + 1][i], tabela[j + 1][i + 1], tx), ty);
    return sentido * (z + folga + solto * smoothstep(topo - y, 0.05, 0.3));
  };
}

/* ---------- montagem ---------- */

/**
 * Veste a Naya.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 */
export function criarTrajeNaya(base, malhaCorpo) {
  const ctx = criarContextoRoupa(base, malhaCorpo);
  const sorteio = criarSorteio(57);
  const texturas = criarTexturasJuta();
  base.disposaveis.push(texturas.cor, texturas.normal);
  const materiais = {
    juta: criarJuta(texturas),
    corda: criarJuta(texturas, { tinta: 0xe6d2bc, escala: 20, relevo: 0.6 }),
    forro: criarJuta(texturas, { tinta: 0xb8a898 }),
  };
  const cobertura = {};
  const seio = ctx.seio;
  const pesarTronco = (p) => ctx.corpo.porNome(pesosDoTronco(p));

  /* Faixa do peito: mais alta na frente e mais baixa nas costas. */
  const atras = (a) => smoothstep(-Math.cos(a), -0.7, 0.3);
  const topoFaixa = (a) => lerp(seio.y + 0.058, seio.y - 0.005, atras(a)) - 0.012 * Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a))) ** 2) / 0.05);
  const baseFaixa = (a) => lerp(seio.y - 0.075, seio.y - 0.115, atras(a));
  const faixaSup = ctx.emVolta(ctx.solta(0.012, seio.y + 0.01), (a, y, p) => misturarPesos(ctx.pesosEnv(y, a), pesarTronco(p), 0.5));

  /* Cinto: baixo na frente e mais alto nos quadris. */
  const cintoY = (a) => {
    const c = Math.cos(a);
    const frente = Math.max(0, c);
    const costas = Math.max(0, -c);
    return 0.955 - 0.075 * frente ** 1.6 - 0.035 * costas ** 1.4;
  };

  const malhas = vestirItens(ctx, materiais, [
    ["top-naya", (it) => {
      const lados = 96;
      const linhas = 14;
      const irregular = Array.from({ length: lados }, () => sorteio());
      const grade = amostrar(lados, linhas, (u, v) => {
        const a = u * VOLTA;
        const r = irregular[Math.round(u * lados) % lados] - 0.5;
        const y = lerp(topoFaixa(a) + r * 0.004, baseFaixa(a) + r * 0.004, v);
        const ruga = 0.0012 * Math.sin(a * 9 + v * 5) * Math.sin(v * Math.PI);
        const c = faixaSup(a, y, 0.0065 + Math.max(0, ruga));
        /* A borda de baixo assenta na pele sob o busto. */
        const justo = ctx.raio(y, a) + 0.006;
        const cz = centroEnv(y);
        const atual = Math.hypot(c.p.x, c.p.z - cz);
        const r2 = lerp(atual, justo, smoothstep(v, 0.7, 1) * 0.8);
        c.p.set(c.normal.x * r2, y, cz + c.normal.z * r2);
        return c;
      }, true);
      pano(it.juta, grade, { fechada: true, espessura: 0.004, tom: (u, v) => 0.92 + 0.08 * Math.sin(u * VOLTA * 9 + v * 5) });
      const laco = (l) => [...l, l[0]];
      desfiar(it.juta, laco(grade[0]), () => V(0, 1, 0), sorteio, { comprimento: 0.006, densidade: 0.7 });
      desfiar(it.juta, laco(grade[linhas]), () => V(0, -1, 0), sorteio, { comprimento: 0.006, densidade: 0.7 });

      /* Duas tiras descendo pela frente até passar sob o cinto. */
      const inicio = baseFaixa(0) + 0.02;
      const fimTira = cintoY(0) - 0.03;
      const fundo = quedaPlana(ctx, 1, { x0: -0.1, x1: 0.1, topo: inicio, base: fimTira - 0.02, folga: 0.005, recuo: 0.014 });
      for (const s of [1, -1]) {
        const tira = painelPlano(it.juta, {
          colunas: 8, linhas: 26,
          x0: (v) => s * lerp(0.004, 0.008, v),
          x1: (v) => s * lerp(0.068, 0.058, v),
          y0: inicio, y1: fimTira, fundo: (x, y) => fundo(x, y) - 0.004 * smoothstep(y, inicio - 0.04, inicio), sentido: 1, pesar: pesarTronco, sorteio, barra: 0.006, dobra: 0.002,
        });
        desfiarPainel(it.juta, tira, sorteio, { comprimento: 0.006, densidade: 0.8 });
      }

      /* Amarração nas costas. */
      const yNo = baseFaixa(Math.PI) + 0.012;
      const sup = ctx.emVolta(ctx.justo, (a, y, p) => pesarTronco(p));
      const no = sup(Math.PI, yNo, 0.012);
      for (let k = 0; k < 3; k += 1) {
        const volta = [];
        for (let i = 0; i < 12; i += 1) {
          const a = (i / 12) * VOLTA;
          volta.push({ p: no.p.clone().add(V(Math.cos(a) * 0.007, Math.sin(a) * 0.006 + (k - 1) * 0.004, Math.sin(a + k) * 0.004)), normal: no.normal, pesos: no.pesos });
        }
        tubo(it.corda, volta.map((c) => c.p), 0.0026, no.pesos, { lados: 5, fechado: true });
      }
      for (const s of [1, -1]) {
        const alca = [];
        for (let i = 0; i <= 16; i += 1) {
          const a = (i / 16) * VOLTA;
          alca.push({ p: no.p.clone().add(V(s * (0.014 - Math.cos(a) * 0.014), Math.sin(a) * 0.008 - 0.006 * (1 - Math.cos(a)) * 0.5, -0.004)), normal: no.normal, pesos: no.pesos });
        }
        tubo(it.corda, alca.map((c) => c.p), 0.0022, no.pesos, { lados: 5 });
        const ponta = [];
        for (let k = 0; k <= 10; k += 1) {
          const t = k / 10;
          ponta.push(sup(Math.PI + s * (0.03 + 0.1 * t), yNo - 0.07 * t, 0.008));
        }
        tubo(it.corda, ponta.map((c) => c.p), 0.0022, (i) => ponta[i].pesos, { lados: 5 });
      }

      cobertura["top-naya"] = coberturaDaPele(ctx, (p, w) => {
        if (ctx.corpo.pesoDe(w, ehBraco) > 0.05) return false;
        const a = Math.atan2(p.x, p.z - centroEnv(p.y));
        if (!(p.y < topoFaixa(a) - 0.032 && p.y > baseFaixa(a) + 0.028)) return false;
        /* A faixa não fecha o vão do decote; a pele dessa curva continua à mostra. */
        if (p.z > 0.065 && Math.abs(p.x) < 0.05 && Math.abs(a) < 0.55) return false;
        return true;
      });
    }],
    ["cinto-naya", (it) => {
      const pesarSaia = pesosDaSaia(ctx, 0.96);
      const pesar = (p) => pesarSaia(Math.atan2(p.x, p.z - centroEnv(p.y)), p.y, p);

      /* Forro por baixo dos panos. */
      const forro = gradeDaTanga(ctx.corpo, {
        topoFrente: () => cintoY(0) + 0.004, topoCostas: () => cintoY(Math.PI) + 0.004,
        frente: 0.07, costas: 0.09, gancho: 0.024, folga: 0.003, linhas: 48, colunas: 16, curvaFrente: 1.2, curvaCostas: 0.9,
      });
      montarTanga(it.forro, forro, 0.002);

      /* Pano da frente, continuando as duas tiras. */
      const topoF = cintoY(0) + 0.012;
      const fundoF = quedaPlana(ctx, 1, { x0: -0.1, x1: 0.1, topo: topoF, base: 0.2, folga: 0.009, recuo: 0.0015, solto: 0.012 });
      for (const s of [1, -1]) {
        const g = painelPlano(it.juta, {
          colunas: 8, linhas: 40,
          x0: (v) => s * lerp(0.004, 0.012, v),
          x1: (v) => s * lerp(0.06, 0.078, smoothstep(v, 0, 0.6)),
          y0: topoF, y1: 0.3 + (s > 0 ? 0.02 : 0), fundo: fundoF, sentido: 1, pesar, sorteio, barra: 0.05, dobra: 0.004,
        });
        desfiarPainel(it.juta, g, sorteio, { comprimento: 0.01 });
      }

      /* Pano largo das costas. */
      const topoC = cintoY(Math.PI) + 0.01;
      const fundoC = quedaPlana(ctx, -1, { x0: -0.16, x1: 0.16, topo: topoC, base: 0.2, folga: 0.009, recuo: 0.002, solto: 0.01 });
      const costas = painelPlano(it.juta, {
        colunas: 20, linhas: 40,
        x0: (v) => -lerp(0.1, 0.085, smoothstep(v, 0.2, 1)),
        x1: (v) => lerp(0.1, 0.085, smoothstep(v, 0.2, 1)),
        y0: topoC, y1: 0.34, fundo: fundoC, sentido: -1, pesar, sorteio, barra: 0.06, dobra: 0.005,
      });
      desfiarPainel(it.juta, costas, sorteio, { comprimento: 0.011 });

      /* Cinto de corda torcida, passando por cima dos panos. */
      const sup = ctx.emVolta(ctx.justo, (a, y) => misturarPesos(ctx.pesosEnv(y, a), ctx.quadril, 0.5));
      const caminho = [];
      const n = 220;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * VOLTA;
        const c = Math.cos(a);
        const sobre = smoothstep(Math.abs(c), 0.7, 0.95);
        const ponto = sup(a, cintoY(a), 0.008 + 0.004 * sobre);
        if (sobre > 0) {
          const alvo = c > 0 ? fundoF(ponto.p.x, ponto.p.y) + 0.008 : fundoC(ponto.p.x, ponto.p.y) - 0.008;
          ponto.p.z = c > 0 ? Math.max(ponto.p.z, lerp(ponto.p.z, alvo, sobre)) : Math.min(ponto.p.z, lerp(ponto.p.z, alvo, sobre));
        }
        caminho.push(ponto);
      }
      cordaTorcida(it.corda, caminho, 0.0065, { fechada: true, voltas: 0.028 });
      /* Segunda volta mais fina, cruzando a primeira. */
      const segunda = caminho.map((c, i) => {
        const a = (i / n) * VOLTA;
        return { ...c, p: c.p.clone().add(V(0, 0.009 + 0.006 * Math.sin(a * 2), 0)).addScaledVector(c.normal, -0.002) };
      });
      cordaTorcida(it.corda, segunda, 0.0035, { fechada: true, voltas: 0.02 });
    }],
  ]);

  const quadril = ctx.emVolta()(-1.8, cintoY(-1.8), 0.018);
  const saia = ctx.saia ? { atualizar: ctx.saia.atualizar, empurrar() {} } : null;
  return { malhas, cobertura, saia, quadril: quadril.p };
}
