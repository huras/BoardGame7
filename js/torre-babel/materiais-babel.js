import * as THREE from "three";
import { GLSL_RUIDO } from "./lod0/material-curvo.js";
import { ALTURA_NIVEL, RAIO_NUCLEO, RAIO_EXTRA, DECAIMENTO } from "./geometria-babel.js";

/**
 * Materiais procedurais das peças instanciadas da torre (terraços, guaritas,
 * parapeitos, pilastras, casas). Tudo é calculado no fragment shader em
 * coordenadas de mundo ou da instância, então não há textura para pixelar
 * de perto nem costura entre caixas vizinhas.
 */

const TAU = "6.28318530718";

/** Relevo a partir de uma altura escalar (em metros), pelas derivadas de tela. */
const GLSL_RELEVO = /* glsl */ `
vec3 relevoPorAltura(vec3 n, vec3 posVista, float altura, float escala) {
  vec3 dpdx = dFdx(posVista);
  vec3 dpdy = dFdy(posVista);
  float dhdx = dFdx(altura) * escala;
  float dhdy = dFdy(altura) * escala;
  vec3 r1 = cross(dpdy, n);
  vec3 r2 = cross(n, dpdx);
  float det = dot(dpdx, r1);
  vec3 gradiente = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * n - gradiente);
}

float mascaraJunta(float distancia, float largura, float detalhe) {
  float aa = max(fwidth(distancia), 1e-4);
  return mix(0.85, smoothstep(largura, largura + aa * 1.5 + 0.012, distancia), detalhe);
}
`;

const GLSL_ALVENARIA = /* glsl */ `
uniform float uLajotas;
uniform float uRelevo;
varying vec3 vMundoAlv;
varying vec3 vNormalAlv;
${GLSL_RUIDO}
${GLSL_RELEVO}

/** Lajotas em fiadas concêntricas: cada anel tem um número inteiro de pedras, sem costura na volta. */
vec3 lajotas(vec3 p, float rho, float ang, vec3 base, float detalhe, out float altura, out float rug) {
  const float LARGURA = 1.1;
  float fiada = floor(rho / LARGURA);
  float fr = fract(rho / LARGURA);
  float hf = hash11(fiada * 7.13 + 1.7);
  float rhoFiada = (fiada + 0.5) * LARGURA;
  float nPedras = max(6.0, floor(${TAU} * rhoFiada / (0.95 + hf * 0.85)));
  float s = (ang / ${TAU} + 0.5) * nPedras + hf * 0.5;
  float pedra = mod(floor(s), nPedras);
  float ft = fract(s);
  float comp = ${TAU} * rho / nPedras;
  float id = hash12(vec2(fiada, pedra));
  float frL = fr;
  float largL = LARGURA;
  if (id < 0.28) {
    float metade = step(0.5, fr);
    frL = fract(fr * 2.0);
    largL *= 0.5;
    id = hash12(vec2(fiada + 0.37 + metade, pedra + 0.5));
  }
  float dJ = min(min(frL, 1.0 - frL) * largL, min(ft, 1.0 - ft) * comp);
  float largJ = 0.016 + 0.014 * ruido(p.xz * 2.3);
  float mPedra = mascaraJunta(dJ, largJ, detalhe);
  float chanfro = smoothstep(largJ, largJ + 0.09, dJ);

  float manchas = ruido(p.xz * 0.35 + id * 17.0) * 0.55 + ruido(p.xz * 2.7) * 0.3 + ruido(p.xz * 11.0) * 0.15;
  vec3 tom = mix(vec3(1.07, 0.97, 0.86), vec3(0.9, 0.92, 0.98), hash11(id * 31.0));
  vec3 corPedra = base * tom * (0.72 + 0.42 * id) * (0.76 + 0.4 * manchas);
  float lascado = smoothstep(0.78, 0.86, ruido(p.xz * 3.1 + id * 9.0)) * (1.0 - chanfro * 0.6);
  corPedra *= 1.0 - lascado * 0.25;
  vec3 corJunta = base * vec3(0.4, 0.34, 0.28) * (0.75 + 0.5 * ruido(p.xz * 6.0));
  vec3 cor = mix(corJunta, corPedra, mPedra);
  altura = chanfro * 0.035 + (id - 0.5) * 0.012 + (ruido(p.xz * 6.0) - 0.5) * 0.006 - lascado * 0.012;
  rug = mix(0.98, 0.8 + 0.12 * manchas, mPedra);

  float nivelLaje = floor(p.y / ${ALTURA_NIVEL.toFixed(1)} + 0.5);
  float rParede = ${RAIO_NUCLEO.toFixed(1)} + ${RAIO_EXTRA.toFixed(1)} * exp(-nivelLaje / ${DECAIMENTO.toFixed(1)});
  float vento = ruido(p.xz * 0.11) * 0.6 + ruido(p.xz * 0.5) * 0.28 + ruido(p.xz * 2.1) * 0.12;
  float encosto = 1.0 - smoothstep(rParede, rParede + 4.5, rho);
  float areia = smoothstep(0.52, 0.78, vento + encosto * 0.45 + (1.0 - mPedra) * 0.1);
  vec3 corAreia = base * vec3(1.06, 0.95, 0.8) * (0.86 + 0.28 * ruido(p.xz * 4.0));
  cor = mix(cor, corAreia, areia * 0.92);
  altura = mix(altura, 0.03 + ruido(p.xz * 3.0) * 0.012, areia);
  rug = mix(rug, 1.0, areia);
  return cor;
}

/** Cantaria em fiadas de 60 cm com blocos de comprimento variável e escorridos de chuva. */
vec3 cantaria(vec3 p, vec3 n, float rho, float ang, vec3 base, float detalhe, out float altura, out float rug) {
  vec3 radial = vec3(sin(ang), 0.0, cos(ang));
  float u = abs(dot(n, radial)) > 0.5 ? ang * rho : rho + dot(n, vec3(cos(ang), 0.0, -sin(ang))) * 0.5;
  const float FIADA = 0.6;
  float fiada = floor(p.y / FIADA);
  float fy = fract(p.y / FIADA);
  float hf = hash11(fiada * 3.71 + 0.3);
  float compBloco = 1.15 + hf * 0.75;
  float s = u / compBloco + hf * 3.0;
  float bloco = floor(s);
  float fu = fract(s);
  float id = hash12(vec2(fiada, bloco));
  float dJ = min(min(fy, 1.0 - fy) * FIADA, min(fu, 1.0 - fu) * compBloco);
  float largJ = 0.014 + 0.01 * ruido(vec2(u, p.y) * 3.0);
  float mBloco = mascaraJunta(dJ, largJ, detalhe);
  float chanfro = smoothstep(largJ, largJ + 0.07, dJ);

  vec2 q = vec2(u, p.y);
  float manchas = ruido(q * 0.4 + id * 13.0) * 0.5 + ruido(q * 2.2) * 0.32 + ruido(q * 9.0) * 0.18;
  vec3 tom = mix(vec3(1.06, 0.96, 0.86), vec3(0.9, 0.9, 0.95), hash11(id * 17.0));
  vec3 corBloco = base * tom * (0.74 + 0.4 * id) * (0.76 + 0.4 * manchas);
  float escorrido = smoothstep(0.45, 0.85, ruido(vec2(u * 0.9, p.y * 0.05)) * 0.7 + ruido(vec2(u * 3.5, p.y * 0.2)) * 0.3);
  corBloco *= 1.0 - escorrido * 0.22;
  vec3 corJunta = base * vec3(0.45, 0.38, 0.3) * (0.8 + 0.4 * ruido(q * 5.0));
  vec3 cor = mix(corJunta, corBloco, mBloco);
  altura = chanfro * 0.03 + (ruido(q * 7.0) - 0.5) * 0.008 + (id - 0.5) * 0.006;
  rug = mix(1.0, 0.86 + 0.1 * manchas, mBloco);
  return cor;
}
`;

const VERTICE_ALVENARIA = /* glsl */ `
#include <begin_vertex>
#ifdef USE_INSTANCING
  vMundoAlv = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  vNormalAlv = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
#else
  vMundoAlv = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vNormalAlv = normalize(mat3(modelMatrix) * objectNormal);
#endif
`;

const FRAGMENTO_ALVENARIA = /* glsl */ `
#include <color_fragment>
  vec3 nAlv = normalize(vNormalAlv);
  float distAlv = length(vViewPosition);
  float detalheAlv = 1.0 - smoothstep(110.0, 380.0, distAlv);
  float rhoAlv = length(vMundoAlv.xz);
  float angAlv = atan(vMundoAlv.x, vMundoAlv.z);
  vec3 baseAlv = diffuseColor.rgb;
  float alturaAlv = 0.0;
  float rugAlv = 0.95;
  vec3 corAlv;
  if (nAlv.y > 0.6 && uLajotas > 0.5) {
    corAlv = lajotas(vMundoAlv, rhoAlv, angAlv, baseAlv, detalheAlv, alturaAlv, rugAlv);
  } else if (abs(nAlv.y) <= 0.6) {
    corAlv = cantaria(vMundoAlv, nAlv, rhoAlv, angAlv, baseAlv, detalheAlv, alturaAlv, rugAlv);
  } else {
    float manchasTopo = ruido(vMundoAlv.xz * 0.6) * 0.6 + ruido(vMundoAlv.xz * 4.0) * 0.4;
    corAlv = baseAlv * (nAlv.y < 0.0 ? 0.72 : 0.95) * (0.8 + 0.35 * manchasTopo);
    alturaAlv = manchasTopo * 0.01;
  }
  diffuseColor.rgb = corAlv;
`;

const RELEVO_ALVENARIA = /* glsl */ `
#include <normal_fragment_maps>
  normal = relevoPorAltura(normal, -vViewPosition, alturaAlv * detalheAlv, uRelevo);
`;

/**
 * Pedra aparelhada em coordenadas de mundo. Com `lajotas`, as faces de cima
 * viram piso de lajotas em anéis concêntricos com areia acumulada junto às paredes.
 */
export function criarMaterialAlvenaria({ cor, lajotas = false, relevo = 1.4, chave }) {
  const material = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLajotas = { value: lajotas ? 1 : 0 };
    shader.uniforms.uRelevo = { value: relevo };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMundoAlv;\nvarying vec3 vNormalAlv;")
      .replace("#include <begin_vertex>", VERTICE_ALVENARIA);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${GLSL_ALVENARIA}`)
      .replace("#include <color_fragment>", FRAGMENTO_ALVENARIA)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = rugAlv;")
      .replace("#include <normal_fragment_maps>", RELEVO_ALVENARIA);
  };
  material.customProgramCacheKey = () => `babel-alvenaria-${chave}`;
  return material;
}

const VARYINGS_CASA = /* glsl */ `
varying vec3 vCasaLocal;
varying vec3 vCasaNormal;
varying vec3 vCasaTamanho;
varying float vCasaSemente;
`;

/** Coordenadas locais em metros (a caixa unitária vem escalada por instância). */
const VERTICE_CASA = /* glsl */ `
#include <begin_vertex>
  vec3 tamanhoCasa = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vCasaTamanho = tamanhoCasa;
  vCasaLocal = position * tamanhoCasa;
  vCasaNormal = normal;
  vCasaSemente = fract(instanceMatrix[3].x * 0.1371 + instanceMatrix[3].z * 0.3113 + instanceMatrix[3].y * 0.0173);
`;

const ATRIBUTOS_CASA = /* glsl */ `
attribute vec3 aLocal;
attribute vec3 aNormalLocal;
attribute float aParte;
attribute vec4 aCasa;
attribute vec3 aLuz;
`;

const VARYINGS_CASA_OCA = /* glsl */ `
varying vec3 vLocalC;
varying vec3 vNormalC;
varying float vParteC;
varying vec4 vDadosC;
varying vec3 vLuzC;
`;

const VERTICE_CASA_OCA = /* glsl */ `
#include <begin_vertex>
  vLocalC = aLocal;
  vNormalC = aNormalLocal;
  vParteC = aParte;
  vDadosC = aCasa;
  vLuzC = aLuz;
`;

const GLSL_CASA = /* glsl */ `
uniform float uNoite;
uniform float uTempo;
${VARYINGS_CASA_OCA}
${GLSL_RUIDO}
${GLSL_RELEVO}

float fbmCasa(vec2 p) {
  return ruido(p) * 0.5 + ruido(p * 2.03 + 7.1) * 0.27 + ruido(p * 4.1 + 3.7) * 0.15 + ruido(p * 8.3 + 1.3) * 0.08;
}

/** Reboco externo de barro, com escorridos, respingo de lama no pé e reboco caído mostrando o adobe. */
vec3 rebocoExterno(vec3 q, vec3 n, vec3 base, float H, float W, float D, float s, float detalhe, out float altura) {
  if (n.y > 0.5) {
    float barro = fbmCasa(q.xz * 1.3 + s);
    altura = barro * 0.015;
    return base * (0.88 + 0.22 * barro);
  }
  if (n.y < -0.5) {
    altura = 0.0;
    return base * 0.55;
  }
  bool frente = abs(n.z) > 0.5;
  float u = frente ? q.x * sign(n.z) : -q.z * sign(n.x);
  float larguraFace = frente ? W : D;
  float y = q.y;
  vec2 p = vec2(u + (frente ? 0.0 : 31.0) + (n.z < -0.5 || n.x < -0.5 ? 57.0 : 0.0), y);
  float manchas = fbmCasa(p * 0.6 + s);
  float escorrido = smoothstep(0.5, 0.8, fbmCasa(vec2(p.x * 1.7, y * 0.1) + s * 0.3)) * smoothstep(H - 3.0, H + 0.3, y);
  vec3 reboco = base * (0.9 + 0.22 * manchas) * (1.0 - escorrido * 0.22);

  float caido = smoothstep(0.68, 0.71, fbmCasa(p * 0.42 + s * 1.7 + 5.0) + (1.0 - smoothstep(0.0, 1.4, y)) * 0.1);
  vec2 tij = vec2(p.x / 0.42, y / 0.14);
  tij.x += mod(floor(tij.y), 2.0) * 0.5;
  vec2 ft = fract(tij);
  float dTij = min(min(ft.x, 1.0 - ft.x) * 0.42, min(ft.y, 1.0 - ft.y) * 0.14);
  float argamassa = mascaraJunta(dTij, 0.012, detalhe);
  vec3 adobe = vec3(0.4, 0.27, 0.16) * (0.75 + 0.45 * hash12(floor(tij) + s));
  vec3 cor = mix(reboco, mix(vec3(0.22, 0.17, 0.12), adobe, argamassa), caido * detalhe);
  altura = mix(0.025 + manchas * 0.01, argamassa * 0.014, caido);

  float respingo = 1.0 - smoothstep(0.0, 0.75 + 0.35 * ruido(vec2(p.x * 2.0, 0.0)), y);
  cor = mix(cor, cor * vec3(0.62, 0.52, 0.44), respingo * step(y, H));
  float quina = larguraFace * 0.5 - abs(u);
  cor *= mix(0.82, 1.0, smoothstep(0.0, 0.35, quina));
  return cor;
}

/** Veio de madeira ao longo do maior eixo da peça (aproximado pela normal). */
vec3 madeiraCasa(vec3 q, vec3 n, float s, out float altura) {
  vec2 p = abs(n.y) > 0.5 ? q.xz : (abs(n.x) > 0.5 ? q.zy : q.xy);
  float veio = ruido(vec2(p.x * 1.5 + s, p.y * 26.0)) * 0.6 + ruido(vec2(p.x * 6.0, p.y * 80.0)) * 0.4;
  float no = smoothstep(0.82, 0.9, ruido(p * 3.0 + s * 3.0));
  altura = veio * 0.006 - no * 0.004;
  return vec3(0.25, 0.155, 0.085) * (0.7 + 0.45 * veio) * (1.0 - no * 0.35) * (0.85 + 0.3 * hash11(s));
}
`;

const FRAGMENTO_CASA = /* glsl */ `
#include <color_fragment>
  vec3 qC = vLocalC;
  vec3 nC = normalize(vNormalC);
  float Wc = vDadosC.x;
  float Dc = vDadosC.y;
  float Hc = vDadosC.z;
  float sC = vDadosC.w * 97.0;
  int parteC = int(vParteC + 0.5);
  float detalheC = 1.0 - smoothstep(90.0, 320.0, length(vViewPosition));
  vec3 baseC = diffuseColor.rgb;
  vec3 corC = baseC;
  float alturaC = 0.0;
  float rugC = 0.95;
  float fogoC = 0.0;
  float xiC = Wc * 0.5 - 0.34;
  float ziC = Dc * 0.5 - 0.34;
  float internoC = step(abs(qC.x), xiC) * step(abs(qC.z), ziC) * step(qC.y, Hc - 0.01);

  if (parteC == 0) {
    corC = rebocoExterno(qC, nC, baseC, Hc, Wc, Dc, sC, detalheC, alturaC);
  } else if (parteC == 1) {
    float manchas = fbmCasa(qC.xz * 0.8 + qC.y * 0.6 + sC);
    vec3 cal = mix(baseC, vec3(0.94, 0.91, 0.85), 0.62) * (0.9 + 0.14 * manchas);
    float barra = 1.0 - smoothstep(0.88, 0.9, qC.y);
    float faixa = (1.0 - smoothstep(0.88, 0.9, qC.y)) * smoothstep(0.8, 0.82, qC.y);
    vec3 corBarra = vec3(0.52, 0.27, 0.15) * (0.82 + 0.25 * manchas);
    cal = mix(cal, corBarra, barra);
    cal = mix(cal, vec3(0.22, 0.13, 0.08), faixa);
    float fuligem = smoothstep(Hc - 1.6, Hc, qC.y) * (1.0 - smoothstep(0.5, 2.4, length(qC.xz - vLuzC.xz)));
    corC = cal * (1.0 - fuligem * 0.55);
    alturaC = manchas * 0.008 + barra * 0.004;
  } else if (parteC == 2) {
    float barro = fbmCasa(qC.xz * 1.1 + sC);
    float rachado = smoothstep(0.02, 0.0, abs(ruido(qC.xz * 2.2 + sC) - 0.5)) * detalheC;
    corC = baseC * vec3(0.8, 0.72, 0.62) * (0.7 + 0.45 * barro) * (1.0 - rachado * 0.35);
    alturaC = barro * 0.02 - rachado * 0.01;
  } else if (parteC == 3) {
    float terra = fbmCasa(qC.xz * 1.7 + sC);
    corC = vec3(0.46, 0.36, 0.25) * (0.72 + 0.42 * terra);
    alturaC = terra * 0.012;
  } else if (parteC == 4) {
    corC = madeiraCasa(qC, nC, sC, alturaC);
    rugC = 0.8;
  } else if (parteC == 5) {
    float tom = fract(sC * 0.371 + floor(qC.y * 3.0) * 0.17);
    vec3 tinta = tom < 0.33 ? vec3(0.55, 0.16, 0.1) : (tom < 0.66 ? vec3(0.17, 0.2, 0.38) : vec3(0.72, 0.62, 0.45));
    vec2 pt = abs(nC.y) > 0.5 ? qC.xz : qC.xy + qC.zz;
    float trama = 0.86 + 0.14 * sin(pt.x * 90.0) * sin(pt.y * 90.0) * detalheC;
    float listra = step(0.5, fract(pt.x * 2.5 + pt.y * 0.3));
    corC = mix(tinta, tinta * 0.62 + vec3(0.12, 0.1, 0.06), listra * 0.6) * trama;
    rugC = 1.0;
  } else if (parteC == 6) {
    float pedra = fbmCasa(qC.xz * 3.0 + qC.y * 2.0 + sC);
    corC = vec3(0.56, 0.52, 0.46) * (0.65 + 0.5 * pedra);
    alturaC = pedra * 0.02;
  } else if (parteC == 7) {
    float faixas = step(0.85, fract(qC.y * 4.0 + 0.2));
    corC = mix(vec3(0.62, 0.3, 0.15), vec3(0.2, 0.1, 0.06), faixas) * (0.82 + 0.25 * ruido(qC.xz * 9.0 + qC.y));
    rugC = 0.7;
  } else if (parteC == 8) {
    float chama = ruido(vec2(qC.x * 4.0 + qC.z * 3.0, qC.y * 5.0 - uTempo * 3.5)) * 0.7 + 0.3;
    fogoC = chama * (1.0 - smoothstep(0.12, 0.44, qC.y) * 0.7);
    corC = vec3(0.08, 0.04, 0.02);
  } else {
    float cana = 0.8 + 0.2 * sin(qC.x * 52.0 + ruido(qC.xz * 3.0) * 2.0);
    corC = vec3(0.47, 0.37, 0.22) * cana * (0.8 + 0.3 * fbmCasa(qC.xz * 0.9 + sC));
  }
  diffuseColor.rgb = corC;
`;

/**
 * Dentro de casa a luz do céu entra só por porta e janelas: corta boa parte
 * do indireto e soma a luz quente da lareira (sem sombra própria, com queda
 * suave e um tremor de chama).
 */
const LUZ_INTERNA_CASA = /* glsl */ `
#include <lights_fragment_end>
  {
    float fechado = internoC * (1.0 - smoothstep(-0.6, 0.8, -qC.z - ziC + 1.4) * 0.5);
    reflectedLight.indirectDiffuse *= mix(1.0, 0.34, fechado);
    reflectedLight.indirectSpecular *= mix(1.0, 0.3, fechado);
    vec3 paraLuz = vLuzC - qC;
    float dLuz = length(paraLuz);
    float tremor = 0.86 + 0.14 * ruido(vec2(uTempo * 5.0, sC));
    float atenuacao = 1.0 / (1.0 + dLuz * dLuz * 0.32);
    float lambert = clamp((dot(nC, paraLuz / max(dLuz, 1e-3)) + 0.35) / 1.35, 0.0, 1.0);
    float forca = mix(1.1, 2.6, uNoite) * tremor;
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.56, 0.24) * atenuacao * lambert * forca * internoC;
  }
`;

const EMISSIVO_CASA = /* glsl */ `
#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(1.0, 0.45, 0.12) * fogoC * 3.2;
`;

/**
 * Casas ocas de adobe rebocado: a classe de cada superfície (reboco,
 * caiação, piso, madeira, tecido, pedra, cerâmica, fogo, forro de caniço)
 * vem por vértice, com coordenadas locais da casa para o desenho procedural.
 */
export function criarMaterialCasa(uNoite, uTempo) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoite = uNoite;
    shader.uniforms.uTempo = uTempo;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${ATRIBUTOS_CASA}\n${VARYINGS_CASA_OCA}`)
      .replace("#include <begin_vertex>", VERTICE_CASA_OCA);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${GLSL_CASA}`)
      .replace("#include <color_fragment>", FRAGMENTO_CASA)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = rugC;")
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n  normal = relevoPorAltura(normal, -vViewPosition, alturaC * detalheC, 1.4);",
      )
      .replace("#include <lights_fragment_end>", LUZ_INTERNA_CASA)
      .replace("#include <emissivemap_fragment>", EMISSIVO_CASA);
  };
  material.customProgramCacheKey = () => "babel-casa-oca";
  return material;
}

/** Porta de tábuas verticais com travessas e cravos de bronze. */
export function criarMaterialPorta() {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VARYINGS_CASA}`)
      .replace("#include <begin_vertex>", VERTICE_CASA);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${VARYINGS_CASA}\n${GLSL_RUIDO}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec3 qP = vCasaLocal;
  float tabua = floor(qP.x / 0.16 + 0.5);
  float fx = fract(qP.x / 0.16 + 0.5);
  float fenda = smoothstep(0.0, 0.08, fx) * smoothstep(0.0, 0.08, 1.0 - fx);
  float veio = ruido(vec2(qP.x * 30.0, qP.y * 1.6 + tabua * 5.0));
  vec3 madeira = vec3(0.2, 0.115, 0.06) * (0.75 + 0.35 * hash11(tabua * 3.3 + vCasaSemente * 50.0)) * (0.8 + 0.35 * veio);
  float travessa = (1.0 - step(0.07, abs(qP.y - 0.45))) + (1.0 - step(0.07, abs(qP.y - 1.65)));
  vec3 cor = mix(vec3(0.03, 0.02, 0.012), madeira, fenda);
  cor = mix(cor, madeira * 0.75, min(travessa, 1.0));
  vec2 cravo = vec2(fract(qP.x / 0.32 + 0.5) - 0.5, min(abs(qP.y - 0.45), abs(qP.y - 1.65)));
  float bronze = 1.0 - step(0.035, length(vec2(cravo.x * 0.32, cravo.y)));
  cor = mix(cor, vec3(0.35, 0.22, 0.09), bronze);
  diffuseColor.rgb = cor;`,
      );
  };
  material.customProgramCacheKey = () => "babel-porta";
  return material;
}
