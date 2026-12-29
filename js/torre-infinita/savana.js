import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarZebraLowPoly } from "../zebra-lowpoly/malha-zebra.js";
import { ANGULO_PORTAO, RAIO_TORRE } from "./torre.js";
import {
  RUIDO_GLSL,
  RELEVO_FALSO_GLSL,
  POS_MUNDO_VERTEX_PARS,
  POS_MUNDO_VERTEX,
  POS_MUNDO_FRAGMENT_PARS,
} from "../torre-babel/cenario/ruido-glsl.js";

const cfg = {
  raioBase: RAIO_TORRE,
  anguloTrilha: ANGULO_PORTAO,
  larguraTrilha: 1,
  folgaPatio: 3,
  alturaAbutres: 1,
  tamanhoTerreno: 1800,
  /** Raio onde as colinas começam a subir (padrão: logo depois do pátio). */
  raioPlano: null,
  /** Anel { raioMin, raioMax } ocupado por uma cidade: chão liso de terra batida, sem vegetação. */
  zonaCidade: null,
  /** Mesetas soltas no horizonte (cenas com paredão próprio desligam). */
  mesetas: true,
  /** Detalhe procedural por pixel no chão (manchas, rachaduras, cascalho e relevo falso). */
  texturaDetalhada: false,
  segmentosTerreno: 220,
  /**
   * Talude subindo até o pé de um paredão externo:
   * { raioEm(ang), fatorEm(ang), largura, altura }, com ang = atan2(x, z).
   */
  rampaParedao: null,
};

const COR_TALUDE_PAREDAO = new THREE.Color(0xb07a4a);

function pesoRampa(x, z, d) {
  const rampa = cfg.rampaParedao;
  if (!rampa) return 0;
  const ang = Math.atan2(x, z);
  const raio = rampa.raioEm(ang);
  return suavizar(raio - rampa.largura, raio, d) * rampa.fatorEm(ang);
}

function inicioColinas() {
  return cfg.raioPlano ?? cfg.raioBase + 21;
}

/** Raio a partir do qual a vegetação pode nascer, empurrado para fora da cidade. */
function raioVegetacao(folga) {
  const base = cfg.raioBase + cfg.folgaPatio + folga;
  return cfg.zonaCidade ? Math.max(base, cfg.zonaCidade.raioMax + folga) : base;
}

function pesoCidade(d) {
  if (!cfg.zonaCidade) return 0;
  return 1 - suavizar(cfg.zonaCidade.raioMax - 6, cfg.zonaCidade.raioMax + 10, d);
}

function suavizar(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function aleatorioSemente(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function alturaTerreno(x, z) {
  const d = Math.hypot(x, z);
  const inicio = inicioColinas();
  const fator = suavizar(inicio, inicio + 142, d);
  const colinas =
    Math.sin(x * 0.013) * Math.cos(z * 0.011) * 6 +
    Math.sin(x * 0.031 + z * 0.027) * 2.2 +
    Math.sin(z * 0.06 - x * 0.045) * 0.8;
  const ondulacao = Math.sin(x * 0.21) * Math.sin(z * 0.17) * 0.12;
  const rampa = cfg.rampaParedao ? pesoRampa(x, z, d) * cfg.rampaParedao.altura : 0;
  return colinas * fator + ondulacao * suavizar(cfg.raioBase + 7, cfg.raioBase + 17, d) * (1 - pesoCidade(d)) + rampa;
}

function distanciaDaTrilha(x, z) {
  const dx = Math.sin(cfg.anguloTrilha);
  const dz = Math.cos(cfg.anguloTrilha);
  const ao = x * dx + z * dz;
  if (ao < 0) return Infinity;
  const curva = Math.sin(ao * 0.04) * 6;
  const lateral = -x * dz + z * dx;
  return Math.abs(lateral - curva) / cfg.larguraTrilha;
}

/**
 * Detalhe do chão em três escalas sobre a cor por vértice (que continua
 * marcando trilha, pátio e cidade): manchas largas de capim e terra, tufos e
 * rachaduras médios e cascalho fino. As escalas finas somem com a distância
 * para não cintilar.
 */
function instalarDetalheTerreno(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${POS_MUNDO_VERTEX_PARS}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${POS_MUNDO_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${POS_MUNDO_FRAGMENT_PARS}\n${RUIDO_GLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 pChao = vPosMundo.xz;
        float distChao = length(vViewPosition);
        float fMedio = 1.0 - smoothstep(90.0, 320.0, distChao);
        float fFino = 1.0 - smoothstep(10.0, 55.0, distChao);
        float macro = fbm2(pChao * 0.011);
        float manchaTerra = fbm2(pChao * 0.035 + 7.3);
        float medio = fbm2(pChao * 0.19);
        float fino = ruido2(pChao * 2.3) * 0.6 + ruido2(pChao * 5.1) * 0.4;
        vec3 corChao = diffuseColor.rgb * mix(0.8, 1.14, macro);
        vec3 terraNua = corChao * vec3(0.86, 0.74, 0.62);
        corChao = mix(corChao, terraNua, smoothstep(0.58, 0.74, manchaTerra) * 0.7);
        vec3 capimSeco = corChao * vec3(1.06, 1.02, 0.78);
        vec3 capimVerde = corChao * vec3(0.82, 0.92, 0.6);
        corChao = mix(corChao, capimSeco, smoothstep(0.5, 0.68, medio) * fMedio * 0.7);
        corChao = mix(corChao, capimVerde, smoothstep(0.7, 0.82, medio) * fMedio * 0.45);
        float veio = abs(fbm2(pChao * 0.55 + 3.1) - 0.5);
        float racha = (1.0 - smoothstep(0.0, 0.035, veio)) * smoothstep(0.55, 0.75, manchaTerra);
        corChao *= 1.0 - racha * 0.35 * fMedio;
        corChao *= mix(1.0, 0.84 + fino * 0.3, fFino);
        vec2 celPedra = floor(pChao * 2.2);
        float pedrinha = step(0.94, hashRuido(celPedra)) * fFino * smoothstep(0.35, 0.6, manchaTerra + medio * 0.4);
        vec2 centroPedra = vec2(hashRuido(celPedra + 5.0), hashRuido(celPedra + 9.0)) * 0.5 - 0.25;
        float raioPedra = 0.1 + hashRuido(celPedra + 13.0) * 0.18;
        vec2 dentroCel = fract(pChao * 2.2) - 0.5 - centroPedra;
        pedrinha *= 1.0 - smoothstep(raioPedra * 0.6, raioPedra, length(dentroCel));
        vec3 corPedra = mix(corChao * 0.62, vec3(0.42, 0.38, 0.33), 0.5) * (0.85 + hashRuido(celPedra + 3.0) * 0.3);
        corChao = mix(corChao, corPedra, pedrinha * 0.75);
        diffuseColor.rgb = corChao;
        float alturaDetalhe = (medio * 0.5 + racha * -0.25) * fMedio + (fino * 0.06 + pedrinha * 0.05) * fFino;`,
      )
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${RELEVO_FALSO_GLSL}`);
  };
  mat.customProgramCacheKey = () => "terreno-detalhado";
}

function criarTerreno(disposaveis) {
  const tam = cfg.tamanhoTerreno;
  const segmentos = cfg.segmentosTerreno;
  const geo = new THREE.PlaneGeometry(tam, tam, segmentos, segmentos);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cores = new Float32Array(pos.count * 3);
  const ouro = new THREE.Color(0xc9a35a);
  const ocre = new THREE.Color(0xa8793e);
  const oliva = new THREE.Color(0x857d3e);
  const terra = new THREE.Color(0x7a5a3e);
  const terraBatida = new THREE.Color(0x96714a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, alturaTerreno(x, z));
    const ruido = Math.sin(x * 0.07 + z * 0.05) * 0.5 + Math.sin(x * 0.19 - z * 0.13) * 0.5;
    c.copy(ouro).lerp(ocre, 0.5 + ruido * 0.5);
    if (Math.sin(x * 0.011 - z * 0.017) > 0.55) c.lerp(oliva, 0.6);
    const d = Math.hypot(x, z);
    const trilha = 1 - suavizar(1.5, 3.5, distanciaDaTrilha(x, z));
    const patio = 1 - suavizar(cfg.raioBase + cfg.folgaPatio, cfg.raioBase + cfg.folgaPatio + 5, d);
    c.lerp(terra, Math.max(trilha, patio) * 0.85);
    const cidade = pesoCidade(d);
    if (cidade > 0) c.lerp(terraBatida, cidade * 0.8);
    const rampa = pesoRampa(x, z, d);
    if (rampa > 0) c.lerp(COR_TALUDE_PAREDAO, rampa * 0.75);
    cores[i * 3] = c.r;
    cores[i * 3 + 1] = c.g;
    cores[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    flatShading: !cfg.texturaDetalhada,
  });
  if (cfg.texturaDetalhada) instalarDetalheTerreno(mat);
  disposaveis.push(geo, mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function criarGrama(aleatorio, uniformes, disposaveis) {
  const total = 30000;
  const geo = new THREE.ConeGeometry(0.1, 1, 3);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = uniformes.uTempo;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTempo;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float fase = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
          float vento = sin(uTempo * 1.6 + fase) * 0.6 + sin(uTempo * 3.1 + fase * 1.7) * 0.25;
          transformed.x += vento * position.y * position.y * 0.22;
          transformed.z += vento * position.y * position.y * 0.1;
        #endif`,
      );
  };
  mat.customProgramCacheKey = () => "grama-vento";
  disposaveis.push(geo, mat);

  const mesh = new THREE.InstancedMesh(geo, mat, total);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const aux = new THREE.Object3D();
  const cor = new THREE.Color();
  const tons = [0xd8b870, 0xc49a50, 0xb0a058, 0x9a8a48, 0xe0c888].map((h) => new THREE.Color(h));
  let n = 0;
  while (n < total) {
    const ang = aleatorio() * Math.PI * 2;
    const raio = raioVegetacao(1) + Math.pow(aleatorio(), 1.4) * 190;
    const x = Math.sin(ang) * raio;
    const z = Math.cos(ang) * raio;
    if (distanciaDaTrilha(x, z) < 2.2) continue;
    aux.position.set(x, alturaTerreno(x, z) - 0.05, z);
    aux.rotation.set((aleatorio() - 0.5) * 0.5, aleatorio() * Math.PI, (aleatorio() - 0.5) * 0.5);
    const alt = 0.5 + aleatorio() * 0.9;
    aux.scale.set(1, alt, 1);
    aux.updateMatrix();
    mesh.setMatrixAt(n, aux.matrix);
    cor.copy(tons[Math.floor(aleatorio() * tons.length)]).multiplyScalar(0.85 + aleatorio() * 0.25);
    mesh.setColorAt(n, cor);
    n++;
  }
  return mesh;
}

function preparar(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  return g;
}

function criarAcacias(aleatorio, disposaveis) {
  const troncos = [];
  const copas = [];
  const baseTronco = new THREE.CylinderGeometry(0.16, 0.3, 1, 5);
  baseTronco.translate(0, 0.5, 0);
  const baseCopa = new THREE.IcosahedronGeometry(1, 0);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();

  function adicionar(lista, base, pos, rot, escala) {
    q.setFromEuler(e.set(rot.x, rot.y, rot.z));
    m.compose(pos, q, escala);
    lista.push(preparar(base.clone().applyMatrix4(m)));
  }

  let plantadas = 0;
  while (plantadas < 60) {
    const ang = aleatorio() * Math.PI * 2;
    const raio = raioVegetacao(14) + aleatorio() * (260 + cfg.raioBase);
    const x = Math.sin(ang) * raio;
    const z = Math.cos(ang) * raio;
    if (distanciaDaTrilha(x, z) < 6) continue;
    const y = alturaTerreno(x, z);
    const altura = 3 + aleatorio() * 2.5;
    const giro = aleatorio() * Math.PI * 2;
    const rotTronco = { x: (aleatorio() - 0.5) * 0.15, y: giro, z: (aleatorio() - 0.5) * 0.15 };
    adicionar(troncos, baseTronco, p.set(x, y - 0.1, z), rotTronco, sc.set(1, altura, 1));
    const forquilha = new THREE.Vector3(0, altura * 0.75, 0)
      .applyEuler(e.set(rotTronco.x, rotTronco.y, rotTronco.z))
      .add(new THREE.Vector3(x, y - 0.1, z));
    const galhos = 2 + Math.floor(aleatorio() * 2);
    for (let g = 0; g < galhos; g++) {
      const angG = giro + (g / galhos) * Math.PI * 2 + aleatorio() * 0.6;
      const incl = 0.55 + aleatorio() * 0.35;
      const comp = 1.8 + aleatorio() * 1.4;
      const rot = { x: Math.cos(angG) * incl, y: 0, z: -Math.sin(angG) * incl };
      adicionar(troncos, baseTronco, p.copy(forquilha), rot, sc.set(0.45, comp, 0.45));
      const ponta = new THREE.Vector3(0, comp, 0).applyEuler(new THREE.Euler(rot.x, rot.y, rot.z));
      const larguraCopa = 1.8 + aleatorio() * 1.4;
      adicionar(
        copas, baseCopa,
        p.set(forquilha.x + ponta.x, forquilha.y + ponta.y + 0.15, forquilha.z + ponta.z),
        { x: 0, y: aleatorio() * Math.PI, z: 0 },
        sc.set(larguraCopa, 0.45 + aleatorio() * 0.2, larguraCopa),
      );
    }
    plantadas++;
  }

  const geoTroncos = mergeGeometries(troncos);
  const geoCopas = mergeGeometries(copas);
  geoTroncos.computeVertexNormals();
  geoCopas.computeVertexNormals();
  [...troncos, ...copas, baseTronco, baseCopa].forEach((g) => g.dispose());
  const matTronco = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1, flatShading: true });
  const matCopa = new THREE.MeshStandardMaterial({ color: 0x5f6e2c, roughness: 0.95, flatShading: true });
  disposaveis.push(geoTroncos, geoCopas, matTronco, matCopa);

  const grupo = new THREE.Group();
  const mTroncos = new THREE.Mesh(geoTroncos, matTronco);
  const mCopas = new THREE.Mesh(geoCopas, matCopa);
  for (const mesh of [mTroncos, mCopas]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grupo.add(mesh);
  }
  return grupo;
}

function criarPedras(aleatorio, disposaveis) {
  const base = new THREE.DodecahedronGeometry(1, 0);
  const lista = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < 90; i++) {
    const ang = aleatorio() * Math.PI * 2;
    const raio = raioVegetacao(3) + aleatorio() * 220;
    const x = Math.sin(ang) * raio;
    const z = Math.cos(ang) * raio;
    if (distanciaDaTrilha(x, z) < 3) continue;
    const s = 0.3 + aleatorio() * aleatorio() * 2.4;
    q.setFromEuler(new THREE.Euler(aleatorio() * 3, aleatorio() * 3, aleatorio() * 3));
    m.compose(
      new THREE.Vector3(x, alturaTerreno(x, z) + s * 0.25, z),
      q,
      new THREE.Vector3(s * (1 + aleatorio() * 0.6), s * 0.7, s),
    );
    lista.push(preparar(base.clone().applyMatrix4(m)));
  }
  const geo = mergeGeometries(lista);
  geo.computeVertexNormals();
  lista.forEach((g) => g.dispose());
  base.dispose();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.95, flatShading: true });
  disposaveis.push(geo, mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const VOLTA = Math.PI * 2;

// Perfis [fração da altura, fator do raio do topo]: talude, paredão com
// ressaltos de estrato e a rocha de cobertura levemente saliente no topo.
const PERFIL_MESETA_LOD0 = [
  [-0.12, 1.58], [0.06, 1.47], [0.18, 1.34], [0.28, 1.18], [0.34, 1.08], [0.46, 1.05],
  [0.49, 1.0], [0.53, 1.035], [0.66, 1.015], [0.7, 0.975], [0.84, 0.99], [0.9, 1.045], [1.0, 1.03],
];
const PERFIL_MESETA_LOD1 = [[-0.12, 1.58], [0.18, 1.34], [0.34, 1.08], [0.53, 1.03], [0.84, 0.99], [0.9, 1.045], [1.0, 1.03]];

const COR_TALUDE = new THREE.Color(0xb3804f);
const COR_ROCHA_COBERTURA = new THREE.Color(0x74462c);
const COR_TOPO_MESETA = new THREE.Color(0x8c7a44);
const CORES_ESTRATO = [0x9a5638, 0xb86c44, 0xc89a6a, 0xa4603c].map((c) => new THREE.Color(c));

function criarRuidoMeseta(rng) {
  const ondas = [];
  for (let k = 1; k <= 28; k++) {
    ondas.push({
      k,
      fase: rng() * VOLTA,
      amp: (k <= 4 ? 0.06 / k : 0.04 / Math.sqrt(k)) * (0.5 + rng()),
      fy: (rng() - 0.5) * 0.12,
    });
  }
  return (ang, y, frac, kMax) => {
    const pesoRavina = suavizar(0.24, 0.34, frac) * (1 - suavizar(0.9, 0.97, frac)) * 0.8 + 0.2;
    let soma = 0;
    for (const o of ondas) {
      if (o.k > kMax) break;
      soma += o.amp * Math.sin(o.k * ang + o.fase + y * o.fy * o.k) * (o.k > 4 ? pesoRavina : 1);
    }
    return soma;
  };
}

function corEstrato(frac, y, ang, destino) {
  if (frac < 0.3) return destino.copy(COR_TALUDE).lerp(CORES_ESTRATO[0], suavizar(0.18, 0.3, frac) * 0.6);
  if (frac >= 0.9) return destino.copy(COR_ROCHA_COBERTURA);
  const faixa = Math.floor(y / 3.2 + Math.sin(ang * 3) * 0.35);
  return destino.copy(CORES_ESTRATO[((faixa % CORES_ESTRATO.length) + CORES_ESTRATO.length) % CORES_ESTRATO.length]);
}

/**
 * Corpo da meseta como malha de anéis: mesmo perfil e mesmo ruído em todos os
 * LODs, só muda a resolução, para a silhueta não saltar na troca de nível.
 */
function costurarAneis(indices, externo, interno) {
  const nE = externo.angulos.length;
  const nI = interno.angulos.length;
  const anguloE = (k) => externo.angulos[k % nE] + (k >= nE ? VOLTA : 0);
  const anguloI = (k) => interno.angulos[k % nI] + (k >= nI ? VOLTA : 0);
  let i = 0;
  let j = 0;
  while (i < nE || j < nI) {
    const avancarExterno = j >= nI || (i < nE && anguloE(i + 1) <= anguloI(j + 1));
    const a = externo.inicio + (i % nE);
    const c = interno.inicio + (j % nI);
    if (avancarExterno) {
      indices.push(a, externo.inicio + ((i + 1) % nE), c);
      i++;
    } else {
      indices.push(a, interno.inicio + ((j + 1) % nI), c);
      j++;
    }
  }
}

function geometriaMeseta({ perfil, lados, kMax, ruido, altura, topo, aneisTopo, alturaBossas, rng }) {
  const posicoes = [];
  const cores = [];
  const indices = [];
  const cor = new THREE.Color();
  for (const [frac, fator] of perfil) {
    const y = -2 + frac * altura;
    for (let i = 0; i < lados; i++) {
      const ang = (i / lados) * VOLTA;
      const r = topo * fator * (1 + ruido(ang, y, frac, kMax));
      posicoes.push(Math.sin(ang) * r, y, Math.cos(ang) * r);
      corEstrato(frac, y, ang, cor).multiplyScalar(0.94 + rng() * 0.12);
      cores.push(cor.r, cor.g, cor.b);
    }
  }
  for (let j = 0; j < perfil.length - 1; j++) {
    for (let i = 0; i < lados; i++) {
      const a = j * lados + i;
      const b = j * lados + ((i + 1) % lados);
      const c = a + lados;
      const d = b + lados;
      indices.push(a, b, c, b, d, c);
    }
  }

  const yTopo = -2 + altura;
  // Topo em anéis concêntricos com cada vez menos vértices, costurados por
  // ângulo: evita o leque de triângulos finos saindo do centro.
  const primeiroAnel = (perfil.length - 1) * lados;
  let anelAnterior = { inicio: primeiroAnel, angulos: Array.from({ length: lados }, (_, i) => (i / lados) * VOLTA) };
  for (const fracRaio of aneisTopo) {
    const n = Math.max(5, Math.round(lados * fracRaio));
    const inicio = posicoes.length / 3;
    const angulos = [];
    for (let i = 0; i < n; i++) {
      const ang = ((i + rng() * 0.45) / n) * VOLTA;
      const r = topo * fracRaio * (1 + ruido(ang, yTopo, 1, kMax) * 0.6) * (0.94 + rng() * 0.12);
      const bossa = alturaBossas * (0.3 + rng() * 0.7) * (1 - fracRaio * 0.5);
      posicoes.push(Math.sin(ang) * r, yTopo + bossa, Math.cos(ang) * r);
      cor.copy(COR_TOPO_MESETA).multiplyScalar(0.86 + rng() * 0.26);
      cores.push(cor.r, cor.g, cor.b);
      angulos.push(ang);
    }
    costurarAneis(indices, anelAnterior, { inicio, angulos });
    anelAnterior = { inicio, angulos };
  }
  const centro = posicoes.length / 3;
  posicoes.push(0, yTopo + alturaBossas * 0.8, 0);
  cores.push(COR_TOPO_MESETA.r, COR_TOPO_MESETA.g, COR_TOPO_MESETA.b);
  const nUltimo = anelAnterior.angulos.length;
  for (let i = 0; i < nUltimo; i++) {
    indices.push(anelAnterior.inicio + i, anelAnterior.inicio + ((i + 1) % nUltimo), centro);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cores, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function detalhesPeDaMeseta({ topo, rng }) {
  const pedaco = [];
  const cor = new THREE.Color();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const base = new THREE.DodecahedronGeometry(1, 0);
  const baseArbusto = new THREE.IcosahedronGeometry(1, 0);

  function adicionar(geoBase, matriz, corFixa) {
    const g = geoBase.clone().applyMatrix4(matriz).toNonIndexed();
    g.deleteAttribute("uv");
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      arr[v * 3] = corFixa.r;
      arr[v * 3 + 1] = corFixa.g;
      arr[v * 3 + 2] = corFixa.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    pedaco.push(g);
  }

  for (let p = 0; p < 18; p++) {
    const ang = rng() * VOLTA;
    const r = topo * 1.55 * (0.95 + rng() * 0.35);
    const s = 1 + rng() * rng() * 4;
    q.setFromEuler(new THREE.Euler(rng() * 3, rng() * 3, rng() * 3));
    m.compose(new THREE.Vector3(Math.sin(ang) * r, s * 0.25 - 1, Math.cos(ang) * r), q, new THREE.Vector3(s * (1 + rng() * 0.5), s * 0.7, s));
    adicionar(base, m, cor.copy(COR_TALUDE).lerp(CORES_ESTRATO[1], rng() * 0.6));
  }
  for (let a = 0; a < 12; a++) {
    const ang = rng() * VOLTA;
    const r = topo * (1.35 + rng() * 0.45);
    const s = 0.8 + rng() * 1.4;
    m.compose(new THREE.Vector3(Math.sin(ang) * r, s * 0.4 - 0.6, Math.cos(ang) * r), q.identity(), new THREE.Vector3(s * 1.3, s * 0.8, s * 1.3));
    adicionar(baseArbusto, m, cor.setHex(0x5f6e2c).multiplyScalar(0.85 + rng() * 0.3));
  }
  base.dispose();
  baseArbusto.dispose();
  return pedaco;
}

function criarMesetas(aleatorio, disposaveis) {
  const grupo = new THREE.Group();
  const matDetalhe = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const matSimples = new THREE.MeshStandardMaterial({ color: 0x9a5e3a, roughness: 1, flatShading: true });
  disposaveis.push(matDetalhe, matSimples);

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + aleatorio() * 0.3;
    const raio = cfg.raioBase + 273 + aleatorio() * (220 + cfg.raioBase);
    const altura = 18 + aleatorio() * 34;
    const topo = 14 + aleatorio() * 30;
    const giro = aleatorio() * 3;
    const achatamento = 0.6 + aleatorio() * 0.8;

    const rngForma = aleatorioSemente(9001 + i);
    const ruido = criarRuidoMeseta(rngForma);
    const semente = 5000 + i * 17;

    const geoLod0 = geometriaMeseta({
      perfil: PERFIL_MESETA_LOD0, lados: 56, kMax: 28, ruido, altura, topo, aneisTopo: [0.82, 0.63, 0.44, 0.25], alturaBossas: 1.4, rng: aleatorioSemente(semente),
    });
    const pedacos = detalhesPeDaMeseta({ topo, rng: aleatorioSemente(semente + 1) });
    const corpoLod0 = geoLod0.toNonIndexed();
    geoLod0.dispose();
    const geoLod0Final = mergeGeometries([corpoLod0, ...pedacos]);
    geoLod0Final.computeVertexNormals();
    corpoLod0.dispose();
    pedacos.forEach((g) => g.dispose());

    const geoLod1 = geometriaMeseta({
      perfil: PERFIL_MESETA_LOD1, lados: 20, kMax: 6, ruido, altura, topo, aneisTopo: [0.6, 0.28], alturaBossas: 0.6, rng: aleatorioSemente(semente + 2),
    });

    const geoLod2 = new THREE.CylinderGeometry(topo, topo * 1.5, altura, 7, 2);
    geoLod2.translate(0, altura / 2 - 2, 0);
    disposaveis.push(geoLod0Final, geoLod1, geoLod2);

    const lod = new THREE.LOD();
    const raioPe = topo * 1.55;
    lod.addLevel(new THREE.Mesh(geoLod0Final, matDetalhe), 0);
    lod.addLevel(new THREE.Mesh(geoLod1, matDetalhe), raioPe * 5 + 120);
    lod.addLevel(new THREE.Mesh(geoLod2, matSimples), raioPe * 12 + 320);
    const x = Math.sin(ang) * raio;
    const z = Math.cos(ang) * raio;
    lod.position.set(x, Math.min(0, alturaTerreno(x, z)), z);
    lod.rotation.y = giro;
    lod.scale.set(1, 1, achatamento);
    grupo.add(lod);
  }
  return grupo;
}

function criarAbutres(aleatorio, disposaveis) {
  const geoAsa = new THREE.BufferGeometry();
  geoAsa.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0, -0.25, 1.4, 0.05, -0.05], 3),
  );
  geoAsa.computeVertexNormals();
  const geoCorpo = new THREE.ConeGeometry(0.16, 0.9, 4);
  geoCorpo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1e1814, roughness: 1, side: THREE.DoubleSide });
  disposaveis.push(geoAsa, geoCorpo, mat);

  const abutres = [];
  for (let i = 0; i < 7; i++) {
    const ave = new THREE.Group();
    ave.add(new THREE.Mesh(geoCorpo, mat));
    const asaE = new THREE.Mesh(geoAsa, mat);
    const asaD = new THREE.Mesh(geoAsa, mat);
    asaD.scale.x = -1;
    ave.add(asaE, asaD);
    ave.scale.setScalar(1.6);
    abutres.push({
      ave, asaE, asaD,
      raio: cfg.raioBase + 15 + aleatorio() * 40 * cfg.alturaAbutres,
      altura: (25 + aleatorio() * 70) * cfg.alturaAbutres,
      velocidade: 0.12 + aleatorio() * 0.1,
      fase: aleatorio() * Math.PI * 2,
    });
  }
  return abutres;
}

/**
 * Savana em volta da torre: terreno, grama com vento, acácias, pedras,
 * mesetas distantes, zebras e abutres circulando.
 */
export function criarSavana(opcoes = {}) {
  Object.assign(cfg, opcoes);
  const grupo = new THREE.Group();
  const disposaveis = [];
  const uniformes = { uTempo: { value: 0 } };
  const aleatorio = aleatorioSemente(7331);

  const malhaTerreno = criarTerreno(disposaveis);
  grupo.add(malhaTerreno);
  grupo.add(criarGrama(aleatorio, uniformes, disposaveis));
  grupo.add(criarAcacias(aleatorio, disposaveis));
  grupo.add(criarPedras(aleatorio, disposaveis));
  if (cfg.mesetas) grupo.add(criarMesetas(aleatorio, disposaveis));

  for (let i = 0; i < 6; i++) {
    const { grupo: zebra, disposaveis: dz } = criarZebraLowPoly();
    const ang = cfg.anguloTrilha + 1.2 + i * 0.35 * (RAIO_TORRE / cfg.raioBase) ** 0.5 + aleatorio() * 0.2;
    const raio = raioVegetacao(16) + aleatorio() * 14;
    const x = Math.sin(ang) * raio;
    const z = Math.cos(ang) * raio;
    zebra.position.set(x, alturaTerreno(x, z), z);
    zebra.rotation.y = aleatorio() * Math.PI * 2;
    zebra.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    grupo.add(zebra);
    disposaveis.push(...dz);
  }

  const abutres = criarAbutres(aleatorio, disposaveis);
  abutres.forEach((a) => grupo.add(a.ave));

  function animar(t) {
    uniformes.uTempo.value = t;
    for (const a of abutres) {
      const ang = a.fase + t * a.velocidade;
      a.ave.position.set(Math.sin(ang) * a.raio, a.altura + Math.sin(t * 0.4 + a.fase) * 3, Math.cos(ang) * a.raio);
      a.ave.rotation.set(0, ang + Math.PI / 2, -0.25);
      const batida = Math.sin(t * 2.2 + a.fase) * 0.18 + 0.08;
      a.asaE.rotation.z = batida;
      a.asaD.rotation.z = -batida;
    }
  }

  /** Malha do chão como foi desenhada (grade regular), para a colisão usar os mesmos triângulos. */
  const terreno = {
    geometria: malhaTerreno.geometry,
    segmentos: cfg.segmentosTerreno,
    tamanho: cfg.tamanhoTerreno,
  };

  return { grupo, animar, disposaveis, terreno };
}
