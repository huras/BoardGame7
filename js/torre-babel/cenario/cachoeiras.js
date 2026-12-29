import * as THREE from "three";
import { hash } from "../geometria-babel.js";
import { alturaTerreno } from "../../torre-infinita/savana.js";
import { perfilParedao, ANGULOS_CACHOEIRAS, PATAMARES } from "./forma-paredao.js";
import { RUIDO_GLSL, atenuarNevoa } from "./ruido-glsl.js";

const AMOSTRAS_QUEDA = 12;
const DERIVA_QUEDA = 10;
const RECUO_LABIO = 4.5;
const PASSO_RIO = 5;
const RESPINGOS_PATAMAR = 8;
const RESPINGOS_FUNDO = 22;
const CIMA = new THREE.Vector3(0, 1, 0);

/**
 * Acumula fitas de água numa geometria só. Cada vértice leva `fluxo`
 * (lado -1..1, comprimento percorrido, 1 em queda / 0 em correnteza, opacidade).
 */
function criarConstrutorAgua() {
  const posicoes = [];
  const fluxo = [];
  const indices = [];

  function fita(pontos) {
    let comprimento = 0;
    const inicio = posicoes.length / 3;
    for (let i = 0; i < pontos.length; i++) {
      const pt = pontos[i];
      if (i > 0) comprimento += pt.pos.distanceTo(pontos[i - 1].pos);
      for (const lado of [-1, 1]) {
        posicoes.push(
          pt.pos.x + pt.lado.x * lado * pt.largura * 0.5,
          pt.pos.y + pt.lado.y * lado * pt.largura * 0.5,
          pt.pos.z + pt.lado.z * lado * pt.largura * 0.5,
        );
        fluxo.push(lado, comprimento, pt.queda, pt.alfa);
      }
    }
    for (let i = 0; i < pontos.length - 1; i++) {
      const a = inicio + i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }

  function piscina(centro, raio, semente) {
    const lados = 14;
    const inicio = posicoes.length / 3;
    posicoes.push(centro.x, centro.y, centro.z);
    fluxo.push(0, semente * 50, 0.35, 0.92);
    for (let i = 0; i <= lados; i++) {
      const ang = (i / lados) * Math.PI * 2;
      const r = raio * (0.85 + hash(semente, i % lados) * 0.3);
      posicoes.push(centro.x + Math.sin(ang) * r, centro.y, centro.z + Math.cos(ang) * r);
      fluxo.push(1, semente * 50 + i, 0.35, 0.92);
    }
    for (let i = 0; i < lados; i++) indices.push(inicio, inicio + 1 + i, inicio + 2 + i);
  }

  function geometria() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(posicoes, 3));
    geo.setAttribute("fluxo", new THREE.Float32BufferAttribute(fluxo, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  return { fita, piscina, geometria };
}

function criarMaterialAgua(uTempo) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = uTempo;
    shader.vertexShader = atenuarNevoa(
      shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 fluxo;\nvarying vec4 vFluxo;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFluxo = fluxo;"),
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTempo;\nvarying vec4 vFluxo;\n${RUIDO_GLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float escalaFluxo = mix(0.18, 0.045, vFluxo.z);
        float deslocFluxo = uTempo * mix(1.4, 3.2, vFluxo.z);
        float listra = ruido2(vec2(vFluxo.x * 3.5, vFluxo.y * escalaFluxo - deslocFluxo)) * 0.65
          + ruido2(vec2(vFluxo.x * 9.0, vFluxo.y * escalaFluxo * 2.3 - deslocFluxo * 1.7)) * 0.35;
        float espuma = smoothstep(0.42, 0.75, listra);
        float brancura = clamp(mix(0.25, 0.85, vFluxo.z) + espuma * 0.3, 0.0, 1.0);
        diffuseColor.rgb = mix(vec3(0.24, 0.45, 0.52), vec3(0.95, 0.98, 1.0), brancura);
        float bordaAgua = 1.0 - smoothstep(0.65, 1.0, abs(vFluxo.x));
        diffuseColor.a = bordaAgua * vFluxo.w * mix(0.85, 1.0, espuma);`,
      );
  };
  mat.customProgramCacheKey = () => "agua-cachoeira";
  return mat;
}

function criarTexturaRespingo() {
  const tela = document.createElement("canvas");
  tela.width = 64;
  tela.height = 64;
  const g = tela.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(tela);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pontoNoAngulo(ang, r, y) {
  return new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r);
}

/**
 * Traça uma cachoeira: correnteza no platô, quedas em parábola de patamar em
 * patamar (com piscina onde cai), e um rio que sai do pé rumo ao vale.
 * Devolve os pontos onde a água bate, para a névoa de respingo.
 */
function tracarCachoeira(ang, indice, agua) {
  const perfil = perfilParedao(ang);
  const { patamares } = perfil;
  const lado = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
  const largura = 14 + hash(indice, 77) * 10;
  const impactos = [];
  const pontos = [];
  const empurrar = (r, y, queda, fatorLargura = 1, alfa = 1) =>
    pontos.push({ pos: pontoNoAngulo(ang, r, y), lado, largura: largura * fatorLargura, queda, alfa });

  const topo = patamares[PATAMARES - 1];
  empurrar(topo.rBase + 90, topo.yTopo + 1.4, 0, 0.7, 0);
  empurrar(topo.rBase + 60, topo.yTopo + 1.2, 0, 0.85);
  empurrar(topo.rBase + 8, topo.yTopo + 0.9, 0);
  let rQueda = topo.rLabio - RECUO_LABIO;
  let yQueda = topo.yTopo + 0.5;
  empurrar(rQueda, yQueda, 0);

  for (let p = PATAMARES - 1; p >= 0; p--) {
    const rPouso = rQueda - DERIVA_QUEDA;
    const fundo = p === 0;
    const yPouso = fundo
      ? alturaTerreno(Math.sin(ang) * rPouso, Math.cos(ang) * rPouso) + 0.5
      : patamares[p - 1].yTopo + 0.9;
    const delta = yQueda - yPouso;
    for (let i = 1; i <= AMOSTRAS_QUEDA; i++) {
      const t = i / AMOSTRAS_QUEDA;
      empurrar(rQueda - DERIVA_QUEDA * t, yQueda - delta * t * t, 1, 1 + t * 0.35);
    }
    impactos.push({ pos: pontoNoAngulo(ang, rPouso, yPouso), largura: largura * 1.35, fundo });
    if (fundo) break;
    agua.piscina(pontoNoAngulo(ang, rPouso, yPouso - 0.1), largura * 0.95, indice * 10 + p);
    const ledge = patamares[p - 1];
    empurrar(rPouso - 3, yPouso, 0, 1.1);
    rQueda = ledge.rLabio - RECUO_LABIO;
    yQueda = ledge.yTopo + 0.5;
    empurrar(rQueda, yQueda, 0);
  }
  agua.fita(pontos);

  const rio = [];
  const rPe = rQueda - DERIVA_QUEDA;
  const comprimento = 240 + hash(indice, 91) * 160;
  const fase = hash(indice, 92) * 6.28;
  let anterior = null;
  for (let s = 0; s <= comprimento; s += PASSO_RIO) {
    const r = rPe - s;
    const desvio = (Math.sin(s * 0.018 + fase) * 22 * Math.min(1, s / 40)) / r;
    const a = ang + desvio;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const pos = new THREE.Vector3(x, alturaTerreno(x, z) + 0.6, z);
    const direcao = anterior ? pos.clone().sub(anterior).setY(0).normalize() : new THREE.Vector3(-Math.sin(ang), 0, -Math.cos(ang));
    const ladoRio = new THREE.Vector3().crossVectors(direcao, CIMA).normalize();
    const fim = s / comprimento;
    rio.push({
      pos,
      lado: ladoRio,
      largura: largura * (1.3 + fim * 0.6),
      queda: 0,
      alfa: Math.min(1, s / 10) * (1 - Math.min(1, Math.max(0, (fim - 0.65) / 0.35))),
    });
    anterior = pos;
  }
  agua.fita(rio);
  return impactos;
}

/** Cachoeiras nas ravinas do paredão, com rios no vale e névoa de respingo animada. */
export function criarCachoeiras() {
  const grupo = new THREE.Group();
  const uTempo = { value: 0 };
  const agua = criarConstrutorAgua();
  const impactos = [];
  ANGULOS_CACHOEIRAS.forEach((ang, i) => impactos.push(...tracarCachoeira(ang, i, agua)));

  const geoAgua = agua.geometria();
  const matAgua = criarMaterialAgua(uTempo);
  const malhaAgua = new THREE.Mesh(geoAgua, matAgua);
  malhaAgua.renderOrder = 2;
  grupo.add(malhaAgua);

  const respingos = [];
  for (const [n, imp] of impactos.entries()) {
    const total = imp.fundo ? RESPINGOS_FUNDO : RESPINGOS_PATAMAR;
    for (let k = 0; k < total; k++) {
      respingos.push({
        base: imp.pos,
        dx: (hash(n, k * 3) - 0.5) * imp.largura * 1.6,
        dz: (hash(n, k * 3 + 1) - 0.5) * imp.largura * 1.6,
        altura: (imp.fundo ? 30 : 14) * (0.6 + hash(n, k * 3 + 2) * 0.8),
        velocidade: 0.18 + hash(n + 7, k) * 0.2,
        fase: hash(n + 13, k),
      });
    }
  }
  const posRespingo = new Float32Array(respingos.length * 3);
  const corRespingo = new Float32Array(respingos.length * 4).fill(1);
  const geoRespingo = new THREE.BufferGeometry();
  geoRespingo.setAttribute("position", new THREE.BufferAttribute(posRespingo, 3));
  geoRespingo.setAttribute("color", new THREE.BufferAttribute(corRespingo, 4));
  const texRespingo = criarTexturaRespingo();
  const matRespingo = new THREE.PointsMaterial({
    map: texRespingo,
    size: 26,
    sizeAttenuation: true,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    opacity: 0.5,
  });
  matRespingo.onBeforeCompile = (shader) => {
    shader.vertexShader = atenuarNevoa(shader.vertexShader);
  };
  matRespingo.customProgramCacheKey = () => "respingo-cachoeira";
  const nuvemRespingo = new THREE.Points(geoRespingo, matRespingo);
  nuvemRespingo.frustumCulled = false;
  nuvemRespingo.renderOrder = 3;
  grupo.add(nuvemRespingo);

  function animar(t) {
    uTempo.value = t;
    for (let i = 0; i < respingos.length; i++) {
      const r = respingos[i];
      const ciclo = (t * r.velocidade + r.fase) % 1;
      const abre = 0.4 + ciclo * 0.8;
      posRespingo[i * 3] = r.base.x + r.dx * abre;
      posRespingo[i * 3 + 1] = r.base.y + ciclo * r.altura;
      posRespingo[i * 3 + 2] = r.base.z + r.dz * abre;
      corRespingo[i * 4 + 3] = Math.sin(Math.PI * ciclo);
    }
    geoRespingo.attributes.position.needsUpdate = true;
    geoRespingo.attributes.color.needsUpdate = true;
  }
  animar(0);

  return { grupo, animar, disposaveis: [geoAgua, matAgua, geoRespingo, matRespingo, texRespingo] };
}
